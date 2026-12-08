import { migrateCallCampaign } from "./callCampaignService";
import { migrateEngine } from "./engineMigration";
import { migrateAttribution } from "./attributionMigration";
import { migrateLegacyIndexes } from "./legacyIndexesMigration";
import { sql } from "./db";

const statements = [
  `CREATE TABLE IF NOT EXISTS kr_organizations (id varchar(64) PRIMARY KEY,name varchar(180) NOT NULL,slug varchar(120) NOT NULL UNIQUE,type varchar(32) NOT NULL,timezone varchar(64) NOT NULL DEFAULT 'Asia/Kolkata',sender_name varchar(120),is_demo tinyint NOT NULL DEFAULT 0,settings longtext,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS kr_users (id varchar(64) PRIMARY KEY,email varchar(320) NOT NULL UNIQUE,name varchar(160) NOT NULL,password_hash varchar(255) NOT NULL,is_platform_admin tinyint NOT NULL DEFAULT 0,failed_login_count int NOT NULL DEFAULT 0,locked_until datetime NULL,last_login_at datetime NULL,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS kr_memberships (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,user_id varchar(64) NOT NULL,role varchar(32) NOT NULL,status varchar(24) NOT NULL DEFAULT 'active',created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE KEY kr_membership_unique (org_id,user_id),KEY kr_membership_user (user_id))`,
  `CREATE TABLE IF NOT EXISTS kr_sessions (id varchar(64) PRIMARY KEY,user_id varchar(64) NOT NULL,token_hash varchar(128) NOT NULL UNIQUE,expires_at datetime NOT NULL,last_seen_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY kr_session_user (user_id))`,
  `CREATE TABLE IF NOT EXISTS kr_password_reset_tokens (id varchar(64) PRIMARY KEY,user_id varchar(64) NOT NULL,token_hash varchar(128) NOT NULL UNIQUE,expires_at datetime NOT NULL,used_at datetime NULL,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS kr_invitations (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,email varchar(320) NOT NULL,name varchar(160) NOT NULL,role varchar(32) NOT NULL,token_hash varchar(128) NOT NULL UNIQUE,expires_at datetime NOT NULL,used_at datetime NULL,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY kr_invitation_org (org_id,email))`,
  `CREATE TABLE IF NOT EXISTS kr_customers (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,name varchar(180) NOT NULL,phone varchar(32) NOT NULL,email varchar(320),area varchar(120),language varchar(8) NOT NULL DEFAULT 'en',source varchar(40) NOT NULL DEFAULT 'manual',opted_out tinyint NOT NULL DEFAULT 0,last_service_at datetime NULL,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,UNIQUE KEY kr_customer_phone (org_id,phone),KEY kr_customer_org_name (org_id,name))`,
  `CREATE TABLE IF NOT EXISTS kr_estimates (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,number varchar(40) NOT NULL,customer_id varchar(64) NOT NULL,owner_id varchar(64),title varchar(180) NOT NULL,job_type varchar(120) NOT NULL,amount int NOT NULL,status varchar(24) NOT NULL DEFAULT 'open',temperature varchar(12) NOT NULL DEFAULT 'warm',area varchar(120),sent_at datetime NULL,last_touch_at datetime NULL,last_reply_at datetime NULL,won_at datetime NULL,public_token_hash varchar(128) NOT NULL,public_token varchar(96) NOT NULL,items longtext,events longtext,attributed tinyint NULL,attribution_reason text,next_step varchar(180),source varchar(40) DEFAULT 'manual',created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,UNIQUE KEY kr_estimate_number (org_id,number),UNIQUE KEY kr_estimate_token (public_token_hash),KEY kr_estimate_org_status (org_id,status),KEY kr_estimate_owner (org_id,owner_id))`,
  `CREATE TABLE IF NOT EXISTS kr_conversations (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,customer_id varchar(64) NOT NULL,estimate_id varchar(64),channel varchar(24) NOT NULL DEFAULT 'whatsapp',status varchar(24) NOT NULL DEFAULT 'open',unread_count int NOT NULL DEFAULT 0,last_message text,updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,ai_paused tinyint NOT NULL DEFAULT 0,classification longtext,KEY kr_conversation_org (org_id,updated_at))`,
  `CREATE TABLE IF NOT EXISTS kr_messages (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,conversation_id varchar(64) NOT NULL,direction varchar(16) NOT NULL,body text NOT NULL,author varchar(120) NOT NULL,intent varchar(48),confidence int,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY kr_messages_conversation (conversation_id,created_at),KEY kr_messages_org (org_id))`,
  `CREATE TABLE IF NOT EXISTS kr_crew (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,name varchar(120) NOT NULL,skills longtext,phone varchar(32),active tinyint NOT NULL DEFAULT 1,KEY kr_crew_org (org_id))`,
  `CREATE TABLE IF NOT EXISTS kr_visits (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,estimate_id varchar(64) NOT NULL,customer_id varchar(64) NOT NULL,crew_id varchar(64),starts_at datetime NOT NULL,ends_at datetime NOT NULL,status varchar(24) NOT NULL DEFAULT 'booked',type varchar(40) NOT NULL DEFAULT 'inspection',booked_by varchar(24) NOT NULL DEFAULT 'user',created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY kr_visit_crew_time (org_id,crew_id,starts_at),KEY kr_visit_estimate (org_id,estimate_id))`,
  `CREATE TABLE IF NOT EXISTS kr_sequences (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,name varchar(180) NOT NULL,purpose varchar(48) NOT NULL,active tinyint NOT NULL DEFAULT 1,enrolled int NOT NULL DEFAULT 0,reply_rate int NOT NULL DEFAULT 0,recovered int NOT NULL DEFAULT 0,steps longtext,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY kr_sequence_org (org_id))`,
  `CREATE TABLE IF NOT EXISTS kr_calls (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,customer_name varchar(180) NOT NULL,estimate_id varchar(64),kind varchar(24) NOT NULL,direction varchar(16) NOT NULL,outcome varchar(48),duration int NOT NULL DEFAULT 0,summary text,turns longtext,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY kr_calls_org (org_id,created_at))`,
  `CREATE TABLE IF NOT EXISTS kr_imports (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,filename varchar(255) NOT NULL,status varchar(24) NOT NULL,total int NOT NULL DEFAULT 0,created int NOT NULL DEFAULT 0,skipped int NOT NULL DEFAULT 0,errors int NOT NULL DEFAULT 0,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY kr_import_org (org_id,created_at))`,
  `CREATE TABLE IF NOT EXISTS kr_campaigns (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,name varchar(180) NOT NULL,audience varchar(120) NOT NULL,status varchar(24) NOT NULL DEFAULT 'draft',sent int NOT NULL DEFAULT 0,replies int NOT NULL DEFAULT 0,visits int NOT NULL DEFAULT 0,recovered int NOT NULL DEFAULT 0,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS kr_activity (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,action varchar(120) NOT NULL,detail text,actor varchar(120) NOT NULL,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY kr_activity_org (org_id,created_at))`,
  `CREATE TABLE IF NOT EXISTS kr_notifications (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,user_id varchar(64),title varchar(180) NOT NULL,body text,read_at datetime NULL,created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY kr_notification_user (org_id,user_id,read_at))`,
  `CREATE TABLE IF NOT EXISTS kr_settings (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,section varchar(64) NOT NULL,value longtext,updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,UNIQUE KEY kr_settings_unique (org_id,section))`,
  `CREATE TABLE IF NOT EXISTS kr_connectors (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,connector_key varchar(64) NOT NULL,status varchar(32) NOT NULL DEFAULT 'disconnected',last_sync_at datetime NULL,UNIQUE KEY kr_connector_unique (org_id,connector_key))`,
  `CREATE TABLE IF NOT EXISTS kr_outbox (id varchar(64) PRIMARY KEY,org_id varchar(64) NOT NULL,estimate_id varchar(64),channel varchar(24) NOT NULL,body text NOT NULL,status varchar(24) NOT NULL DEFAULT 'delivered',created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY kr_outbox_org (org_id,created_at))`,
];

export async function migrate(): Promise<void> {
  for (const statement of statements) await sql(statement);
  await migrateEngine();
  await migrateAttribution();
  await migrateCallCampaign();
  await migrateLegacyIndexes();
}
export { statements as migrationStatements };

if (
  import.meta.url.endsWith("/migrate.ts") &&
  import.meta.url === `file://${process.argv[1]}`
)
  migrate()
    .then(() => process.exit(0))
    .catch(error => {
      console.error(error);
      process.exit(1);
    });
