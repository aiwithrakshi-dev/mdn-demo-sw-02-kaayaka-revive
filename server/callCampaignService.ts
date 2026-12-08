import { randomBytes, randomUUID, createHash } from "node:crypto";
import { sql, transaction } from "./db";
type Row = Record<string, any>;
const uid = (prefix: string) => `${prefix}_${randomUUID().replaceAll("-", "")}`;
export async function migrateCallCampaign(): Promise<void> {
  await sql(`CREATE TABLE IF NOT EXISTS kr_campaign_estimates (
    id varchar(64) PRIMARY KEY,campaign_id varchar(64) NOT NULL,org_id varchar(64) NOT NULL,
    estimate_id varchar(64) NOT NULL,sequence_id varchar(64) NOT NULL,enrollment_id varchar(64) NULL,
    status varchar(24) NOT NULL DEFAULT 'scheduled',created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY kr_campaign_estimate_unique (campaign_id,estimate_id),KEY kr_campaign_estimate_org (org_id,campaign_id),
    KEY kr_campaign_estimate_estimate (org_id,estimate_id))`);
}
/** Persist the audience and all enrollments in one transaction. The minute runner delivers bounded batches. */
export async function launchCampaign(
  orgId: string,
  userId: string,
  input: { name: string; audience: string; sequenceId?: string }
) {
  const sequence = (
    await sql<Row[]>(
      `SELECT id FROM kr_sequences WHERE org_id=? AND active=1 ${input.sequenceId ? "AND id=?" : "AND purpose='reactivation'"} LIMIT 1`,
      input.sequenceId ? [orgId, input.sequenceId] : [orgId]
    )
  )[0];
  if (!sequence)
    throw Object.assign(
      new Error("Choose an active sequence in this workspace."),
      { status: 400, code: "NO_SEQUENCE" }
    );
  const past = input.audience === "past_customers",
    due = input.audience === "service_due";
  const candidates = await sql<Row[]>(
    `SELECT e.*,c.name customer_name FROM kr_estimates e JOIN kr_customers c ON c.id=e.customer_id AND c.org_id=e.org_id WHERE e.org_id=? AND c.opted_out=0 ${past ? "AND e.status='won' AND NOT EXISTS(SELECT 1 FROM kr_estimates open_e WHERE open_e.org_id=e.org_id AND open_e.customer_id=e.customer_id AND open_e.status IN('open','following_up','replied','visit_booked'))" : "AND e.status IN('open','following_up','replied')"} ${due ? "AND c.last_service_at IS NOT NULL AND c.last_service_at<=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 11 MONTH)" : ""} ORDER BY e.created_at LIMIT 1000`,
    [orgId]
  );
  const unique = [...new Map(candidates.map(c => [c.customer_id, c])).values()];
  const campaignId = uid("camp");
  await transaction(async connection => {
    await connection.execute(
      "INSERT INTO kr_campaigns(id,org_id,name,audience,status) VALUES(?,?,?,?,?)",
      [
        campaignId,
        orgId,
        input.name,
        input.audience,
        unique.length ? "scheduled" : "empty",
      ]
    );
    const enrollmentRows: any[][] = [],
      associationRows: any[][] = [],
      leadRows: any[][] = [];
    for (const candidate of unique) {
      let estimateId = candidate.id;
      if (past) {
        estimateId = uid("est");
        const token = randomBytes(32).toString("hex");
        // A service-check-in lead has no quoted scope or price. No previous closed estimate is messaged.
        leadRows.push([
          estimateId,
          orgId,
          `SERVICE-${randomUUID().slice(0, 12)}`,
          candidate.customer_id,
          candidate.owner_id || userId,
          "Service check-in — scope pending",
          "service_checkin",
          0,
          "warm",
          createHash("sha256").update(token).digest("hex"),
          "",
          "[]",
          JSON.stringify([
            {
              id: uid("event"),
              type: "created",
              body: "Service check-in lead; no quote or price has been promised.",
              actor: "Campaign",
              createdAt: new Date().toISOString(),
            },
          ]),
          "Ask about service needs before quoting",
          "campaign",
        ]);
      }
      const enrollmentId = uid("enr");
      enrollmentRows.push([enrollmentId, orgId, estimateId, sequence.id]);
      associationRows.push([
        uid("campest"),
        campaignId,
        orgId,
        estimateId,
        sequence.id,
        "scheduled",
      ]);
    }
    for (let start = 0; start < leadRows.length; start += 500) {
      const rows = leadRows.slice(start, start + 500);
      await connection.execute(
        `INSERT INTO kr_estimates(id,org_id,number,customer_id,owner_id,title,job_type,amount,temperature,public_token_hash,public_token,items,events,next_step,source) VALUES ${rows.map(() => "(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").join(",")}`,
        rows.flat()
      );
    }
    for (let start = 0; start < enrollmentRows.length; start += 500) {
      const rows = enrollmentRows.slice(start, start + 500);
      await connection.execute(
        `INSERT INTO kr_enrollments(id,org_id,estimate_id,sequence_id,next_run_at) VALUES ${rows.map(() => "(?,?,?,?,UTC_TIMESTAMP())").join(",")} ON DUPLICATE KEY UPDATE status='active',step_index=0,next_run_at=UTC_TIMESTAMP(),claim_until=NULL`,
        rows.flat()
      );
    }
    for (let start = 0; start < associationRows.length; start += 500) {
      const rows = associationRows.slice(start, start + 500);
      await connection.execute(
        `INSERT INTO kr_campaign_estimates(id,campaign_id,org_id,estimate_id,sequence_id,status) VALUES ${rows.map(() => "(?,?,?,?,?,?)").join(",")}`,
        rows.flat()
      );
    }
    await connection.execute(
      "UPDATE kr_estimates e JOIN kr_campaign_estimates ce ON ce.estimate_id=e.id AND ce.org_id=e.org_id SET e.status='following_up',e.next_step='Campaign follow-up scheduled' WHERE ce.org_id=? AND ce.campaign_id=?",
      [orgId, campaignId]
    );
    await connection.execute(
      "UPDATE kr_campaign_estimates ce JOIN kr_enrollments n ON n.org_id=ce.org_id AND n.estimate_id=ce.estimate_id AND n.sequence_id=ce.sequence_id SET ce.enrollment_id=n.id WHERE ce.org_id=? AND ce.campaign_id=?",
      [orgId, campaignId]
    );
    await connection.execute(
      "INSERT INTO kr_activity(id,org_id,action,detail,actor) VALUES(?,?,?,?,?)",
      [
        uid("act"),
        orgId,
        "campaign_scheduled",
        `${input.name}: ${unique.length} eligible customers scheduled; no messages claimed as sent.`,
        userId,
      ]
    );
  });
  return {
    id: campaignId,
    ...input,
    sequenceId: sequence.id,
    status: unique.length ? "scheduled" : "empty",
    enrolled: unique.length,
    sent: 0,
    replies: 0,
    visits: 0,
    recovered: 0,
  };
}
