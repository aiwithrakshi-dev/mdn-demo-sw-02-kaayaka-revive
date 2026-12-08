CREATE TABLE `kr_activity` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`action` varchar(120) NOT NULL,
	`detail` text,
	`actor` varchar(120) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_activity_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_calls` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`customer_name` varchar(180) NOT NULL,
	`estimate_id` varchar(64),
	`kind` varchar(24) NOT NULL,
	`direction` varchar(16) NOT NULL,
	`outcome` varchar(48),
	`duration` int NOT NULL DEFAULT 0,
	`summary` text,
	`turns` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_calls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_campaigns` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`name` varchar(180) NOT NULL,
	`audience` varchar(120) NOT NULL,
	`status` varchar(24) NOT NULL DEFAULT 'draft',
	`sent` int NOT NULL DEFAULT 0,
	`replies` int NOT NULL DEFAULT 0,
	`visits` int NOT NULL DEFAULT 0,
	`recovered` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_campaigns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_connectors` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`connector_key` varchar(64) NOT NULL,
	`status` varchar(32) NOT NULL DEFAULT 'disconnected',
	`last_sync_at` timestamp,
	CONSTRAINT `kr_connectors_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_conversations` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`customer_id` varchar(64) NOT NULL,
	`estimate_id` varchar(64),
	`channel` varchar(24) NOT NULL DEFAULT 'whatsapp',
	`status` varchar(24) NOT NULL DEFAULT 'open',
	`unread_count` int NOT NULL DEFAULT 0,
	`last_message` text,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	`ai_paused` int NOT NULL DEFAULT 0,
	`classification` text,
	CONSTRAINT `kr_conversations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_crew` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`name` varchar(120) NOT NULL,
	`skills` text,
	`phone` varchar(32),
	`active` int NOT NULL DEFAULT 1,
	CONSTRAINT `kr_crew_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_customers` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`name` varchar(180) NOT NULL,
	`phone` varchar(32) NOT NULL,
	`email` varchar(320),
	`area` varchar(120),
	`language` varchar(8) NOT NULL DEFAULT 'en',
	`source` varchar(40) NOT NULL DEFAULT 'manual',
	`opted_out` int NOT NULL DEFAULT 0,
	`last_service_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_customers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_estimates` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`number` varchar(40) NOT NULL,
	`customer_id` varchar(64) NOT NULL,
	`owner_id` varchar(64),
	`title` varchar(180) NOT NULL,
	`job_type` varchar(120) NOT NULL,
	`amount` int NOT NULL,
	`status` varchar(24) NOT NULL DEFAULT 'open',
	`temperature` varchar(12) NOT NULL DEFAULT 'warm',
	`area` varchar(120),
	`sent_at` timestamp,
	`last_touch_at` timestamp,
	`last_reply_at` timestamp,
	`won_at` timestamp,
	`public_token_hash` varchar(128) NOT NULL,
	`public_token` varchar(96) NOT NULL,
	`items` text,
	`events` text,
	`attributed` int,
	`attribution_reason` text,
	`next_step` varchar(180),
	`source` varchar(40) DEFAULT 'manual',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_estimates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_imports` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`filename` varchar(255) NOT NULL,
	`status` varchar(24) NOT NULL,
	`total` int NOT NULL DEFAULT 0,
	`created` int NOT NULL DEFAULT 0,
	`skipped` int NOT NULL DEFAULT 0,
	`errors` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_imports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_memberships` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`role` varchar(32) NOT NULL,
	`status` varchar(24) NOT NULL DEFAULT 'active',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_memberships_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_messages` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`conversation_id` varchar(64) NOT NULL,
	`direction` varchar(16) NOT NULL,
	`body` text NOT NULL,
	`author` varchar(120) NOT NULL,
	`intent` varchar(48),
	`confidence` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_notifications` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`user_id` varchar(64),
	`title` varchar(180) NOT NULL,
	`body` text,
	`read_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_organizations` (
	`id` varchar(64) NOT NULL,
	`name` varchar(180) NOT NULL,
	`slug` varchar(120) NOT NULL,
	`type` varchar(32) NOT NULL,
	`timezone` varchar(64) NOT NULL DEFAULT 'Asia/Kolkata',
	`sender_name` varchar(120),
	`is_demo` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	`settings` text,
	CONSTRAINT `kr_organizations_id` PRIMARY KEY(`id`),
	CONSTRAINT `kr_organizations_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `kr_outbox` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`estimate_id` varchar(64),
	`channel` varchar(24) NOT NULL,
	`body` text NOT NULL,
	`status` varchar(24) NOT NULL DEFAULT 'delivered',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_outbox_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_password_reset_tokens` (
	`id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`token_hash` varchar(128) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_password_reset_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `kr_password_reset_tokens_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `kr_sequences` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`name` varchar(180) NOT NULL,
	`purpose` varchar(48) NOT NULL,
	`active` int NOT NULL DEFAULT 1,
	`enrolled` int NOT NULL DEFAULT 0,
	`reply_rate` int NOT NULL DEFAULT 0,
	`recovered` int NOT NULL DEFAULT 0,
	`steps` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_sequences_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_sessions` (
	`id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`token_hash` varchar(128) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`last_seen_at` timestamp NOT NULL DEFAULT (now()),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `kr_sessions_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `kr_settings` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`section` varchar(64) NOT NULL,
	`value` text,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kr_users` (
	`id` varchar(64) NOT NULL,
	`email` varchar(320) NOT NULL,
	`name` varchar(160) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`is_platform_admin` int NOT NULL DEFAULT 0,
	`failed_login_count` int NOT NULL DEFAULT 0,
	`locked_until` timestamp,
	`last_login_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_users_id` PRIMARY KEY(`id`),
	CONSTRAINT `kr_users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `kr_visits` (
	`id` varchar(64) NOT NULL,
	`org_id` varchar(64) NOT NULL,
	`estimate_id` varchar(64) NOT NULL,
	`customer_id` varchar(64) NOT NULL,
	`crew_id` varchar(64),
	`starts_at` timestamp NOT NULL,
	`ends_at` timestamp NOT NULL,
	`status` varchar(24) NOT NULL DEFAULT 'booked',
	`type` varchar(40) NOT NULL DEFAULT 'inspection',
	`booked_by` varchar(24) NOT NULL DEFAULT 'user',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `kr_visits_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` varchar(32) NOT NULL DEFAULT 'user';