import { sql } from "./db";

/**
 * Attribution and delivery-recovery tables are additive so existing customer
 * data is never rewritten or truncated during deploys.
 */
export const attributionStatements = [
  `CREATE TABLE IF NOT EXISTS kr_attributions (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,estimate_id varchar(64) NOT NULL,touch_id varchar(64) NULL,decided_at datetime NOT NULL,reason text NOT NULL,amount int NOT NULL,attributed tinyint NOT NULL DEFAULT 0,override_actor varchar(160) NULL,override_note text NULL,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,UNIQUE KEY kr_attribution_estimate (org_id,estimate_id),KEY kr_attribution_org_decided (org_id,decided_at))`,
  `CREATE TABLE IF NOT EXISTS kr_audit_logs (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,actor_type varchar(24) NOT NULL DEFAULT 'system',actor_id varchar(64) NULL,action varchar(120) NOT NULL,target_type varchar(64) NULL,target_id varchar(64) NULL,before_json longtext NULL,after_json longtext NULL,ip varchar(64) NULL,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY kr_audit_org (org_id,created_at),KEY kr_audit_target (org_id,target_type,target_id))`,
];

async function addColumn(statement: string): Promise<void> {
  try {
    await sql(statement);
  } catch (error: any) {
    if (error?.code !== "ER_DUP_FIELDNAME") throw error;
  }
}

export async function migrateAttribution(): Promise<void> {
  for (const statement of attributionStatements) await sql(statement);
  // A separate lease timestamp lets the runner recover a crashed processing claim.
  await addColumn("ALTER TABLE kr_outbox ADD COLUMN claimed_at datetime NULL");
}
