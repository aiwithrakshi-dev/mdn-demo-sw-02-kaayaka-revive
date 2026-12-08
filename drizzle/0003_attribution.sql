CREATE TABLE IF NOT EXISTS `kr_attributions` (
  `id` varchar(64) NOT NULL,
  `org_id` varchar(64) NOT NULL,
  `estimate_id` varchar(64) NOT NULL,
  `touch_id` varchar(64),
  `decided_at` datetime NOT NULL,
  `reason` text NOT NULL,
  `amount` int NOT NULL,
  `attributed` tinyint NOT NULL DEFAULT 0,
  `override_actor` varchar(160),
  `override_note` text,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `kr_attributions_id` PRIMARY KEY(`id`),
  CONSTRAINT `kr_attribution_estimate` UNIQUE(`org_id`,`estimate_id`),
  KEY `kr_attribution_org_decided` (`org_id`,`decided_at`)
);

CREATE TABLE IF NOT EXISTS `kr_audit_logs` (
  `id` varchar(64) NOT NULL,
  `org_id` varchar(64) NOT NULL,
  `actor_type` varchar(24) NOT NULL DEFAULT 'system',
  `actor_id` varchar(64),
  `action` varchar(120) NOT NULL,
  `target_type` varchar(64),
  `target_id` varchar(64),
  `before_json` longtext,
  `after_json` longtext,
  `ip` varchar(64),
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `kr_audit_logs_id` PRIMARY KEY(`id`),
  KEY `kr_audit_org` (`org_id`,`created_at`),
  KEY `kr_audit_target` (`org_id`,`target_type`,`target_id`)
);

ALTER TABLE `kr_outbox` ADD COLUMN `claimed_at` datetime NULL;
