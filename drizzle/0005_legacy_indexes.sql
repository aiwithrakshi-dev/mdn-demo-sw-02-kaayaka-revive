-- The initial managed schema created these tables with PRIMARY keys only.
-- Runtime migration server/legacyIndexesMigration.ts handles legacy databases
-- with equivalent indexes under different names and performs data preflight.
ALTER TABLE `kr_memberships`
  ADD UNIQUE KEY `kr_membership_unique` (`org_id`,`user_id`),
  ADD KEY `kr_membership_user` (`user_id`);
--> statement-breakpoint
ALTER TABLE `kr_invitations`
  ADD KEY `kr_invitation_org` (`org_id`,`email`);
--> statement-breakpoint
ALTER TABLE `kr_customers`
  ADD UNIQUE KEY `kr_customer_phone` (`org_id`,`phone`),
  ADD KEY `kr_customer_org_name` (`org_id`,`name`);
--> statement-breakpoint
ALTER TABLE `kr_estimates`
  ADD UNIQUE KEY `kr_estimate_number` (`org_id`,`number`),
  ADD UNIQUE KEY `kr_estimate_token` (`public_token_hash`),
  ADD KEY `kr_estimate_org_status` (`org_id`,`status`),
  ADD KEY `kr_estimate_owner` (`org_id`,`owner_id`);
--> statement-breakpoint
ALTER TABLE `kr_conversations`
  ADD KEY `kr_conversation_org` (`org_id`,`updated_at`);
--> statement-breakpoint
ALTER TABLE `kr_messages`
  ADD KEY `kr_messages_conversation` (`conversation_id`,`created_at`),
  ADD KEY `kr_messages_org` (`org_id`);
--> statement-breakpoint
ALTER TABLE `kr_crew`
  ADD KEY `kr_crew_org` (`org_id`);
--> statement-breakpoint
ALTER TABLE `kr_visits`
  ADD KEY `kr_visit_crew_time` (`org_id`,`crew_id`,`starts_at`),
  ADD KEY `kr_visit_estimate` (`org_id`,`estimate_id`);
--> statement-breakpoint
ALTER TABLE `kr_sequences`
  ADD KEY `kr_sequence_org` (`org_id`);
--> statement-breakpoint
ALTER TABLE `kr_calls`
  ADD KEY `kr_calls_org` (`org_id`,`created_at`);
--> statement-breakpoint
ALTER TABLE `kr_imports`
  ADD KEY `kr_import_org` (`org_id`,`created_at`);
--> statement-breakpoint
ALTER TABLE `kr_activity`
  ADD KEY `kr_activity_org` (`org_id`,`created_at`);
--> statement-breakpoint
ALTER TABLE `kr_notifications`
  ADD KEY `kr_notification_user` (`org_id`,`user_id`,`read_at`);
--> statement-breakpoint
ALTER TABLE `kr_settings`
  ADD UNIQUE KEY `kr_settings_unique` (`org_id`,`section`);
--> statement-breakpoint
ALTER TABLE `kr_connectors`
  ADD UNIQUE KEY `kr_connector_unique` (`org_id`,`connector_key`);
--> statement-breakpoint
ALTER TABLE `kr_outbox`
  ADD KEY `kr_outbox_org` (`org_id`,`created_at`);
