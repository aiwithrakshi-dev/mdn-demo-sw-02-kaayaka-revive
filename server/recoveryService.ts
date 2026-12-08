import { randomUUID } from "node:crypto";
import { sql, transaction } from "./db";
import {
  evaluateSendingRules,
  appendOptOutLine,
  decideAttribution,
  scoreTemperature,
  type AttributionDecision,
  type Language,
} from "@shared/recoveryEngine";
import { mintPublicLink } from "./publicLinks";
import { TYPE_TERMS } from "@shared/product";

type Row = Record<string, any>;
const uid = (prefix: string) => `${prefix}_${randomUUID().replaceAll("-", "")}`;
const parse = (value: any, fallback: any = {}) => {
  try {
    return value ? JSON.parse(String(value)) : fallback;
  } catch {
    return fallback;
  }
};

async function cancelEstimateQueues(
  connection: any,
  orgId: string,
  estimateId: string
): Promise<void> {
  await connection.execute(
    "UPDATE kr_enrollments SET status='stopped',claim_until=NULL WHERE org_id=? AND estimate_id=?",
    [orgId, estimateId]
  );
  await connection.execute(
    "UPDATE kr_outbox SET status='cancelled',claimed_at=NULL WHERE org_id=? AND estimate_id=? AND status IN ('queued','processing')",
    [orgId, estimateId]
  );
}

export async function appendEvent(
  orgId: string,
  estimateId: string,
  type: string,
  body: string,
  actor = "Kaayaka"
) {
  await transaction(async connection => {
    const [rows] = await connection.execute<any[]>(
      "SELECT events,created_at,amount FROM kr_estimates WHERE org_id=? AND id=? FOR UPDATE",
      [orgId, estimateId]
    );
    if (!rows[0]) return;
    const events = parse(rows[0].events, []);
    events.push({
      id: uid("event"),
      type,
      body,
      actor,
      createdAt: new Date().toISOString(),
    });
    const temperature = scoreTemperature({
      createdAt: rows[0].created_at,
      events: events.map((event: any) => ({
        type: event.type === "reply_received" ? "replied" : event.type,
        at: event.createdAt,
      })),
      now: new Date(),
      highValue: rows[0].amount >= 200000,
    });
    await connection.execute(
      "UPDATE kr_estimates SET events=?,temperature=? WHERE org_id=? AND id=?",
      [JSON.stringify(events), temperature.temperature, orgId, estimateId]
    );
  });
}

export async function recordEngagement(
  orgId: string,
  estimateId: string,
  type: string
) {
  await sql(
    "INSERT INTO kr_engagements(id,org_id,estimate_id,customer_id,type) SELECT ?,org_id,id,customer_id,? FROM kr_estimates WHERE org_id=? AND id=?",
    [uid("eng"), type, orgId, estimateId]
  );
}

export async function stopEnrollments(
  orgId: string,
  estimateId: string,
  status = "paused"
) {
  await transaction(async connection => {
    const [estimates] = await connection.execute<any[]>(
      "SELECT id FROM kr_estimates WHERE org_id=? AND id=? FOR UPDATE",
      [orgId, estimateId]
    );
    if (!estimates[0])
      throw Object.assign(new Error("Estimate not found."), {
        code: "NOT_FOUND",
      });
    await connection.execute(
      "UPDATE kr_enrollments SET status=?,claim_until=NULL WHERE org_id=? AND estimate_id=?",
      [status, orgId, estimateId]
    );
    await connection.execute(
      "UPDATE kr_outbox SET status='cancelled',claimed_at=NULL WHERE org_id=? AND estimate_id=? AND status IN ('queued','processing')",
      [orgId, estimateId]
    );
  });
}

export async function optOutCustomer(orgId: string, customerId: string) {
  await transaction(async connection => {
    await connection.execute(
      "UPDATE kr_customers SET opted_out=1 WHERE org_id=? AND id=?",
      [orgId, customerId]
    );
    await connection.execute(
      "UPDATE kr_enrollments n JOIN kr_estimates e ON e.id=n.estimate_id AND e.org_id=n.org_id SET n.status='stopped',n.claim_until=NULL WHERE e.org_id=? AND e.customer_id=?",
      [orgId, customerId]
    );
    await connection.execute(
      "UPDATE kr_outbox o JOIN kr_estimates e ON e.id=o.estimate_id AND e.org_id=o.org_id SET o.status='cancelled',o.claimed_at=NULL WHERE e.org_id=? AND e.customer_id=? AND o.status IN ('queued','processing')",
      [orgId, customerId]
    );
  });
}

export async function addTask(
  orgId: string,
  estimateId: string,
  title: string,
  detail: string,
  dueAt?: Date
) {
  await sql(
    "INSERT INTO kr_tasks(id,org_id,estimate_id,customer_id,title,detail,due_at,assigned_user_id) SELECT ?,org_id,id,customer_id,?,?,?,owner_id FROM kr_estimates WHERE org_id=? AND id=?",
    [uid("task"), title, detail, dueAt ?? new Date(), orgId, estimateId]
  );
  await appendEvent(orgId, estimateId, "task_created", `${title}: ${detail}`);
}

export type MarkEstimateWonResult = AttributionDecision & {
  alreadyWon: boolean;
  amount: number;
  overrideActor?: string;
  overrideNote?: string;
};

function persistedDecision(
  row: Row,
  alreadyWon: boolean,
  fallbackAmount: number
): MarkEstimateWonResult {
  return {
    alreadyWon,
    attributed: Boolean(row?.attributed),
    reason: String(row?.reason ?? "Attribution decision was not recorded."),
    ...(row?.touch_id ? { touchId: String(row.touch_id) } : {}),
    amount: Number(row?.amount ?? fallbackAmount),
    ...(row?.override_actor
      ? { overrideActor: String(row.override_actor) }
      : {}),
    ...(row?.override_note ? { overrideNote: String(row.override_note) } : {}),
  };
}

export async function markEstimateWon(
  orgId: string,
  estimateId: string,
  actor: string,
  amount?: number
): Promise<MarkEstimateWonResult> {
  const result = await transaction<MarkEstimateWonResult>(async connection => {
    const [estimates] = await connection.execute<any[]>(
      "SELECT * FROM kr_estimates WHERE org_id=? AND id=? FOR UPDATE",
      [orgId, estimateId]
    );
    if (!estimates[0])
      throw Object.assign(new Error("Estimate not found."), {
        code: "NOT_FOUND",
      });
    const estimate = estimates[0];
    const [existingRows] = await connection.execute<any[]>(
      "SELECT * FROM kr_attributions WHERE org_id=? AND estimate_id=? FOR UPDATE",
      [orgId, estimateId]
    );
    const existing = existingRows[0];
    if (estimate.status === "won")
      return existing
        ? persistedDecision(existing, true, Number(estimate.amount))
        : persistedDecision(
            {
              attributed: estimate.attributed,
              reason: estimate.attribution_reason,
            },
            true,
            Number(estimate.amount)
          );

    const [touches] = await connection.execute<any[]>(
      "SELECT id,sent_at,kind,step_id FROM kr_touches WHERE org_id=? AND estimate_id=? ORDER BY sent_at",
      [orgId, estimateId]
    );
    const [engagement] = await connection.execute<any[]>(
      "SELECT type,occurred_at FROM kr_engagements WHERE org_id=? AND estimate_id=?",
      [orgId, estimateId]
    );
    const [settings] = await connection.execute<any[]>(
      "SELECT value FROM kr_settings WHERE org_id=? AND section='attribution'",
      [orgId]
    );
    const wonAt = new Date();
    const wonAmount = amount ?? Number(estimate.amount);
    const decision = decideAttribution(
      {
        status: "won",
        wonAt,
        amountInr: wonAmount,
        touches: touches.map(touch => ({
          id: touch.id,
          sentAt: touch.sent_at,
          kind: touch.kind,
          sequenceStep: touch.step_id,
        })),
        engagement: engagement.map(event => ({
          type: event.type,
          at: event.occurred_at,
        })),
      },
      parse(settings[0]?.value, {})
    );

    await connection.execute(
      "UPDATE kr_estimates SET status='won',won_at=?,amount=?,attributed=?,attribution_reason=?,next_step='Work accepted' WHERE org_id=? AND id=?",
      [
        wonAt,
        wonAmount,
        decision.attributed ? 1 : 0,
        decision.reason,
        orgId,
        estimateId,
      ]
    );
    await connection.execute(
      "INSERT INTO kr_attributions(id,org_id,estimate_id,touch_id,decided_at,reason,amount,attributed) VALUES(?,?,?,?,?,?,?,?)",
      [
        uid("attr"),
        orgId,
        estimateId,
        decision.touchId ?? null,
        wonAt,
        decision.reason,
        wonAmount,
        decision.attributed ? 1 : 0,
      ]
    );
    await cancelEstimateQueues(connection, orgId, estimateId);
    await connection.execute(
      "INSERT INTO kr_activity(id,org_id,action,detail,actor) VALUES(?,?,?,?,?)",
      [
        uid("act"),
        orgId,
        "estimate_won",
        `${estimate.number}: ${decision.reason}`,
        actor,
      ]
    );
    return { ...decision, alreadyWon: false, amount: wonAmount };
  });
  if (!result.alreadyWon)
    await appendEvent(orgId, estimateId, "won", result.reason, actor);
  return result;
}

async function recordAttributionAudit(
  connection: any,
  orgId: string,
  estimateId: string,
  actor: string,
  before: Row,
  after: Row
) {
  try {
    await connection.execute(
      "INSERT INTO kr_audit_logs(id,org_id,actor_type,actor_id,action,target_type,target_id,before_json,after_json) VALUES(?,?,?,?,?,?,?,?,?)",
      [
        uid("audit"),
        orgId,
        "user",
        actor,
        "attribution_override",
        "estimate",
        estimateId,
        JSON.stringify(before),
        JSON.stringify(after),
      ]
    );
  } catch (error: any) {
    if (!String(error?.code ?? "").includes("NO_SUCH_TABLE")) throw error;
    await connection.execute(
      "INSERT INTO kr_activity(id,org_id,action,detail,actor) VALUES(?,?,?,?,?)",
      [
        uid("act"),
        orgId,
        "attribution_override",
        JSON.stringify({ estimateId, before, after }),
        actor,
      ]
    );
  }
}

export async function overrideAttribution(
  orgId: string,
  estimateId: string,
  actor: string,
  attributed: boolean,
  note: string
) {
  const cleanNote = String(note ?? "").trim();
  if (cleanNote.length < 5)
    throw Object.assign(
      new Error("A meaningful attribution override note is required."),
      { code: "INVALID_NOTE" }
    );
  return transaction(async connection => {
    const [estimates] = await connection.execute<any[]>(
      "SELECT id,amount FROM kr_estimates WHERE org_id=? AND id=? FOR UPDATE",
      [orgId, estimateId]
    );
    if (!estimates[0])
      throw Object.assign(new Error("Estimate not found."), {
        code: "NOT_FOUND",
      });
    const [rows] = await connection.execute<any[]>(
      "SELECT * FROM kr_attributions WHERE org_id=? AND estimate_id=? FOR UPDATE",
      [orgId, estimateId]
    );
    if (!rows[0])
      throw Object.assign(
        new Error("No attribution decision exists for this estimate."),
        { code: "NOT_FOUND" }
      );
    const before = rows[0];
    await connection.execute(
      "UPDATE kr_attributions SET attributed=?,override_actor=?,override_note=? WHERE org_id=? AND estimate_id=?",
      [attributed ? 1 : 0, actor, cleanNote, orgId, estimateId]
    );
    await connection.execute(
      "UPDATE kr_estimates SET attributed=?,attribution_reason=? WHERE org_id=? AND id=?",
      [
        attributed ? 1 : 0,
        `${before.reason} (overridden by ${actor})`,
        orgId,
        estimateId,
      ]
    );
    const after = {
      ...before,
      attributed: attributed ? 1 : 0,
      override_actor: actor,
      override_note: cleanNote,
    };
    await recordAttributionAudit(
      connection,
      orgId,
      estimateId,
      actor,
      before,
      after
    );
    return {
      attributed,
      reason: String(before.reason),
      touchId: before.touch_id ?? undefined,
      amount: Number(before.amount ?? estimates[0].amount),
      overrideActor: actor,
      overrideNote: cleanNote,
    };
  });
}

export async function dispatchAutomated(input: {
  orgId: string;
  estimateId: string;
  body: string;
  channel?: string;
  kind?: string;
  stepId?: string;
  outboxId?: string;
  automated?: boolean;
}) {
  const outboxId = input.outboxId ?? uid("out");
  return transaction(async connection => {
    const [rows] = await connection.execute<any[]>(
      "SELECT e.*,cu.opted_out,cu.language FROM kr_estimates e JOIN kr_customers cu ON cu.id=e.customer_id AND cu.org_id=e.org_id WHERE e.org_id=? AND e.id=? FOR UPDATE",
      [input.orgId, input.estimateId]
    );
    const estimate = rows[0];
    if (!estimate)
      throw Object.assign(new Error("Estimate not found."), {
        code: "NOT_FOUND",
      });
    await connection.execute(
      "SELECT id FROM kr_customers WHERE org_id=? AND id=? FOR UPDATE",
      [input.orgId, estimate.customer_id]
    );

    let existingOutbox: Row | undefined;
    if (input.outboxId) {
      const [outboxRows] = await connection.execute<any[]>(
        "SELECT * FROM kr_outbox WHERE id=? AND org_id=? FOR UPDATE",
        [outboxId, input.orgId]
      );
      existingOutbox = outboxRows[0];
      if (!existingOutbox)
        throw Object.assign(new Error("Outbox message not found."), {
          code: "NOT_FOUND",
        });
      if (existingOutbox.estimate_id !== estimate.id)
        throw Object.assign(
          new Error("Outbox message does not belong to this estimate."),
          { code: "TENANT_MISMATCH" }
        );
      if (!["queued", "processing"].includes(existingOutbox.status))
        return {
          outboxId,
          status: existingOutbox.status,
          sendAt: existingOutbox.send_at
            ? new Date(existingOutbox.send_at).toISOString()
            : undefined,
          reason: `Outbox message is already ${existingOutbox.status}.`,
          body: existingOutbox.body,
        };
    }

    const [touches] = await connection.execute<any[]>(
      "SELECT sent_at,kind FROM kr_touches WHERE org_id=? AND customer_id=? AND sent_at>DATE_SUB(UTC_TIMESTAMP(),INTERVAL 8 DAY) ORDER BY sent_at",
      [input.orgId, estimate.customer_id]
    );
    const [settings] = await connection.execute<any[]>(
      "SELECT value FROM kr_settings WHERE org_id=? AND section='sending'",
      [input.orgId]
    );
    const options = parse(settings[0]?.value, {});
    options.maxTouchesPerCustomerPerWeek =
      options.maxTouchesPerCustomerPerWeek ?? options.maxTouchesPerWeek ?? 3;
    const automated = input.automated !== false;
    const decision = evaluateSendingRules({
      at: new Date(),
      customerOptedOut: Boolean(estimate.opted_out),
      estimateStatus: estimate.status,
      automated,
      touches: touches.map(touch => ({
        sentAt: touch.sent_at,
        automated: touch.kind !== "manual",
      })),
      settings: options,
    });
    if (!decision.allowed) {
      if (input.outboxId)
        await connection.execute(
          "UPDATE kr_outbox SET status='cancelled',claimed_at=NULL WHERE id=? AND org_id=?",
          [outboxId, input.orgId]
        );
      throw Object.assign(new Error(decision.explanation), {
        code: decision.reason.toUpperCase(),
      });
    }

    const queued = Boolean(
      decision.sendAt && decision.sendAt.getTime() > Date.now() + 1000
    );
    const body = appendOptOutLine(
      input.body,
      (estimate.language || "en") as Language
    );
    const status = queued ? "queued" : "delivered";
    if (input.outboxId)
      await connection.execute(
        "UPDATE kr_outbox SET status=?,send_at=?,claimed_at=NULL WHERE id=? AND org_id=?",
        [status, decision.sendAt ?? new Date(), outboxId, input.orgId]
      );
    else
      await connection.execute(
        "INSERT INTO kr_outbox(id,org_id,estimate_id,channel,body,status,send_at) VALUES(?,?,?,?,?,?,?)",
        [
          outboxId,
          input.orgId,
          estimate.id,
          input.channel ?? "whatsapp",
          body,
          status,
          decision.sendAt ?? new Date(),
        ]
      );
    if (!queued) {
      const touchKind =
        input.automated === false ? "manual" : (input.kind ?? "automated");
      await connection.execute(
        "INSERT IGNORE INTO kr_touches(id,org_id,estimate_id,customer_id,channel,kind,body,step_id,outbox_id) VALUES(?,?,?,?,?,?,?,?,?)",
        [
          uid("touch"),
          input.orgId,
          estimate.id,
          estimate.customer_id,
          input.channel ?? "whatsapp",
          touchKind,
          body,
          input.stepId ?? null,
          outboxId,
        ]
      );
      await connection.execute(
        "UPDATE kr_estimates SET last_touch_at=UTC_TIMESTAMP(),next_step=? WHERE org_id=? AND id=?",
        [
          `Sent through simulated ${input.channel ?? "whatsapp"}`,
          input.orgId,
          estimate.id,
        ]
      );
    }
    return {
      outboxId,
      status,
      sendAt: decision.sendAt?.toISOString(),
      reason: decision.reason,
      body,
    };
  });
}

export async function enrollEstimate(
  orgId: string,
  estimateId: string,
  sequenceId?: string,
  at = new Date()
) {
  const estimate = (
    await sql<Row[]>(
      "SELECT e.*,c.opted_out FROM kr_estimates e JOIN kr_customers c ON c.id=e.customer_id WHERE e.org_id=? AND e.id=?",
      [orgId, estimateId]
    )
  )[0];
  if (!estimate)
    throw Object.assign(new Error("Estimate not found."), {
      code: "NOT_FOUND",
    });
  if (
    estimate.opted_out ||
    ["won", "lost", "expired"].includes(estimate.status)
  )
    throw Object.assign(
      new Error("This estimate is closed or the customer opted out."),
      { code: "AUTOMATION_BLOCKED" }
    );
  const sequence = (
    await sql<Row[]>(
      `SELECT id FROM kr_sequences WHERE org_id=? AND active=1 ${sequenceId ? "AND id=?" : "AND purpose='estimate_follow_up'"} LIMIT 1`,
      sequenceId ? [orgId, sequenceId] : [orgId]
    )
  )[0];
  if (!sequence)
    throw Object.assign(new Error("Choose an active sequence with steps."), {
      code: "NO_SEQUENCE",
    });
  await sql(
    "INSERT INTO kr_enrollments(id,org_id,estimate_id,sequence_id,next_run_at) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE status='active',step_index=0,next_run_at=VALUES(next_run_at),claim_until=NULL",
    [uid("enr"), orgId, estimateId, sequence.id, at]
  );
  await sql(
    "UPDATE kr_estimates SET status='following_up',next_step='Follow-up scheduled' WHERE org_id=? AND id=?",
    [orgId, estimateId]
  );
  await appendEvent(
    orgId,
    estimateId,
    "follow_up_started",
    `Sequence scheduled for ${at.toISOString()}`
  );
  return sequence.id;
}

export async function createDefaultSequences(orgId: string, type: string) {
  const terms = TYPE_TERMS[type] ?? TYPE_TERMS.hvac;
  const mk = (delayHours: number, channel: string, body: string) => ({
    id: uid("step"),
    delayHours,
    channel,
    body,
    bodyKn:
      "ನಮಸ್ಕಾರ {customer_first_name}, {job_title} ಅಂದಾಜಿನ ಬಗ್ಗೆ ಪ್ರಶ್ನೆಗಳಿದ್ದರೆ ತಿಳಿಸಿ. {estimate_link}. ಸಂದೇಶಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ಉತ್ತರಿಸಿ.",
    bodyHi:
      "नमस्ते {customer_first_name}, {job_title} के अनुमान पर कोई प्रश्न हो तो बताएं। {estimate_link}। संदेश रोकने के लिए STOP लिखें।",
  });
  const steps = [
    mk(
      0,
      "whatsapp",
      "Hi {customer_first_name}, this is {sender_name}. Your {job_title} estimate is {estimate_total}: {estimate_link}. Reply STOP to stop messages."
    ),
    mk(
      48,
      "whatsapp",
      "Any questions about your {job_title} estimate? Reply STOP to stop messages."
    ),
    mk(
      72,
      "sms",
      "You can review your estimate here: {estimate_link}. Reply STOP to stop messages."
    ),
    mk(
      96,
      "voice",
      "Would a quick call about the estimate help? Reply STOP to stop messages."
    ),
    mk(
      120,
      "email",
      "Here is the scope and estimate summary: {estimate_link}. Reply STOP to stop messages."
    ),
    mk(
      168,
      "whatsapp",
      "Should I keep this quote open or close it for now? Reply STOP to stop messages."
    ),
  ];
  for (const [key, name, purpose, sequenceSteps] of [
    ["followup", "Estimate follow-up", "estimate_follow_up", steps],
    ["highvalue", "High-value estimate", "high_value", steps],
    [
      "missed",
      "Missed-call text-back",
      "missed_call",
      [
        mk(
          0,
          "sms",
          "Sorry we missed your call. How can we help? Reply STOP to stop messages."
        ),
      ],
    ],
    [
      "reactivation",
      `${terms.visit} service due`,
      "reactivation",
      [
        steps[0],
        mk(
          120,
          "whatsapp",
          "Would a service check be helpful? Reply STOP to stop messages."
        ),
      ],
    ],
    [
      "postvisit",
      "Post-visit follow-up",
      "post_visit",
      [
        mk(
          2,
          "whatsapp",
          "Thanks for meeting our team. We will confirm the updated scope."
        ),
      ],
    ],
  ] as const)
    await sql(
      "INSERT IGNORE INTO kr_sequences(id,org_id,name,purpose,steps) VALUES(?,?,?,?,?)",
      [
        `${orgId}_seq_${key}`,
        orgId,
        name,
        purpose,
        JSON.stringify(sequenceSteps),
      ]
    );
  await sql(
    "INSERT IGNORE INTO kr_settings(id,org_id,section,value) VALUES(?,?,'sending',?)",
    [
      `${orgId}_sending`,
      orgId,
      JSON.stringify({
        windowStart: "09:00",
        windowEnd: "20:00",
        maxTouchesPerWeek: 3,
        minHoursBetweenTouches: 20,
      }),
    ]
  );
}

let batch: Promise<unknown> | undefined;
export function runSequenceBatch() {
  if (batch) return batch;
  batch = runBatch().finally(() => {
    batch = undefined;
  });
  return batch;
}

async function runBatch() {
  const jobId = uid("job");
  let sent = 0;
  let delayed = 0;
  let stopped = 0;
  await sql(
    "INSERT INTO kr_job_runs(id,started_at) VALUES(?,UTC_TIMESTAMP())",
    [jobId]
  );
  try {
    const due = await sql<Row[]>(
      "SELECT n.*,s.steps,s.active,e.status estimate_status,e.customer_id,c.opted_out FROM kr_enrollments n JOIN kr_sequences s ON s.id=n.sequence_id AND s.org_id=n.org_id JOIN kr_estimates e ON e.id=n.estimate_id AND e.org_id=n.org_id JOIN kr_customers c ON c.id=e.customer_id WHERE n.status='active' AND n.next_run_at<=UTC_TIMESTAMP() AND (n.claim_until IS NULL OR n.claim_until<UTC_TIMESTAMP()) ORDER BY n.next_run_at LIMIT 30"
    );
    for (const enrollment of due) {
      const claim = await sql<any>(
        "UPDATE kr_enrollments SET claim_until=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 5 MINUTE) WHERE id=? AND status='active' AND (claim_until IS NULL OR claim_until<UTC_TIMESTAMP())",
        [enrollment.id]
      );
      if (!claim.affectedRows) continue;
      try {
        const steps = parse(enrollment.steps, []);
        if (
          !enrollment.active ||
          enrollment.opted_out ||
          ["won", "lost", "expired", "replied", "visit_booked"].includes(
            enrollment.estimate_status
          ) ||
          !steps[enrollment.step_index]
        ) {
          await sql(
            "UPDATE kr_enrollments SET status='stopped',claim_until=NULL WHERE id=?",
            [enrollment.id]
          );
          stopped++;
          continue;
        }
        const estimate = (
          await sql<Row[]>(
            "SELECT e.*,c.name customer_name,c.language,o.name business_name,o.sender_name FROM kr_estimates e JOIN kr_customers c ON c.id=e.customer_id JOIN kr_organizations o ON o.id=e.org_id WHERE e.org_id=? AND e.id=?",
            [enrollment.org_id, enrollment.estimate_id]
          )
        )[0];
        const step = steps[enrollment.step_index];
        const link = await mintPublicLink(enrollment.org_id, estimate.id);
        const template =
          estimate.language === "kn"
            ? step.bodyKn || step.body
            : estimate.language === "hi"
              ? step.bodyHi || step.body
              : step.body;
        const values: Record<string, string> = {
          customer_first_name: estimate.customer_name.split(" ")[0],
          business_name: estimate.business_name,
          sender_name: estimate.sender_name,
          job_title: estimate.title,
          estimate_total: `₹${Number(estimate.amount).toLocaleString("en-IN")}`,
          estimate_link: link.path,
          visit_link: link.path,
          rep_name: estimate.sender_name,
          valid_until: new Date(
            estimate.valid_until ?? Date.now()
          ).toLocaleDateString("en-IN"),
        };
        const body = String(template).replace(
          /\{([^}]+)\}/g,
          (_match, key) => values[key] ?? ""
        );
        const output = await dispatchAutomated({
          orgId: enrollment.org_id,
          estimateId: estimate.id,
          body,
          channel: step.channel,
          stepId: step.id,
          automated: true,
        });
        if (output.status === "queued") delayed++;
        else sent++;
        await appendEvent(
          enrollment.org_id,
          estimate.id,
          output.status === "queued" ? "touch_queued" : "touch_sent",
          `${step.channel}: ${output.reason}`
        );
        const next = steps[enrollment.step_index + 1];
        await sql(
          "UPDATE kr_enrollments SET step_index=step_index+1,status=?,next_run_at=?,claim_until=NULL WHERE id=?",
          [
            next ? "active" : "completed",
            new Date(
              new Date(output.sendAt ?? new Date()).getTime() +
                Number(next?.delayHours ?? 0) * 3600000
            ),
            enrollment.id,
          ]
        );
      } catch (error: any) {
        await sql(
          "UPDATE kr_enrollments SET claim_until=NULL,next_run_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 10 MINUTE) WHERE id=?",
          [enrollment.id]
        );
        await sql(
          "INSERT INTO kr_activity(id,org_id,action,detail,actor) VALUES(?,?,?,?,?)",
          [
            uid("act"),
            enrollment.org_id,
            "sequence_delayed",
            String(error.message).slice(0, 1000),
            "Sequence runner",
          ]
        );
      }
    }

    await sql(
      "UPDATE kr_outbox SET status='queued',claimed_at=NULL WHERE status='processing' AND claimed_at<=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 5 MINUTE)"
    );
    const pending = await sql<Row[]>(
      "SELECT * FROM kr_outbox WHERE status='queued' AND send_at<=UTC_TIMESTAMP() ORDER BY send_at LIMIT 30"
    );
    for (const outbox of pending) {
      const claim = await sql<any>(
        "UPDATE kr_outbox SET status='processing',claimed_at=UTC_TIMESTAMP() WHERE id=? AND status='queued' AND send_at<=UTC_TIMESTAMP()",
        [outbox.id]
      );
      if (!claim.affectedRows) continue;
      try {
        const output = await dispatchAutomated({
          orgId: outbox.org_id,
          estimateId: outbox.estimate_id,
          body: outbox.body,
          channel: outbox.channel,
          outboxId: outbox.id,
          automated: true,
        });
        if (output.status === "queued") delayed++;
        else sent++;
      } catch {
        await sql(
          "UPDATE kr_outbox SET status='cancelled',claimed_at=NULL WHERE id=? AND status='processing'",
          [outbox.id]
        );
        stopped++;
      }
    }
    await sql(
      "UPDATE kr_job_runs SET finished_at=UTC_TIMESTAMP(),sent=?,`delayed`=?,stopped=? WHERE id=?",
      [sent, delayed, stopped, jobId]
    );
    return { sent, delayed, stopped };
  } catch (error: any) {
    await sql(
      "UPDATE kr_job_runs SET finished_at=UTC_TIMESTAMP(),error=? WHERE id=?",
      [String(error.message).slice(0, 2000), jobId]
    );
    throw error;
  }
}

export async function finishRunningBatch() {
  await batch;
}
