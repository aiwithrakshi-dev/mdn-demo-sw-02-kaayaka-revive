import { sql } from "./db";

/**
 * Runtime tables used by the deterministic recovery engine. These statements are
 * deliberately additive: the managed database may contain user-created rows,
 * so migration never truncates or rewrites business data.
 */
export const engineStatements = [
  `CREATE TABLE IF NOT EXISTS kr_public_links (token_hash varchar(128) PRIMARY KEY,org_id varchar(64) NOT NULL,estimate_id varchar(64) NOT NULL,expires_at datetime NOT NULL,KEY kr_public_link_estimate(org_id,estimate_id))`,
  `CREATE TABLE IF NOT EXISTS kr_enrollments (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,estimate_id varchar(64) NOT NULL,sequence_id varchar(64) NOT NULL,step_index int NOT NULL DEFAULT 0,status varchar(20) NOT NULL DEFAULT 'active',next_run_at datetime NOT NULL,claim_until datetime NULL,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE KEY kr_enrollment_unique(org_id,estimate_id,sequence_id),KEY kr_enrollment_due(status,next_run_at))`,
  `CREATE TABLE IF NOT EXISTS kr_touches (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,estimate_id varchar(64) NOT NULL,customer_id varchar(64) NOT NULL,channel varchar(24) NOT NULL,kind varchar(24) NOT NULL DEFAULT 'automated',body text NOT NULL,sent_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,step_id varchar(64),outbox_id varchar(64) NOT NULL UNIQUE,KEY kr_touch_customer(org_id,customer_id,sent_at),KEY kr_touch_estimate(org_id,estimate_id,sent_at))`,
  `CREATE TABLE IF NOT EXISTS kr_engagements (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,estimate_id varchar(64) NOT NULL,customer_id varchar(64) NOT NULL,type varchar(32) NOT NULL,occurred_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY kr_engagement_estimate(org_id,estimate_id,occurred_at))`,
  `CREATE TABLE IF NOT EXISTS kr_tasks (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,estimate_id varchar(64),customer_id varchar(64),title varchar(180) NOT NULL,detail text,status varchar(20) NOT NULL DEFAULT 'open',due_at datetime,assigned_user_id varchar(64),created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY kr_task_org(org_id,status))`,
  `CREATE TABLE IF NOT EXISTS kr_job_runs (id varchar(64) PRIMARY KEY,org_id varchar(64) NULL,job varchar(120) NULL,started_at datetime NOT NULL,finished_at datetime NULL,sent int NOT NULL DEFAULT 0,\`delayed\` int NOT NULL DEFAULT 0,stopped int NOT NULL DEFAULT 0,items int NOT NULL DEFAULT 0,error text NULL,KEY kr_job_org(org_id,started_at))`,
  `CREATE TABLE IF NOT EXISTS kr_audit_logs (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,actor_type varchar(24) NOT NULL DEFAULT 'system',actor_id varchar(64) NULL,action varchar(120) NOT NULL,target_type varchar(64) NULL,target_id varchar(64) NULL,before_json longtext NULL,after_json longtext NULL,ip varchar(64) NULL,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY kr_audit_org(org_id,created_at),KEY kr_audit_target(org_id,target_type,target_id))`,
  `CREATE TABLE IF NOT EXISTS kr_import_errors (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,import_id varchar(64) NOT NULL,\`row_number\` int NOT NULL,detail text NOT NULL,KEY kr_import_error_job(org_id,import_id))`,
];

async function addColumn(statement: string, duplicateCodes: string[]) {
  try {
    await sql(statement);
  } catch (error: any) {
    if (!duplicateCodes.includes(error?.code)) throw error;
  }
}

export async function migrateEngine() {
  for (const statement of engineStatements) await sql(statement);
  // Older managed instances may have the original minimal job-run table.
  await addColumn(
    "ALTER TABLE kr_job_runs ADD COLUMN org_id varchar(64) NULL",
    ["ER_DUP_FIELDNAME"]
  );
  await addColumn("ALTER TABLE kr_job_runs ADD COLUMN job varchar(120) NULL", [
    "ER_DUP_FIELDNAME",
  ]);
  await addColumn(
    "ALTER TABLE kr_job_runs ADD COLUMN items int NOT NULL DEFAULT 0",
    ["ER_DUP_FIELDNAME"]
  );
  await addColumn(
    "ALTER TABLE kr_job_runs ADD COLUMN `delayed` int NOT NULL DEFAULT 0",
    ["ER_DUP_FIELDNAME"]
  );
  await addColumn(
    "ALTER TABLE kr_job_runs ADD COLUMN stopped int NOT NULL DEFAULT 0",
    ["ER_DUP_FIELDNAME"]
  );
  await addColumn(
    "ALTER TABLE kr_job_runs ADD KEY kr_job_org (org_id,started_at)",
    ["ER_DUP_KEYNAME"]
  );
  await addColumn(
    "ALTER TABLE kr_estimates ADD COLUMN valid_until datetime NULL",
    ["ER_DUP_FIELDNAME"]
  );
  await addColumn("ALTER TABLE kr_outbox ADD COLUMN send_at datetime NULL", [
    "ER_DUP_FIELDNAME",
  ]);
  await sql(
    "UPDATE kr_estimates SET valid_until=DATE_ADD(created_at,INTERVAL 30 DAY) WHERE valid_until IS NULL"
  );
  // Preserve the product's raw-public-token='' rule. Public access uses hashes/links.
  await sql("UPDATE kr_estimates SET public_token='' WHERE public_token<>''");
}
