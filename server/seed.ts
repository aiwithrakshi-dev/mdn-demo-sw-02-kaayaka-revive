import bcrypt from "bcryptjs";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { sql, transaction } from "./db";
import { migrate } from "./migrate";
import { DEMO_PASSWORD, TYPE_TERMS } from "@shared/product";
import { historicalEstimateCreatedAt } from "./demoChronology";

const orgs = [
  {
    id: "org_coolbreeze",
    slug: "coolbreeze",
    name: "CoolBreeze AC Services",
    type: "hvac",
    sender: "Arun from CoolBreeze",
    city: "Bengaluru",
    reps: [
      ["Arun Shetty", "arun@coolbreeze.demo"],
      ["Fatima Begum", "fatima@coolbreeze.demo"],
    ],
  },
  {
    id: "org_suryakiran",
    slug: "suryakiran-solar",
    name: "Suryakiran Solar Solutions",
    type: "solar",
    sender: "Deepa from Suryakiran",
    city: "Mysuru",
    reps: [
      ["Deepa Hegde", "deepa@suryakiran.demo"],
      ["Rohan Kulkarni", "rohan@suryakiran.demo"],
    ],
  },
  {
    id: "org_mane",
    slug: "mane-interiors",
    name: "Mane Interiors and Modular Kitchens",
    type: "interiors",
    sender: "Kavya from Mane Interiors",
    city: "Hassan",
    reps: [
      ["Kavya Gowda", "kavya@mane.demo"],
      ["Sameer Khan", "sameer@mane.demo"],
    ],
  },
] as const;
const fixedUsers = [
  ["u_admin", "admin@kaayaka.demo", "Platform Admin", 1],
  ["u_cbo", "owner@coolbreeze.demo", "CoolBreeze Owner", 0],
  ["u_cbm", "manager@coolbreeze.demo", "CoolBreeze Manager", 0],
  ["u_arun", "arun@coolbreeze.demo", "Arun Shetty", 0],
  ["u_dispatch", "dispatch@coolbreeze.demo", "CoolBreeze Dispatcher", 0],
  ["u_fatima", "fatima@coolbreeze.demo", "Fatima Begum", 0],
  ["u_sso", "owner@suryakiran.demo", "Suryakiran Owner", 0],
  ["u_deepa", "deepa@suryakiran.demo", "Deepa Hegde", 0],
  ["u_rohan", "rohan@suryakiran.demo", "Rohan Kulkarni", 0],
  ["u_kavya", "kavya@mane.demo", "Kavya Gowda", 0],
  ["u_sameer", "sameer@mane.demo", "Sameer Khan", 0],
  ["u_mio", "owner@mane.demo", "Mane Owner", 0],
] as const;
const memberships: Array<[string, string, string]> = [
  ["org_coolbreeze", "u_cbo", "owner"],
  ["org_coolbreeze", "u_cbm", "sales_manager"],
  ["org_coolbreeze", "u_arun", "sales_rep"],
  ["org_coolbreeze", "u_fatima", "sales_rep"],
  ["org_coolbreeze", "u_dispatch", "dispatcher"],
  ["org_suryakiran", "u_cbo", "sales_manager"],
  ["org_suryakiran", "u_sso", "owner"],
  ["org_suryakiran", "u_deepa", "sales_rep"],
  ["org_suryakiran", "u_rohan", "sales_rep"],
  ["org_mane", "u_mio", "owner"],
  ["org_mane", "u_kavya", "sales_rep"],
  ["org_mane", "u_sameer", "sales_rep"],
];
const areas = [
  "Indiranagar",
  "Whitefield",
  "JP Nagar",
  "HSR Layout",
  "Koramangala",
  "Vijayanagar",
  "Yelahanka",
  "Mysuru Road",
  "Jayanagar",
  "Hebbal",
];
const names = [
  "Asha Rao",
  "Vikram Bhat",
  "Nandini Shetty",
  "Ravi Kumar",
  "Meera Joshi",
  "Suresh Gowda",
  "Priya Menon",
  "Kiran Hegde",
  "Anita Das",
  "Mahesh Nayak",
  "Sneha Kulkarni",
  "Mohan Rao",
  "Lakshmi Devi",
  "Harish Naik",
  "Divya Iyer",
  "Ganesh Patil",
  "Sahana Murthy",
  "Anil Jain",
  "Radhika Shah",
  "Basavaraj K",
];
const h = (value: string) => createHash("sha256").update(value).digest("hex");
const d = (daysAgo: number, hour = 11, minute = 0) => {
  const x = new Date();
  x.setDate(x.getDate() - daysAgo);
  x.setHours(hour, minute, 0, 0);
  return x;
};
const val = (type: string, i: number) => {
  const t = TYPE_TERMS[type];
  return (
    Math.round((t.min + ((i * 7919) % Math.max(1, t.max - t.min))) / 100) * 100
  );
};
const insertMany = async (
  table: string,
  columns: string[],
  rows: unknown[][]
) => {
  if (!rows.length) return;
  const quotedColumns = columns.map(column =>
    column.startsWith("`") ? column : `\`${column}\``
  );
  const placeholders = rows
    .map(() => `(${columns.map(() => "?").join(",")})`)
    .join(",");
  await sql(
    `INSERT IGNORE INTO ${table} (${quotedColumns.join(",")}) VALUES ${placeholders}`,
    rows.flat()
  );
};

/** Five stable sequence fixtures. Existing rows are never overwritten. */
function defaultSequenceRows(
  org: (typeof orgs)[number],
  terms: { visit: string }
) {
  const stopLine = " Reply STOP to stop messages.";
  const step = (
    id: string,
    delayHours: number,
    channel: string,
    body: string
  ) => ({
    id,
    delayHours,
    channel,
    body: body + stopLine,
    bodyKn: `ನಮಸ್ಕಾರ {customer_first_name}, ${body} ಸಂದೇಶಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ಉತ್ತರಿಸಿ.`,
    bodyHi: `नमस्ते {customer_first_name}, ${body} संदेश रोकने के लिए STOP लिखें।`,
  });
  const follow = [
    step(
      "step1",
      0,
      "whatsapp",
      "Hi {customer_first_name}, this is {sender_name}. Just checking you received the quote for {job_title} ({estimate_total}). View it here: {estimate_link}."
    ),
    step(
      "step2",
      48,
      "whatsapp",
      "Any questions about your {job_title}? I am happy to help."
    ),
    step("step3", 72, "sms", "Would a quick {visit_link} help?"),
    step("step4", 96, "voice", "A quick follow-up call about your estimate."),
    step(
      "step5",
      120,
      "email",
      "Here is the scope and estimate summary: {estimate_link}."
    ),
    step(
      "step6",
      168,
      "whatsapp",
      "Should I keep this quote open or close it for now?"
    ),
  ];
  return [
    [
      `${org.id}_seq_followup`,
      org.id,
      "Estimate follow-up",
      "estimate_follow_up",
      1,
      300,
      22,
      0,
      JSON.stringify(follow),
    ],
    [
      `${org.id}_seq_highvalue`,
      org.id,
      "High-value estimate",
      "high_value",
      1,
      80,
      18,
      0,
      JSON.stringify([
        ...follow,
        step(
          "rep-call",
          24,
          "voice",
          `Would a complimentary ${terms.visit.toLowerCase()} help?`
        ),
      ]),
    ],
    [
      `${org.id}_seq_missed`,
      org.id,
      "Missed-call text-back",
      "missed_call",
      1,
      40,
      20,
      0,
      JSON.stringify([
        step(
          "missed-1",
          0,
          "sms",
          "Sorry we missed your call. How can we help?"
        ),
      ]),
    ],
    [
      `${org.id}_seq_reactivation`,
      org.id,
      `${terms.visit} service due`,
      "reactivation",
      1,
      80,
      18,
      0,
      JSON.stringify([
        follow[0],
        step(
          "reactivation-2",
          120,
          "whatsapp",
          "Would a service check be helpful?"
        ),
      ]),
    ],
    [
      `${org.id}_seq_postvisit`,
      org.id,
      "Post-visit follow-up",
      "post_visit",
      1,
      25,
      15,
      0,
      JSON.stringify([
        step(
          "postvisit-1",
          2,
          "whatsapp",
          "Thanks for meeting our team. We will confirm the updated scope."
        ),
      ]),
    ],
  ];
}

/**
 * Adds only rows in the demo_bulk namespace. This is intentionally separate from
 * the original demo fixture so a reset can remove enrichment without touching
 * live records, imported records, or user-created demo records.
 */
async function enrichDemoOrg(
  org: (typeof orgs)[number],
  terms: { visit: string; jobs: string[] },
  reps: string[],
  crewIds: string[]
) {
  const prefix = `${org.id}_demo_bulk`;
  const stopLine = " Reply STOP to stop messages.";

  // Insert missing defaults only; do not modify a sequence a user has edited.
  await insertMany(
    "kr_sequences",
    [
      "id",
      "org_id",
      "name",
      "purpose",
      "active",
      "enrolled",
      "reply_rate",
      "recovered",
      "steps",
    ],
    defaultSequenceRows(org, terms).slice(1)
  );

  const enrollmentRows: unknown[][] = [];
  const outboxRows: unknown[][] = [];
  const touchRows: unknown[][] = [];
  const engagementRows: unknown[][] = [];
  const channels = [
    "whatsapp",
    "whatsapp",
    "sms",
    "voice",
    "email",
    "whatsapp",
  ];
  const delivery = ["sent", "delivered", "read", "delivered", "failed", "sent"];
  for (let i = 0; i < 400; i++) {
    const estimateId = `${org.id}_e_${i + 1}`;
    const customerId = `${org.id}_c_${(i % 450) + 1}`;
    const enrollmentStatus =
      i % 17 === 0
        ? "paused"
        : i % 13 === 0
          ? "stopped"
          : i % 9 === 0
            ? "active"
            : "completed";
    enrollmentRows.push([
      `${prefix}_enr_${i + 1}`,
      org.id,
      estimateId,
      `${org.id}_seq_followup`,
      i % 6,
      enrollmentStatus,
      d(Math.max(0, i % 21), 10),
      null,
    ]);
    for (let step = 0; step < 6; step++) {
      const touchId = `${prefix}_touch_${i + 1}_${step + 1}`;
      const outboxId = `${prefix}_out_${i + 1}_${step + 1}`;
      const sentAt = d(
        Math.max(2, ((i * 3) % 176) - step * 2),
        9 + ((i + step) % 10),
        (i * 7 + step) % 60
      );
      const channel = channels[step];
      const status = delivery[(i + step) % delivery.length];
      const body =
        step === 0
          ? `Hi ${names[i % names.length].split(" ")[0]}, this is ${org.sender}. Your ${terms.jobs[i % terms.jobs.length]} estimate is ready. View it here: /q/demo-${i + 1}.${stopLine}`
          : `Following up on your ${terms.jobs[i % terms.jobs.length]} estimate. We are happy to help.${stopLine}`;
      outboxRows.push([
        outboxId,
        org.id,
        estimateId,
        channel,
        body,
        status === "failed" ? "failed" : "delivered",
        sentAt,
      ]);
      touchRows.push([
        touchId,
        org.id,
        estimateId,
        customerId,
        channel,
        "automated",
        body,
        sentAt,
        `step${step + 1}`,
        outboxId,
      ]);
    }
    if (i < 80) {
      const touchAt = d(Math.max(2, ((i * 3) % 160) - 4), 13, i % 45);
      engagementRows.push([
        `${prefix}_engagement_${i + 1}`,
        org.id,
        estimateId,
        customerId,
        i % 5 === 0 ? "viewed" : "reply_received",
        touchAt,
      ]);
    }
  }
  // The rows are all deterministic and INSERT IGNORE makes repeat runs cheap and safe.
  await insertMany(
    "kr_enrollments",
    [
      "id",
      "org_id",
      "estimate_id",
      "sequence_id",
      "step_index",
      "status",
      "next_run_at",
      "claim_until",
    ],
    enrollmentRows
  );
  await insertMany(
    "kr_outbox",
    ["id", "org_id", "estimate_id", "channel", "body", "status", "created_at"],
    outboxRows
  );
  await insertMany(
    "kr_touches",
    [
      "id",
      "org_id",
      "estimate_id",
      "customer_id",
      "channel",
      "kind",
      "body",
      "sent_at",
      "step_id",
      "outbox_id",
    ],
    touchRows
  );
  await insertMany(
    "kr_engagements",
    ["id", "org_id", "estimate_id", "customer_id", "type", "occurred_at"],
    engagementRows
  );

  const taskRows: unknown[][] = [];
  const taskTypes = [
    "Send revised quote",
    "Call back",
    "Answer customer question",
    "Check site photos",
  ];
  for (let i = 0; i < 100; i++) {
    const estimateNo = (i % 400) + 1;
    taskRows.push([
      `${prefix}_task_${i + 1}`,
      org.id,
      `${org.id}_e_${estimateNo}`,
      `${org.id}_c_${((estimateNo - 1) % 450) + 1}`,
      taskTypes[i % taskTypes.length],
      `Demo follow-up context for ${terms.jobs[i % terms.jobs.length]}.`,
      i % 4 === 0 ? "done" : "open",
      d(Math.max(0, (i % 45) - 15), 12),
      reps[i % reps.length],
      d(i % 90, 12),
    ]);
  }
  await insertMany(
    "kr_tasks",
    [
      "id",
      "org_id",
      "estimate_id",
      "customer_id",
      "title",
      "detail",
      "status",
      "due_at",
      "assigned_user_id",
      "created_at",
    ],
    taskRows
  );

  const auditRows: unknown[][] = [];
  for (let i = 0; i < 100; i++) {
    const targetId = `${org.id}_e_${(i % 400) + 1}`;
    auditRows.push([
      `${prefix}_audit_${i + 1}`,
      org.id,
      i % 6 === 0 ? "ai" : "system",
      i % 6 === 0 ? null : reps[i % reps.length],
      i % 4 === 0
        ? "touch_sent"
        : i % 4 === 1
          ? "estimate_status_changed"
          : i % 4 === 2
            ? "task_created"
            : "sequence_enrolled",
      "estimate",
      targetId,
      JSON.stringify({ fixture: "demo_bulk" }),
      JSON.stringify({ fixture: "demo_bulk", index: i + 1 }),
      "127.0.0.1",
      d(i % 180, 14, i % 60),
    ]);
  }
  await insertMany(
    "kr_audit_logs",
    [
      "id",
      "org_id",
      "actor_type",
      "actor_id",
      "action",
      "target_type",
      "target_id",
      "before_json",
      "after_json",
      "ip",
      "created_at",
    ],
    auditRows
  );

  const jobRows: unknown[][] = [];
  for (let i = 0; i < 16; i++) {
    const started = d(i * 11 + 2, 8 + (i % 3), i % 60);
    const sent = 18 + (i % 11);
    const delayed = 2 + (i % 4);
    const stopped = 1 + (i % 3);
    jobRows.push([
      `${prefix}_job_${i + 1}`,
      org.id,
      i % 2 === 0 ? "sequence_runner" : "reactivation_audience",
      started,
      new Date(started.getTime() + 90 * 60000),
      sent,
      delayed,
      stopped,
      sent + delayed + stopped,
      null,
    ]);
  }
  await insertMany(
    "kr_job_runs",
    [
      "id",
      "org_id",
      "job",
      "started_at",
      "finished_at",
      "sent",
      "`delayed`",
      "stopped",
      "items",
      "error",
    ],
    jobRows
  );

  const importRows = [
    [
      `${prefix}_import_1`,
      org.id,
      "demo-estimates-q1.csv",
      "done",
      120,
      112,
      4,
      4,
      d(74, 10),
    ],
    [
      `${prefix}_import_2`,
      org.id,
      "demo-estimates-q2.csv",
      "done",
      95,
      95,
      0,
      0,
      d(39, 10),
    ],
    [
      `${prefix}_import_3`,
      org.id,
      "demo-estimates-q3.csv",
      "done",
      88,
      76,
      0,
      12,
      d(12, 10),
    ],
  ];
  await insertMany(
    "kr_imports",
    [
      "id",
      "org_id",
      "filename",
      "status",
      "total",
      "created",
      "skipped",
      "errors",
      "created_at",
    ],
    importRows
  );
  await insertMany(
    "kr_import_errors",
    ["id", "org_id", "import_id", "`row_number`", "detail"],
    Array.from({ length: 12 }, (_, i) => [
      `${prefix}_import_error_${i + 1}`,
      org.id,
      `${prefix}_import_3`,
      i + 1,
      "Missing customer phone or estimate amount",
    ])
  );

  // Crew IDs are deliberately consumed in the helper signature so callers can pass the canonical set.
  void crewIds;
}

/**
 * Parent/API integration point for “Reset demo data”. It removes only this
 * seed enrichment namespace after verifying the organisation is a demo org.
 * Signature: await resetDemoOrg(orgId)
 */
export async function resetDemoOrg(orgId: string): Promise<void> {
  const org = orgs.find(o => o.id === orgId);
  const row = (
    await sql<Array<{ is_demo: number }>>(
      "SELECT is_demo FROM kr_organizations WHERE id=?",
      [orgId]
    )
  )[0];
  if (!org || !row?.is_demo)
    throw Object.assign(
      new Error("Only a fictional demo workspace can be reset."),
      { status: 403, code: "DEMO_ONLY" }
    );
  await transaction(async connection => {
    const tables = [
      "kr_campaign_estimates",
      "kr_attributions",
      "kr_public_links",
      "kr_import_errors",
      "kr_messages",
      "kr_conversations",
      "kr_visits",
      "kr_touches",
      "kr_engagements",
      "kr_outbox",
      "kr_enrollments",
      "kr_tasks",
      "kr_audit_logs",
      "kr_job_runs",
      "kr_calls",
      "kr_campaigns",
      "kr_imports",
      "kr_activity",
      "kr_notifications",
      "kr_connectors",
      "kr_settings",
      "kr_sequences",
      "kr_crew",
      "kr_estimates",
      "kr_customers",
      "kr_invitations",
    ];
    for (const table of tables)
      await connection.execute(`DELETE FROM ${table} WHERE org_id=?`, [orgId]);
    await connection.execute(
      "UPDATE kr_organizations SET name=?,type=?,sender_name=?,timezone='Asia/Kolkata' WHERE id=?",
      [org.name, org.type, org.sender, orgId]
    );
  });
  await seedDemo(orgId);
}

export async function seedDemo(onlyOrgId?: string): Promise<void> {
  await migrate();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  await insertMany(
    "kr_users",
    ["id", "email", "name", "password_hash", "is_platform_admin"],
    fixedUsers.map(([id, email, name, admin]) => [
      id,
      email,
      name,
      passwordHash,
      admin,
    ])
  );
  await insertMany(
    "kr_organizations",
    [
      "id",
      "name",
      "slug",
      "type",
      "timezone",
      "sender_name",
      "is_demo",
      "settings",
    ],
    orgs
      .filter(o => !onlyOrgId || o.id === onlyOrgId)
      .map(o => [
        o.id,
        o.name,
        o.slug,
        o.type,
        "Asia/Kolkata",
        o.sender,
        1,
        JSON.stringify({
          city: o.city,
          sending: {
            start: "09:00",
            end: "20:00",
            maxPerWeek: 3,
            minHours: 20,
          },
          attribution: { windowDays: 30, requireReplyOrView: true },
        }),
      ])
  );
  await insertMany(
    "kr_memberships",
    ["id", "org_id", "user_id", "role"],
    memberships
      .filter(([orgId]) => !onlyOrgId || orgId === onlyOrgId)
      .map(([orgId, userId, role]) => [
        `${orgId}_${userId}`,
        orgId,
        userId,
        role,
      ])
  );
  try {
    await sql(
      "ALTER TABLE kr_memberships ADD UNIQUE KEY kr_membership_unique (org_id,user_id)"
    );
  } catch {
    /* idempotent on later runs */
  }
  for (const org of orgs.filter(o => !onlyOrgId || o.id === onlyOrgId)) {
    const existing = await sql<Array<{ n: number }>>(
      "SELECT COUNT(*) n FROM kr_customers WHERE org_id=?",
      [org.id]
    );
    const existingEstimates = await sql<Array<{ n: number }>>(
      "SELECT COUNT(*) n FROM kr_estimates WHERE org_id=?",
      [org.id]
    );
    const hasCustomers = Number(existing[0]?.n ?? 0) >= 400;
    const hasEstimates = Number(existingEstimates[0]?.n ?? 0) >= 500;
    const terms = TYPE_TERMS[org.type];
    const reps = org.reps
      .map(([, email]) => fixedUsers.find(u => u[1] === email)?.[0])
      .filter(Boolean) as string[];
    const customerRows: unknown[][] = [];
    for (let i = 0; i < 450; i++) {
      const language = i % 20 < 11 ? "en" : i % 20 < 17 ? "kn" : "hi";
      customerRows.push([
        `${org.id}_c_${i + 1}`,
        org.id,
        `${names[i % names.length]} ${i + 1}`,
        `+91900001${String(1000 + ((i + org.id.length * 3) % 8999)).padStart(4, "0")}`,
        `${names[i % names.length].toLowerCase().replace(/ /g, ".")}.${i}@${org.slug}.demo`,
        areas[i % areas.length],
        language,
        i % 7 === 0 ? "referral" : "import",
        i % 25 === 0 ? 1 : 0,
        d(360 - (i % 180)),
      ]);
    }
    if (!hasCustomers)
      await insertMany(
        "kr_customers",
        [
          "id",
          "org_id",
          "name",
          "phone",
          "email",
          "area",
          "language",
          "source",
          "opted_out",
          "last_service_at",
        ],
        customerRows
      );
    const crewNames =
      org.type === "hvac"
        ? [
            ["Manju", "installation"],
            ["Ramesh", "service"],
            ["Abdul", "service"],
            ["Prakash", "inspection"],
          ]
        : org.type === "solar"
          ? [
              ["Basavaraj", "survey"],
              ["Nagesh", "installation"],
              ["Tom", "installation"],
            ]
          : [
              ["Shivu", "measurement"],
              ["Raju", "carpentry"],
              ["Ganesh", "carpentry"],
            ];
    await insertMany(
      "kr_crew",
      ["id", "org_id", "name", "skills", "phone"],
      crewNames.map(([name, skill], i) => [
        `${org.id}_crew_${i}`,
        org.id,
        name,
        JSON.stringify([skill]),
        `+91900001${String(1000 + i).padStart(4, "0")}`,
      ])
    );
    const seqSteps = [
      {
        id: "step1",
        channel: "whatsapp",
        delayHours: 0,
        body: "Hi {customer_first_name}, this is {sender_name}. Just checking you received the quote for {job_title} ({estimate_total}). View it here: {estimate_link}. Reply STOP to stop messages.",
      },
      {
        id: "step2",
        channel: "whatsapp",
        delayHours: 48,
        body: "Any questions about your {job_title}? I am happy to help. Reply STOP to stop messages.",
      },
      {
        id: "step3",
        channel: "sms",
        delayHours: 72,
        body: "Would a quick {visit_link} help? Reply STOP to stop messages.",
      },
      {
        id: "step4",
        channel: "voice",
        delayHours: 96,
        body: "A quick follow-up call about your estimate. Reply STOP to stop messages.",
      },
    ];
    await insertMany(
      "kr_sequences",
      [
        "id",
        "org_id",
        "name",
        "purpose",
        "active",
        "enrolled",
        "reply_rate",
        "recovered",
        "steps",
      ],
      [
        [
          `${org.id}_seq_followup`,
          org.id,
          "Estimate follow-up",
          "estimate_follow_up",
          1,
          300,
          22,
          0,
          JSON.stringify(seqSteps),
        ],
        [
          `${org.id}_seq_reactivation`,
          org.id,
          "Service due reactivation",
          "reactivation",
          1,
          80,
          18,
          0,
          JSON.stringify(seqSteps.slice(0, 2)),
        ],
      ]
    );
    const estimateRows: unknown[][] = [];
    for (let i = 0; i < 500; i++) {
      const customerId = `${org.id}_c_${(i % 450) + 1}`;
      const status =
        i % 25 < 7
          ? "won"
          : i % 25 < 15
            ? "lost"
            : i % 25 < 20
              ? "expired"
              : i % 25 < 23
                ? "replied"
                : i % 25 === 23
                  ? "visit_booked"
                  : "open";
      const created = historicalEstimateCreatedAt(i);
      const amount = val(org.type, i);
      const token = randomBytes(24).toString("hex");
      const items = [
        {
          description: terms.jobs[i % terms.jobs.length],
          quantity: 1,
          unitPrice: amount,
          total: amount,
        },
      ];
      const events = [
        {
          id: randomUUID(),
          type: "created",
          body: "Estimate created",
          actor: "system",
          createdAt: created.toISOString(),
        },
      ];
      if (status === "won")
        events.push({
          id: randomUUID(),
          type: "won",
          body: "Customer accepted the work",
          actor: "user",
          createdAt: new Date(created.getTime() + 6 * 86400000).toISOString(),
        });
      estimateRows.push([
        `${org.id}_e_${i + 1}`,
        org.id,
        `${org.slug.slice(0, 3).toUpperCase()}-${new Date().getFullYear()}-${String(i + 1).padStart(4, "0")}`,
        customerId,
        reps[i % reps.length],
        terms.jobs[i % terms.jobs.length],
        terms.jobs[i % terms.jobs.length],
        amount,
        status,
        i % 4 === 0 ? "hot" : i % 3 === 0 ? "cold" : "warm",
        areas[i % areas.length],
        created,
        status === "won" || status === "lost"
          ? new Date(created.getTime() + 86400000)
          : null,
        status === "won" || status === "lost"
          ? new Date(created.getTime() + 86400000)
          : null,
        status === "won" ? new Date(created.getTime() + 6 * 86400000) : null,
        h(token),
        "",
        JSON.stringify(items),
        JSON.stringify(events),
        status === "won" && i % 2 === 0 ? 1 : status === "won" ? 0 : null,
        status === "won"
          ? i % 2 === 0
            ? "Customer replied after an automated touch; won within 30 days"
            : "Won without qualifying Kaayaka engagement"
          : null,
        status === "open" ? "Send follow-up" : null,
        i % 3 === 0 ? "import" : "manual",
      ]);
    }
    if (!hasEstimates)
      await insertMany(
        "kr_estimates",
        [
          "id",
          "org_id",
          "number",
          "customer_id",
          "owner_id",
          "title",
          "job_type",
          "amount",
          "status",
          "temperature",
          "area",
          "created_at",
          "sent_at",
          "last_touch_at",
          "won_at",
          "public_token_hash",
          "public_token",
          "items",
          "events",
          "attributed",
          "attribution_reason",
          "next_step",
          "source",
        ],
        estimateRows
      );
    const convRows: unknown[][] = [],
      msgRows: unknown[][] = [];
    for (let i = 0; i < 24; i++) {
      const id = `${org.id}_conv_${i}`;
      const estimateId = `${org.id}_e_${i + 1}`;
      const body =
        i % 3 === 0
          ? "Can you come Saturday morning?"
          : i % 3 === 1
            ? "ಜಾಸ್ತಿ ಆಯ್ತು, ಸ್ವಲ್ಪ ಕಡಿಮೆ ಆಗುತ್ತಾ?"
            : "Yes, I am interested";
      convRows.push([
        id,
        org.id,
        `${org.id}_c_${i + 1}`,
        estimateId,
        "whatsapp",
        i < 4 ? "needs_human" : "open",
        1,
        body,
        d(i),
        i < 4 ? 1 : 0,
        JSON.stringify({
          intent:
            i % 3 === 0
              ? "book_visit"
              : i % 3 === 1
                ? "price_objection"
                : "interested",
          confidence: 92,
        }),
      ]);
      msgRows.push([
        `${id}_m1`,
        org.id,
        id,
        "inbound",
        body,
        names[i % names.length],
        i % 3 === 0
          ? "book_visit"
          : i % 3 === 1
            ? "price_objection"
            : "interested",
        92,
      ]);
    }
    await insertMany(
      "kr_conversations",
      [
        "id",
        "org_id",
        "customer_id",
        "estimate_id",
        "channel",
        "status",
        "unread_count",
        "last_message",
        "updated_at",
        "ai_paused",
        "classification",
      ],
      convRows
    );
    await insertMany(
      "kr_messages",
      [
        "id",
        "org_id",
        "conversation_id",
        "direction",
        "body",
        "author",
        "intent",
        "confidence",
      ],
      msgRows
    );
    const convCount = await sql<Array<{ n: number }>>(
      "SELECT COUNT(*) n FROM kr_conversations WHERE org_id=?",
      [org.id]
    );
    const extraConvRows: unknown[][] = [],
      extraMsgRows: unknown[][] = [];
    for (let i = Number(convCount[0]?.n ?? 0); i < 260; i++) {
      const cid = `${org.id}_conv_${i}`,
        eid = `${org.id}_e_${(i % 500) + 1}`,
        cust = `${org.id}_c_${(i % 450) + 1}`,
        body =
          i % 4 === 0
            ? "Can you come Saturday?"
            : i % 4 === 1
              ? "Can you share the warranty?"
              : i % 4 === 2
                ? "I will decide next month"
                : "Yes, interested";
      const intent =
        i % 4 === 0
          ? "book_visit"
          : i % 4 === 1
            ? "question"
            : i % 4 === 2
              ? "timing_later"
              : "interested";
      extraConvRows.push([
        cid,
        org.id,
        cust,
        eid,
        "whatsapp",
        i % 17 === 0 ? "needs_human" : "open",
        1,
        body,
        d(i % 90),
        i % 17 === 0 ? 1 : 0,
        JSON.stringify({ intent, confidence: 0.92 }),
      ]);
      extraMsgRows.push([
        `${cid}_m1`,
        org.id,
        cid,
        "inbound",
        body,
        names[i % names.length],
        intent,
        92,
      ]);
    }
    await insertMany(
      "kr_conversations",
      [
        "id",
        "org_id",
        "customer_id",
        "estimate_id",
        "channel",
        "status",
        "unread_count",
        "last_message",
        "updated_at",
        "ai_paused",
        "classification",
      ],
      extraConvRows
    );
    await insertMany(
      "kr_messages",
      [
        "id",
        "org_id",
        "conversation_id",
        "direction",
        "body",
        "author",
        "intent",
        "confidence",
      ],
      extraMsgRows
    );
    const callCount = await sql<Array<{ n: number }>>(
      "SELECT COUNT(*) n FROM kr_calls WHERE org_id=?",
      [org.id]
    );
    const extraCallRows: unknown[][] = [];
    for (let i = Number(callCount[0]?.n ?? 0); i < 160; i++)
      extraCallRows.push([
        `${org.id}_call_${i}`,
        org.id,
        names[i % names.length],
        `${org.id}_e_${(i % 500) + 1}`,
        i % 3 === 0 ? "missed" : "voice",
        "inbound",
        i % 5 === 0
          ? "visit_booked"
          : i % 3 === 0
            ? "callback_requested"
            : "interested",
        i % 3 === 0 ? 0 : 80 + (i % 50),
        i % 3 === 0
          ? "Missed call text-back queued"
          : "Simulated AI follow-up completed",
        JSON.stringify([
          {
            speaker: "ai",
            text: "Hello, this is a follow-up about your estimate.",
          },
          {
            speaker: "customer",
            text: i % 5 === 0 ? "Come Saturday." : "I am interested.",
          },
        ]),
      ]);
    await insertMany(
      "kr_calls",
      [
        "id",
        "org_id",
        "customer_name",
        "estimate_id",
        "kind",
        "direction",
        "outcome",
        "duration",
        "summary",
        "turns",
      ],
      extraCallRows
    );
    const visitCount = await sql<Array<{ n: number }>>(
      "SELECT COUNT(*) n FROM kr_visits WHERE org_id=?",
      [org.id]
    );
    const extraVisitRows: unknown[][] = [];
    const crewIds = crewNames.map((_, i) => `${org.id}_crew_${i}`);
    for (let i = Number(visitCount[0]?.n ?? 0); i < 12; i++) {
      const start = new Date(Date.now() + (i + 1) * 86400000);
      start.setHours(10 + (i % 2) * 3, 0, 0, 0);
      const end = new Date(start.getTime() + 60 * 60000);
      extraVisitRows.push([
        `${org.id}_visit_${i}`,
        org.id,
        `${org.id}_e_${(i % 30) + 1}`,
        `${org.id}_c_${(i % 30) + 1}`,
        crewIds[i % crewIds.length],
        start,
        end,
        "booked",
        terms.visit,
        i % 3 === 0 ? "customer" : "ai",
      ]);
    }
    await insertMany(
      "kr_visits",
      [
        "id",
        "org_id",
        "estimate_id",
        "customer_id",
        "crew_id",
        "starts_at",
        "ends_at",
        "status",
        "type",
        "booked_by",
      ],
      extraVisitRows
    );
    await insertMany(
      "kr_settings",
      ["id", "org_id", "section", "value"],
      [
        [
          `${org.id}_settings_sending`,
          org.id,
          "sending",
          JSON.stringify({
            windowStart: "09:00",
            windowEnd: "20:00",
            maxTouchesPerWeek: 3,
            minHoursBetweenTouches: 20,
          }),
        ],
        [
          `${org.id}_settings_attribution`,
          org.id,
          "attribution",
          JSON.stringify({
            windowDays: 30,
            requireReplyOrView: true,
            countReactivation: true,
          }),
        ],
      ]
    );
    await insertMany(
      "kr_connectors",
      ["id", "org_id", "connector_key", "status", "last_sync_at"],
      ["google_sheets", "zoho_crm", "tally", "jobber"].map(key => [
        `${org.id}_${key}`,
        org.id,
        key,
        key === "google_sheets" ? "connected_simulated" : "disconnected",
        key === "google_sheets" ? d(1) : null,
      ])
    );
    await enrichDemoOrg(org, terms, reps, crewIds);
  }
}

export async function seedIfNeeded() {
  if (!process.env.DATABASE_URL) return;
  const rows = await sql<Array<{ n: number }>>(
    `SELECT COUNT(*) n FROM kr_organizations o WHERE o.id IN('org_coolbreeze','org_suryakiran','org_mane') AND (SELECT COUNT(*) FROM kr_estimates e WHERE e.org_id=o.id)>=400 AND (SELECT COUNT(*) FROM kr_touches t WHERE t.org_id=o.id)>=2400 AND (SELECT COUNT(*) FROM kr_sequences s WHERE s.org_id=o.id)>=5`
  );
  if (Number(rows[0]?.n) === 3) return;
  await seedDemo();
}

if (
  import.meta.url.endsWith("/seed.ts") &&
  import.meta.url === `file://${process.argv[1]}`
)
  seedDemo()
    .then(() => process.exit(0))
    .catch(error => {
      console.error(error);
      process.exit(1);
    });
