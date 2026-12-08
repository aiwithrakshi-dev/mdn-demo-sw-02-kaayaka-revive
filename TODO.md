> Status discipline: an open outcome may be partially implemented. A screen existing is not proof of all its criteria. Read docs/ACCEPTANCE.md for final verified scope. Original clauses below remain unchanged except outcome heading syntax.

# Kaayaka Revive — implementation outcomes and full criteria

You are the full engineering, product and design team for this project. Read this whole prompt before writing code. Then plan, build, test, audit and polish until every item in the Final Acceptance Checklist (Section 17) passes. Do not stop at a prototype. No placeholder screens, dead buttons, "coming soon" labels or lorem ipsum anywhere.

**Product:** Kaayaka Revive ("Kaayaka" is the Kannada word for honest work). Keep the name in one constant (`APP_NAME`) so it can be renamed in one place.

**Pitch:** AC, solar, interiors, plumbing and electrical firms send hundreds of estimates nobody follows up. Kaayaka Revive imports them, follows up each one on WhatsApp, SMS, email and voice, handles replies with AI, books site visits, and shows the owner exactly how much revenue it recovered.

---

## [ ] Outcome 0. How to work

1. Read Sections 1 to 18 fully. Do Section 2 (skills) before any UI code.
2. Write `docs/PLAN.md` mapping each phase in Section 15 to tasks; tick them off as you go.
3. Build in the Section 15 order. After each phase, run the app, click through it, fix what is broken, then continue.
4. When something is ambiguous, choose what a careful senior engineer at a well-run SaaS company would choose, log it in one line in `docs/DECISIONS.md`, and keep going. Only stop to ask if something is truly impossible.
5. When feature-complete, run the audit loop in Section 13 until no Critical, High or Medium issues remain, then deliver Section 18.

---

## [ ] Outcome 1. Non-negotiable constraints

These win over anything else in this prompt.

1. **Frontend:** React 18+ with TypeScript and Vite, Tailwind CSS, shadcn/ui (Radix) primitives, React Router, TanStack Query, React Hook Form with Zod, Recharts, dnd-kit for the pipeline board, lucide-react icons, Framer Motion used sparingly.
2. **Backend:** Node.js 20+, Express with TypeScript, REST JSON API under `/api/v1`, Zod validation on every body, query and param, pino logging, node-cron jobs in the same process, Papa Parse (or csv-parse) for imports.
3. **Database: use the database that Manus provisions and manages for this web app (Manus's built-in database).** Do not use Supabase. Do not use Firebase, MongoDB Atlas, PlanetScale, Neon or any other external database service. Never ask the user to create a database account, paste a connection string or connect anything. Use Drizzle ORM with the dialect that matches the SQL engine Manus provides (MySQL-compatible or PostgreSQL), with real migrations and a real seed script.
4. **Works with dummy data from the first minute:** realistic seeded demo data (Section 8) so every screen is meaningful on first login, and every button does something real against the database.
5. **Working login:** email-and-password authentication built into this app (Section 10) with seeded demo accounts that sign in. Do not depend on any third-party login provider for the demo accounts. New sign-ups create a fresh workspace with guided onboarding.
6. **No payments:** no Stripe, Razorpay or any payment, billing, invoicing, checkout or subscription code. Estimate amounts and "recovered revenue" are tracked figures only. Plans may be listed on the landing page, but every plan button goes to sign-up. Customers can accept an estimate on its public page, which records their intent and books a visit; it never collects money.
7. **No API keys required:** WhatsApp, SMS, email, voice calls and CRM connections are simulated through clean adapter interfaces (Section 9). If Manus's built-in LLM integration is available, it may improve message wording and reply classification, but every feature must work fully without it.
8. **Production quality:** strict TypeScript, no browser console errors, no unhandled server rejections, responsive from 360 px to 1920 px, keyboard accessible, WCAG 2.2 AA contrast, light and dark themes, and loading, empty and error states on every data view.
9. **Multi-tenant:** every business is an organisation; every business row carries `org_id`; every query is scoped on the server to the signed-in user's organisation. Editing IDs in a request must never expose another organisation's data.
10. **One repository:** `client/` (React), `server/` (Express), `shared/` (Zod schemas and types used by both), npm workspaces. In production, Express serves the built client and the API from one origin.

---

## [ ] Outcome 2. Install and use the design skills (first)

Use the open-source skill library **https://github.com/aiwithrakshi-dev/claude-design-skills**. Each skill is a folder with a `SKILL.md`, at `plugins/<plugin>/skills/<skill>/SKILL.md`.

### 2.1 Install into the Manus Skills library

1. On the Skills page, click **+ Add → Import from GitHub** and paste each skill folder URL: `https://github.com/aiwithrakshi-dev/claude-design-skills/tree/main/plugins/<plugin>/skills/<skill>`
2. If a folder URL is not accepted, clone the repository, zip each skill folder on its own (with `SKILL.md` at the top of the zip), and add it with **+ Add → Upload a Skill**.
3. Review each `SKILL.md` and any scripts before use; never run a script you have not read.
4. Also clone the repo into your sandbox (for example `~/skills/claude-design-skills`) and read each listed `SKILL.md` in full before the phase that uses it, even if the library import worked.

### 2.2 Skills to install, by phase (paths relative to `plugins/`)

**Foundations, before any UI code:** `website-dev-ux-product/skills/ux-design-from-scratch`, `website-dev-design-taste/skills/design-taste-frontend`, `website-dev-mengto-collection/skills/no-ai-design-slop` (a quality gate on every screen), and from `website-dev-ux-product/skills/`: `ux-color`, `ux-typography`, `ux-layout-spacing-grids`, `ux-iconography`.

**Screens and components** (all in `website-dev-ux-product/skills/` unless noted): `ux-login-signup`, `ux-onboarding`, `ux-dashboard`, `ux-tables`, `ux-cards`, `ux-inputs-and-forms`, `ux-selection-controls`, `ux-buttons`, `ux-navigation`, `ux-menus`, `ux-search`, `ux-modals-and-dialogs`, `ux-tooltips`, `ux-empty-states`, `ux-loaders-and-progress`, `ux-error-recovery`, `ux-notifications-and-toasts`, `ux-activity-feed`, `ux-settings`, `ux-microcopy`, `ux-landing-page`; plus `website-dev-mengto-collection/skills/product-proof-saas` (landing page), `website-dev-emil-motion/skills/emil-design-eng` (interaction polish), `website-dev-emil-motion/skills/gestures` (board drag and drop) and `website-dev-framer-motion/skills/framer-motion-react` (the few animations).

**Audit, polish and verification:** from `website-dev-ux-product/skills/`: `ux-heuristics-audit`, `ux-accessibility-audit`, `ux-aesthetics-audit`, `ux-mobile-responsiveness-audit`, `ux-microcopy-audit`, `ux-information-architecture-audit`, `ux-dark-patterns-audit`, `ux-design-review`; plus `website-dev-interface-guidelines/skills/web-interface-guidelines`, `website-dev-mengto-collection/skills/audit-ai-design-slop`, `website-dev-ui-polish/skills/improve-ui`, `website-dev-ui-polish/skills/baseline-ui`, `website-dev-ui-polish/skills/fixing-accessibility`, `website-dev-ui-polish/skills/fixing-metadata`, `website-dev-emil-motion/skills/break-ui`, `website-dev-emil-motion/skills/animation-performance`, and `website-dev-mengto-collection/skills/iterate-until-verified` to run the final build, audit and fix loop.

Skip `ux-checkout-payment` (payments are out of scope). `ux-dark-patterns-audit` matters extra here: follow-up messaging must never pressure, mislead or ignore an opt-out. Record in `docs/SKILLS_USED.md` each skill, how it was installed (library or cloned repo) and which screens it shaped.

---

## [ ] Outcome 3. The product

**Problem:** trades businesses send estimates and then move on to the next job. Most open estimates never get a second message, missed calls go unanswered, and past customers due for a service are never reminded. The money is already in their pipeline; nobody has time to chase it, and the owner cannot see how much is slipping away.

**Modules:** estimates pipeline (board and table), imports (CSV with column mapping, plus simulated CRM connectors), follow-up sequences (multi-step, multi-channel, multilingual), AI reply handling (classifies replies, answers, handles objections, books visits, hands off), unified inbox, voice follow-ups and missed-call text-back (simulated), public estimate page for customers, schedule of site visits and jobs, customers and sites, reactivation campaigns (annual service and maintenance due), recovered-revenue attribution and analytics, team, settings, platform admin console.

### 3.1 Business types

The type is chosen at sign-up and sets default sequences, templates, job types, objection answers and wording. Keep wording in one terminology map.

| Type | Typical estimate | Site visit is called | Reactivation trigger |
|---|---|---|---|
| `hvac` (AC and appliance service) | AC installation, AMC plan, duct cleaning, ₹3,000 to ₹1,50,000 | Inspection | Annual maintenance due 11 months after last service |
| `solar` | Rooftop solar 3 to 10 kW, ₹1,80,000 to ₹6,50,000 | Site survey | Panel cleaning and health check every 6 months |
| `interiors` | Modular kitchen, wardrobes, full home interiors, ₹1,20,000 to ₹18,00,000 | Measurement visit | None by default; "Planning another room?" after 12 months |
| `plumbing_electrical` | Rewiring, bathroom fitting, inverter install, ₹2,000 to ₹80,000 | Site check | Safety check after 12 months |

### 3.2 Roles and permissions (enforce on the server for every endpoint)

| Permission | Platform admin | Owner | Sales manager | Sales rep | Dispatcher |
|---|---|---|---|---|---|
| Admin console (all organisations) | Yes | No | No | No | No |
| Dashboard and analytics | No | Yes | Yes | Own numbers | Schedule stats only |
| Estimates: view | No | All | All | Own only | All, read-only |
| Estimates: create, edit, mark won or lost | No | Yes | Yes | Own only | No |
| Inbox: read and reply | No | Yes | Yes | Own estimates' conversations | Visit-related only |
| Sequences and templates: edit | No | Yes | Yes | No | No |
| Imports and connectors | No | Yes | Yes | No | No |
| Schedule: book and move visits | No | Yes | Yes | Yes | Yes |
| Team, settings, attribution rules, reset demo data, delete workspace | No | Yes | Team only | No | No |

Technicians are schedulable people (`crew` records) and do not need logins. Hide controls a role cannot use, or disable them with a tooltip that says why.

---

## [ ] Outcome 4. Routes

**Public:** `/` landing (Section 12.1), `/login`, `/signup`, `/forgot-password`, `/reset-password/:token`, `/invite/:token`, `/q/:token` (public estimate page: the customer views the quote, accepts it, asks for changes, asks a question, or picks a visit slot), `/unsubscribe/:token`, `/privacy`, `/terms`, 404.

**App:** `/app` dashboard, `/app/onboarding`, `/app/estimates` (board and table toggle) and `/app/estimates/:id`, `/app/inbox` and `/app/inbox/:id`, `/app/calls` and `/app/calls/:id`, `/app/schedule`, `/app/customers` and `/app/customers/:id`, `/app/sequences` and `/app/sequences/:id`, `/app/campaigns` (reactivation), `/app/imports` and `/app/imports/:id`, `/app/analytics`, `/app/reports/recovered` (printable recovered-revenue report), `/app/activity`, `/app/settings/business`, `/app/settings/sending` (sending windows, frequency caps, opt-out keywords, sender names), `/app/settings/attribution`, `/app/settings/connectors`, `/app/settings/team`, `/app/settings/account`, `/app/settings/data`.

**Platform admin:** `/admin`, `/admin/organizations` and `/admin/organizations/:id`, `/admin/users`, `/admin/system` (health, job runs, simulated outbox).

**App shell:** collapsible left sidebar on desktop; bottom tab bar plus "More" on phones. Order: Dashboard, Estimates, Inbox (unread count), Schedule, Calls, Customers, divider, Sequences, Campaigns, Imports, Analytics, Settings. Top bar: organisation name and type badge, organisation switcher, command menu (Ctrl or Cmd + K) over estimates, customers and conversations with quick actions ("New estimate", "Import estimates"), notifications bell, user menu. Demo workspaces show a slim dismissible banner: "Demo workspace. Reset it any time in Settings → Data." A persistent "Recovered this month: ₹X" figure sits in the sidebar footer for owners and managers.

---

## [ ] Outcome 5. Core flows that must work end to end

1. **Demo sign-in:** "Try a demo account" chips on `/login` fill the form; signing in lands on a full dashboard.
2. **Sign-up and onboarding:** creates the organisation with type-specific sequences, templates, job types and objection answers, then walks through business details, sending window, team and crew, importing estimates (sample CSV offered) and turning on the first sequence.
3. **Import:** upload a CSV, map columns (suggested automatically), preview 20 rows with validation, choose duplicate handling (skip, update, create), import, see a summary with downloadable row errors, and optionally enrol open estimates in a sequence.
4. **Follow-up runs:** enrolled estimates get each step on time, inside the sending window and under frequency caps; every touch shows on the estimate timeline and in the outbox.
5. **Customer replies:** "Can you do it for ₹45,000?" is a price objection answered with the configured response and a visit offer; "Yes, come on Saturday" books a visit against crew availability; "Send revised quote" creates a rep task; "STOP", "ಬೇಡ" or "बंद करो" opts the customer out of everything.
6. **Public estimate page:** the link opens `/q/:token`, where the customer reviews the quote, then accepts, requests changes or picks a visit slot; status, timeline, inbox and schedule update at once.
7. **Win attribution:** marking an estimate won (or a customer accepting) decides whether it counts as recovered (Section 9.6) and shows why.
8. **Missed call and voice:** a simulated missed call triggers a WhatsApp text-back within a minute; a voice step runs a simulated AI call with transcript and outcome.
9. **Reactivation:** the owner picks "AMC due in the next 30 days", previews the audience and launches; replies flow into the inbox.
10. **Invite, password reset and reset demo data** work end to end in demo mode (Section 10, item 4).

---

## [ ] Outcome 6. Design system

Read the foundation skills first, then write `DESIGN.md` at the repo root and implement it as Tailwind tokens and CSS variables. Follow this direction unless a skill gives a strong written reason to change it (log changes in `docs/DECISIONS.md`).

**Direction:** a sharp sales tool for busy owners and reps: dense in tables and the board, roomy where decisions happen. Money is the hero: recovered revenue and pipeline value are always easy to find. It must look like a shipped product, not a template.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F7F7F4` | `#101214` | App background |
| `--surface` | `#FFFFFF` | `#171A1D` | Cards, board columns, tables |
| `--surface-2` | `#EFEFEA` | `#1F2327` | Hovers, headers |
| `--border` | `#E1E0D9` | `#2C3136` | Hairlines |
| `--ink` | `#16191C` | `#EEF0F2` | Main text |
| `--ink-2` | `#5A6067` | `#A9B0B7` | Secondary text |
| `--primary` | `#2F49C4` | `#8EA2FF` | Primary actions, links, focus, selected nav |
| `--money` | `#147A4B` | `#57C98E` | Recovered and won amounts, positive change |
| `--accent` | `#D9541E` | `#F28A5B` | Replied, needs action, hot estimates |
| `--danger` | `#B42318` | `#F07A6E` | Errors, destructive, opted out, lost |
| `--muted-status` | `#6B7280` | `#9AA3AD` | Expired, paused |

All text pairs must meet WCAG 2.2 AA; record checks in `DESIGN.md`. Estimate statuses: Open (ink-2), Following up (primary), Replied (accent), Visit booked (primary filled), Won (money), Lost (danger outline), Expired (muted), Opted out (danger). Channels use an icon plus a label, never colour alone.

**Type:** Manrope (400 to 800), with Noto Sans Kannada and Noto Sans Devanagari as fallbacks. Sizes 12, 14, 16, 20, 24, 32 px, plus 40 px for the headline money figure. Tabular, right-aligned figures in tables and KPIs. Sentence case everywhere.

**Space and shape:** 4 px grid; radius 8 px for controls, 12 px for cards; borders over shadows; one soft shadow for floating layers and the card being dragged.

**Components:** a standard shadcn/ui set (buttons with loading state, form controls, sortable Table with bulk and row actions, Dialog, Sheet, CommandMenu, Sonner toasts, Skeleton, EmptyState, ErrorState, KPI tile, ChartCard), plus product-specific ones: PipelineBoard and EstimateCard, MoneyFigure (₹ with Indian grouping and a change badge), SequenceStepEditor, TemplateEditor with variable chips and live preview, Timeline (touches, replies, calls, visits, status changes), ColumnMapper, ReplyClassifierBadge.

**Motion:** 120 to 220 ms; only for dialogs, sheets, toasts, board drag and drop, timeline inserts and the typing indicator. Respect `prefers-reduced-motion`.

**Words:** direct and practical. Buttons say what they do ("Start follow-up", "Mark as won", "Book site survey"). Follow-up templates are polite, short, specific, never pushy, and always include how to opt out. Money as "₹1,25,000" (Indian grouping) and compact "₹1.25 L" or "₹2.4 Cr" in KPIs with the full value in a tooltip. Dates like "Thu 4 Dec, 4:30 pm" in the organisation's timezone (default Asia/Kolkata).

---

## [ ] Outcome 7. Data model (Manus database through Drizzle ORM)

String UUID or ULID primary keys; `created_at` and `updated_at` (UTC) on every table; `org_id` with a foreign key on every business table; enums or check-constrained text for statuses; money stored as integer rupees (`*_inr`); soft delete (`deleted_at`) for customers and estimates.

**Identity and tenancy**
- `organizations`: id, name, slug, type (hvac, solar, interiors, plumbing_electrical), timezone (Asia/Kolkata), contact and address fields, is_demo, sender_name (for example "Arun from CoolBreeze"), onboarding_completed_at.
- `users` (unique lower-cased email, password_hash, full_name, is_platform_admin, theme, failed_login_count, locked_until, last_login_at); `memberships` (org_id, user_id, role: owner, sales_manager, sales_rep, dispatcher; status; unique per org and user); `invitations`, `sessions` and `password_reset_tokens` storing only token hashes with expiry times.

**Customers, sites and estimates**
- `customers`: id, org_id, full_name, phone (E.164, unique per org), alt_phone, email, preferred_language (en, kn, hi), company_name (for commercial customers), tags (JSON), source (import, manual, missed_call, referral, website, connector), opted_out_at, opt_out_channel, deleted_at. Indexes (org_id, phone), (org_id, full_name).
- `sites`: id, org_id, customer_id, label (Home, Office, Villa plot), address_line, area, city, pincode, notes (floor, access, roof type, kitchen size).
- `estimates`: id, org_id, number (per-org sequence, for example `CB-2026-0412`), customer_id, site_id, owner_user_id (the rep), job_type, title, subtotal_inr, discount_inr, tax_inr, total_inr, status (open, following_up, replied, visit_booked, won, lost, expired), lost_reason (price, timing, competitor, no_response, other), valid_until, sent_at, won_at, won_amount_inr, lost_at, public_token_hash, last_touch_at, last_reply_at, temperature (hot, warm, cold; computed from recency, replies and opens), source (import, manual, connector), external_ref, deleted_at. Indexes (org_id, status), (org_id, owner_user_id), (org_id, last_touch_at).
- `estimate_items` (description, quantity, unit, unit_price_inr, line_total_inr, sort_order) and `estimate_events` (type: created, imported, sent, viewed, touch_sent, reply_received, status_changed, visit_booked, accepted, change_requested, won, lost, note; actor_type: ai, user, customer, system; data JSON), which powers the estimate timeline.

**Sequences and touches**
- `sequences`: id, org_id, name, purpose (estimate_follow_up, missed_call, reactivation, post_visit), is_active, stop_on (JSON: reply, won, lost, visit_booked, opted_out), default_for_job_types (JSON).
- `sequence_steps`: id, org_id, sequence_id, position, delay_hours (from enrolment or previous step), channel (whatsapp, sms, email, voice), template_en, template_kn, template_hi, subject (email), include_estimate_link, only_if (JSON condition, for example "not viewed").
- `enrollments`: id, org_id, sequence_id, estimate_id (nullable), customer_id, status (active, paused, completed, stopped), current_position, next_run_at, stopped_reason (replied, won, lost, opted_out, manual, visit_booked), enrolled_by. Index (status, next_run_at). Unique active enrolment per (estimate_id, sequence_id).
- `touches`: id, org_id, enrollment_id, estimate_id, customer_id, step_id, channel, rendered_body, scheduled_for, sent_at, status (scheduled, sent, delivered, read, failed, skipped), skip_reason (quiet_hours_shifted, frequency_cap, opted_out, estimate_closed), opened_at. Index (org_id, sent_at).

**Conversations, calls and tasks**
- `conversations`: id, org_id, customer_id, estimate_id (nullable), channel (whatsapp, sms, email, web), status (open, needs_human, resolved), ai_paused, assigned_user_id, language, last_message_at, last_message_preview, unread_count.
- `messages`: id, org_id, conversation_id, direction (inbound, outbound, internal), author_type (customer, ai, user, system, note), author_user_id, body, language, classification (JSON: intent, confidence, entities such as amount, date and time), delivery_status (simulated). Index (conversation_id, created_at).
- `calls` and `call_turns`: id, org_id, customer_id, estimate_id, direction (inbound, outbound), kind (missed, ai_follow_up, answered_by_staff), started_at, duration_seconds, outcome (visit_booked, interested, callback_requested, not_interested, no_answer, opted_out), summary, scenario; turns with speaker (customer, ai, staff), text, offset_seconds.
- `tasks`: id, org_id, estimate_id, assigned_user_id, type (send_revised_quote, call_back, answer_question, check_site_photos), due_at, status (open, done), created_by_type (ai, user), note.

**Schedule**
- `crew` (full_name, skill_tags JSON: installation, survey, service, carpentry; phone; is_active) and `crew_hours` (weekday, starts_at, ends_at).
- `visits`: id, org_id, estimate_id, customer_id, site_id, crew_id, type (survey, inspection, measurement, installation, service), starts_at, ends_at, status (booked, confirmed, completed, cancelled, no_show), booked_by_type (ai, user, customer), notes. Index (org_id, crew_id, starts_at). Reject overlaps for the same crew member inside a transaction.
- `business_hours` and `holidays`: per weekday open and close times, and closed dates.

**Imports and connectors**
- `imports`: id, org_id, filename, kind (csv, connector), connector_key, status (mapping, validating, ready, importing, done, failed), column_mapping (JSON), duplicate_mode (skip, update, create), total_rows, created_count, updated_count, skipped_count, error_count, enrol_sequence_id, started_by.
- `import_rows`: import_id, row_number, raw (JSON), status (ok, error, duplicate), error_message.
- `connectors`: id, org_id, key (google_sheets, zoho_crm, tally, jobber), status (connected_simulated, disconnected), last_sync_at.

**Settings, attribution, audit**
- `sending_settings` (one per org): window_start (09:00), window_end (20:00), sunday_allowed (false), max_touches_per_customer_per_week (3), min_hours_between_touches (20), opt_out_keywords (JSON, defaults below), quiet_reply_message.
- `objection_answers`: objection (price, timing, competitor_quote, family_decision, trust, warranty), answer_en, answer_kn, answer_hi, offer_visit.
- `attribution_settings` (one per org): window_days (30), require_reply_or_view (true), count_reactivation (true).
- `attributions`: id, org_id, estimate_id, won_amount_inr, attributed (boolean), reason (for example "Replied to step 2 on 12 Nov, won 6 days later"), touch_id, decided_at, overridden_by, override_note.
- `outbox_messages` (simulated channel delivery), `notifications`, `audit_logs` (actor, action, target, before and after JSON, ip), `job_runs` (job, start, finish, status, items, error): as standard.

Default opt-out keywords: STOP, UNSUBSCRIBE, "no more messages", ಬೇಡ, ನಿಲ್ಲಿಸಿ, बंद करो, मत भेजो.

---

## [ ] Outcome 8. Seed data

Create `npm run db:seed` that is **idempotent**, **deterministic** (`faker.seed(7)` plus hand-written names) and **relative to today**. Expose the same logic per organisation for "Reset demo data". Run migrations and the seed automatically on first deploy so the live app has data with zero manual steps. Use fictional phone numbers in the +91 90000 1XXXX range and `.demo` email domains so nothing reaches a real person.

### 8.1 Demo organisations (all `is_demo = true`)

1. **CoolBreeze AC Services** (hvac, slug `coolbreeze`), Bengaluru, sender "Arun from CoolBreeze". Reps: Arun Shetty, Fatima Begum. Crew: Manju (installation), Ramesh (service), Abdul (service), Prakash (inspection). Job types: split AC installation, AMC plan, duct cleaning, VRF quote for offices. Estimates ₹3,000 to ₹1,50,000.
2. **Suryakiran Solar Solutions** (solar, slug `suryakiran-solar`), Mysuru, sender "Deepa from Suryakiran". Reps: Deepa Hegde, Rohan Kulkarni. Crew: Basavaraj (survey), Nagesh and Tom (installation). Job types: 3 kW, 5 kW and 10 kW rooftop, hybrid with battery, panel cleaning plan. Estimates ₹1,80,000 to ₹6,50,000.
3. **Mane Interiors and Modular Kitchens** (interiors, slug `mane-interiors`), Hassan, sender "Kavya from Mane Interiors". Reps: Kavya Gowda, Sameer Khan. Crew: Shivu (measurement), Raju and Ganesh (carpentry). Job types: modular kitchen, wardrobes, TV unit, 2BHK and 3BHK full interiors. Estimates ₹1,20,000 to ₹18,00,000.

### 8.2 Demo accounts (password for all: `Demo@12345`)

| Email | Role | Organisation |
|---|---|---|
| `admin@kaayaka.demo` | Platform admin | All |
| `owner@coolbreeze.demo` | Owner (also Sales manager at Suryakiran, to show the switcher) | CoolBreeze AC Services |
| `manager@coolbreeze.demo` | Sales manager | CoolBreeze AC Services |
| `arun@coolbreeze.demo` | Sales rep | CoolBreeze AC Services |
| `dispatch@coolbreeze.demo` | Dispatcher | CoolBreeze AC Services |
| `owner@suryakiran.demo` | Owner | Suryakiran Solar Solutions |
| `deepa@suryakiran.demo` | Sales rep | Suryakiran Solar Solutions |
| `owner@mane.demo` | Owner | Mane Interiors and Modular Kitchens |

When `DEMO_MODE=true` (the default here), `/login` shows "Try a demo account" chips (AC owner, AC sales rep, AC dispatcher, Solar owner, Interiors owner, Platform admin) that fill the form; the user still presses "Sign in".

### 8.3 Volumes per organisation (spread over the last 180 days)

- **Customers:** 300 to 500 with names typical of Karnataka, 10% commercial; about 55% English, 30% Kannada, 15% Hindi; 4% opted out.
- **Estimates:** 400 to 650 with 1 to 6 items and totals typical of the type. Older than 30 days: about 28% won, 32% lost (with reasons), 25% expired, the rest open. About 45% of wins had a Kaayaka touch first and about 70% of those meet the attribution rule, so recovered revenue is believable (for example ₹18 to ₹40 lakh over 180 days for the AC company).
- **Sequences and touches:** the defaults in 8.4 with most open estimates enrolled at different steps (some paused or stopped); 2,000 to 4,000 touches with delivery states; replies on about 22% of enrolled estimates.
- **Conversations:** 250 to 400 realistic exchanges matching their outcomes (price objections, "after Diwali", "send revised quote with 2 ACs", "my husband will decide", "already got it done", wrong numbers, opt-outs); about 15% Kannada script, 10% Hindi script, some Kanglish; about 10 open and 4 needing a human.
- **Calls:** 150 to 250 (missed calls with text-backs, AI follow-up calls with transcripts, staff-answered calls).
- **Visits:** past (completed, some no-shows) and the next 21 days booked across crew without overlaps; about 40% booked by AI or by the customer on the estimate page.
- **Also:** 30 to 60 tasks, 3 past imports (one with 12 row errors), Google Sheets shown as connected (simulated), reactivation audiences, notifications, about 300 audit entries and 48 hours of job runs.

### 8.4 Default sequences (also created for every new organisation, adapted to its type)

1. **Estimate follow-up:** day 0 WhatsApp with the estimate link; day 2 WhatsApp "Any questions about the quote?"; day 5 SMS (only if not viewed); day 9 voice call; day 14 email summary; day 21 WhatsApp "Should I keep this quote open or close it for now?".
2. **High-value estimate** (above a per-type threshold, for example ₹2,00,000 for solar): adds a day 1 rep call task and a day 7 free site visit offer.
3. **Missed-call text-back** within 1 minute. 4. **Reactivation** (service due, plus one follow-up after 5 days). 5. **Post-visit** updated quote 2 hours after a completed survey.

All stop on reply, won, lost, visit booked or opt-out. Write every template in English, Kannada and Hindi with variables `{customer_first_name}`, `{business_name}`, `{sender_name}`, `{job_title}`, `{estimate_total}`, `{estimate_link}`, `{visit_link}`, `{rep_name}`, `{valid_until}`, and always end with a short opt-out line ("Reply STOP to stop messages"). Example: "Hi {customer_first_name}, this is {sender_name}. Just checking you received the quote for {job_title} ({estimate_total}). You can view it here: {estimate_link}. Happy to answer any questions. Reply STOP to stop messages."

---

## [ ] Outcome 9. Follow-up engine, AI reply handling and simulated channels

Everything here must work with deterministic code, so the demo never depends on an external key.

### 9.1 Architecture (`server/src/engine/`)

- **`SequenceRunner`** (node-cron, every minute): claims due enrolments with an atomic update (safe if two runs overlap), checks stop conditions, renders the next step, applies sending rules (9.2), sends through the channel adapter, records the touch and estimate event, and schedules the next step. Records a `job_runs` row per run.
- **`ReplyBrain`** interface with `classify(context)` and `respond(context)`. **`RuleBrain`** is the default; **`LlmBrain`** (only when Manus's built-in LLM integration is available and `AI_PROVIDER=llm`) must return strict JSON validated by Zod, time out after 4 seconds, fall back to `RuleBrain`, and never invent prices, discounts, dates or availability.
- **`ActionExecutor`** applies actions (stop or pause enrolments, change status, create tasks, book visits, opt out, notify) in one transaction with audit logs. Also: **`VisitSlotFinder`** (9.5), **`AttributionService`** (9.6), **`TemperatureScorer`** (9.7) and channel adapters (9.8).

### 9.2 Sending rules (applied to every outbound automated message)

1. Only inside the sending window (default 9 am to 8 pm, no Sundays unless allowed); otherwise shift to the next allowed time (`quiet_hours_shifted`).
2. At most 3 automated touches per customer per week across all sequences, at least 20 hours apart; otherwise delay (`frequency_cap`).
3. Never message opted-out customers or send automated touches for won, lost or expired estimates; every automated message ends with the opt-out line in the customer's language.
4. A customer reply pauses automation for that estimate first; the brain decides what happens next. Staff messages skip caps but are still blocked for opted-out customers, with a clear explanation.

### 9.3 Reply intents

| Intent | Examples (en / kn / hi) | Behaviour |
|---|---|---|
| interested | "yes interested", "ಹೌದು ಬೇಕು", "हाँ करवाना है" | Offer 3 visit slots or acceptance on the estimate page; status Replied |
| book_visit | "come Saturday morning", "ಶನಿವಾರ ಬನ್ನಿ", "शनिवार को आ जाओ" | Find slots near the request, confirm, book; status Visit booked |
| price_objection | "too costly", "can you do 45k", "ಜಾಸ್ತಿ ಆಯ್ತು", "थोड़ा कम करो" | Send the configured price answer; never promise a discount; rep task "Price discussion" with the amount asked |
| revised_quote | "send quote for 2 ACs", "ಹೊಸ ಕೋಟ್ ಕಳಿಸಿ", "नया कोटेशन भेजो" | Acknowledge; rep task "Send revised quote" with details |
| timing_later | "after Diwali", "next month", "ಮುಂದಿನ ತಿಂಗಳು", "अगले महीने" | Agree; pause and re-enrol on that date (default 30 days) |
| decision_maker | "my husband will decide" | Offer a call or visit that suits both; slow the sequence |
| competitor | "got a cheaper quote", "already done elsewhere" | Cheaper: send the competitor answer and offer to review it. Done: mark lost (competitor), thank, stop |
| question | "warranty?", "which panels?" | Answer from estimate items, FAQs and objection answers; hand off if unknown |
| wrong_number | "wrong number", "who is this" | Apologise, stop, flag the phone, create a verify-contact task |
| opt_out | "STOP", "ಬೇಡ", "बंद करो" | Confirm once, opt out, stop every enrolment |
| human | "call me", "talk to the owner" | Call-back task, Needs human, notify rep and manager |
| unknown | anything else | Hand off with a suggested reply; never guess |

Detect language per message by script (Kannada U+0C80 to U+0CFF, Devanagari U+0900 to U+097F) and common transliterated words ("beda", "beku", "nahi", "kal"). Reply in the customer's language. Extract entities: amounts ("45k", "₹45,000", "45 thousand", "ನಲವತ್ತೈದು ಸಾವಿರ" where feasible), dates and times (today, tomorrow, weekdays, "Saturday morning", "after Diwali" mapped to a date configured per year in settings, "next month"), quantities ("2 ACs", "5 kW"). Put templates in `server/src/engine/i18n/{en,kn,hi}.ts`; note in `docs/DECISIONS.md` that a native speaker should review Kannada and Hindi copy before launch.

Every AI reply shows its classification and confidence in the inbox. Owners can set "Review before sending" per intent, so the AI drafts and a human approves.

### 9.4 Public estimate page `/q/:token`

A clean, mobile-first, printable page branded with the business: number, date, validity, site, line items, discount, tax, total and the rep, with four actions: **Accept estimate** (name plus "I agree to the scope above"; never asks for payment), **Request changes** (creates a task and an inbox message), **Ask a question** (a small chat using the same reply brain) and **Book a visit** (slot chips). The first view records `viewed`. Tokens are random, stored hashed, and expire 30 days after `valid_until`; the page is rate limited.

### 9.5 Visit slot finder

`findVisitSlots({ org, visitType, siteArea?, from, to, preferredWindow?, limit = 3 })` returns starts on a 30-minute grid inside business hours (outside holidays), inside crew hours, for crew whose skill tags fit the visit type, without overlapping that crew member's visits including 45 minutes of travel buffer, at least 3 hours from now and within 21 days. Prefer the requested window; if full, return the nearest alternatives and say so. Re-check inside the booking transaction; if taken meanwhile, offer fresh slots.

### 9.6 Revenue attribution (the number owners pay attention to)

When an estimate becomes won, `AttributionService.decide(estimate)` marks it **recovered by Kaayaka** when all of these hold: (1) at least one automated touch or AI reply was sent for it; (2) the win happened within `window_days` (default 30) after the last touch; and (3) if `require_reply_or_view` is on, the customer replied, viewed the estimate page or took a call after the first touch. Reactivation wins count when the campaign touch came first. Store the decision with a plain-language reason ("Viewed the quote after step 2 on 12 Nov; won 6 days later") and the deciding touch. Owners and managers can override with a note; overrides are audit-logged and shown in reports. Recovered revenue in every KPI equals the sum of `won_amount_inr` for attributed wins, so the dashboard, analytics and the recovered report always agree.

### 9.7 Temperature scoring

Score each open estimate daily and on every event: viewed the estimate page (+30), replied (+40), asked a question (+20), booked or requested a visit (+50), no activity for 10 days (−20), past validity (−40), high value for the type (+10). Hot is 60 or more, warm is 25 to 59, cold is below 25. Show it on cards and allow sorting by it. Document the formula in `docs/DECISIONS.md`.

### 9.8 Channels, missed calls and voice

- **`ChannelAdapter.send(message)`** with simulated WhatsApp, SMS, email and voice adapters that write to `outbox_messages` and move status to delivered and read after short delays (about 2% of SMS fail, to exercise error states). Document in `server/src/channels/README.md` how real providers would plug in; add no provider SDK now.
- **Customer simulator (demo mode):** "Simulate customer reply" on the estimate page and in the inbox, with presets for every intent in all three languages plus free text, so a demo shows the whole loop in seconds.
- **Missed call:** "Simulate missed call" records the call; the missed-call sequence sends the text-back within a minute.
- **Voice step:** a scripted caller (books a visit, price objection, call later, not interested, no answer) talks to the same brain; the call is saved with turns, duration, outcome and summary, and its actions applied.

---

## [ ] Outcome 10. Authentication and security

1. **Passwords:** bcrypt (cost 12) or argon2id; at least 8 characters with a letter and a number; live strength hint; reject the most common passwords.
2. **Sessions:** random 32-byte token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie `kr_session`, 14 days with sliding renewal; only its SHA-256 hash is stored; protected routes redirect to `/login?next=...`; Settings → Account lists sessions with "Sign out other sessions".
3. **Lockout:** 15 minutes after 5 failed attempts ("Too many attempts. Try again in 15 minutes."); log failed and successful sign-ins.
4. **Reset and invites:** random, hashed, single-use tokens (reset 30 minutes, invites 7 days). Emails go to the simulated outbox; with `DEMO_MODE=true` the link is also shown on screen, labelled "Demo mode: this link would be emailed."
5. **Tenant isolation:** a `requireOrg` middleware sets `req.org` and `req.membership`; every data function takes `orgId` and uses it in every `WHERE`; never trust an `org_id` from the client. Sales reps are further limited to their own estimates on the server. Integration tests try to read and change another organisation's and another rep's records by ID and expect 404.
6. **Authorisation:** `requireRole(...)` and permission helpers matching Section 3.2; `requirePlatformAdmin` for `/admin`; 403 with a clear message otherwise.
7. **Headers and CSRF:** helmet with a strict Content Security Policy, compression, `x-powered-by` off, and a required `X-Requested-With` header on every state-changing request.
8. **Limits:** rate limits on sign-in (10 per 15 minutes), sign-up, reset, public estimate actions (20 per 10 minutes per token) and imports; CSV uploads up to 5 MB and 10,000 rows; all text stored plain and rendered escaped; CSV exports protected against formula injection (prefix `=`, `+`, `-`, `@` with an apostrophe).
9. **Privacy and consent:** reps see full phone numbers only for their own customers; exports are audit-logged; opt-outs last until a manager re-enables them after the customer writes again; `/unsubscribe/:token` works without sign-in; "Delete workspace" requires typing the organisation name; `/privacy` says plainly that the demo sends no real messages.

---

## [ ] Outcome 11. API (`/api/v1`)

JSON only, Zod-validated; errors as `{ "error": { "code": "VISIT_SLOT_TAKEN", "message": "That slot was just booked. Pick another time.", "fields": {} } }` with the right status; lists accept `page`, `pageSize` (max 100), `sort`, `q` and filters and return `{ data, page, pageSize, total }`; ISO 8601 UTC dates; every mutation writes an audit log.

Resources: auth (signup, login, logout, me, forgot and reset password, switch organisation, sessions, accept invitation); estimates (filtered list, board grouped by status, create and edit with items, status change with won amount or lost reason, timeline, enrol or stop sequences, regenerate public link, simulate customer reply in demo mode); customers and sites (with opt-out and manager re-enable); sequences (steps, activate, preview a step for an estimate in any language); campaigns (audience preview, launch, results); inbox (conversations, messages after a cursor, reply, note, approve AI draft, assign, resolve, AI pause); calls (list, simulate missed call, run voice step); schedule (visits, crew, hours, `GET /visit-slots`); imports and connectors (upload, mapping, validate, run, error rows CSV, simulated connect and sync); tasks; settings; analytics and the recovered report (with attribution override); notifications; audit logs; global search; platform admin; and `GET /health` plus `GET /health/ready`. Public, unauthenticated, rate-limited endpoints serve `/q/:token` (view, accept, request changes, ask, visit slots, book) and unsubscribe.

---

## [ ] Outcome 12. Screens

Every data view has a content-shaped skeleton, an empty state with one action, an error state with "Try again", and success toasts. Filters live in the URL so links share and Back works.

1. **Login and sign-up:** form beside a live panel built from real components (an estimate card moving to Won with a reply bubble); single column on phones; show/hide password, inline errors, demo chips; sign-up picks the business type from four cards.
2. **Onboarding:** the steps from Section 5 with progress, a downloadable sample CSV and a "Use sample data" option.
3. **Dashboard:** "Recovered this month" as the headline MoneyFigure (change vs last month, from N estimates); KPIs: open pipeline value, replies waiting, visits booked this week, win rate with vs without follow-up; an "Act now" list (hot estimates with no next step, replies needing a human, tasks due); recovered revenue by week for 12 weeks; the funnel (sent, viewed, replied, visit booked, won); recent recovered wins with their reasons. Reps see their own numbers.
4. **Estimates:** board (status columns with ₹ totals; cards with customer, title, amount, age, temperature, next step; drag between columns, confirming Won and Lost) and table (sortable, bulk enrol, assign, mark lost, export), with filters for rep, job type, temperature, value and age.
5. **Estimate detail:** header (number, customer, amount, status, temperature), line items, a timeline of every touch, view, reply, call, visit, task and status change with its actor, a sequence panel (next send, pause, skip, stop), actions (send now, book visit, mark won or lost, copy link, simulate reply in demo mode) and the attribution box once won.
6. **Inbox:** three panes on desktop, stacked on phones; filters All, Needs human, Waiting for approval, Open, Resolved, channel, Mine; classification badges on customer messages; Approve, Edit or Discard on AI drafts; templates, internal notes and "Take over from AI".
7. **Schedule:** crew rows by day columns on desktop, a day list on phones; drag to move with conflict feedback; click an empty slot to book; visit drawer with status and site notes.
8. **Calls:** table with "Simulate missed call" and a detail page with transcript and resulting actions. **Customers:** table and profile with sites, estimates, conversations, visits and consent controls.
9. **Sequences:** list with enrolled, reply rate, visits and recovered ₹ per sequence; editor with steps on a vertical timeline (channel, delay, condition), template editor with variable chips and live preview in all three languages on a real estimate, and stop rules.
10. **Campaigns:** audience builder (last service date, job type, area), preview count and samples, sequence choice, launch and results.
11. **Imports:** history plus the wizard from Section 5 with real progress; connectors page with simulated Google Sheets, Zoho CRM, Tally and Jobber cards (connect, sync now, last sync).
12. **Analytics:** 30, 90, 180 days or custom vs the previous period: recovered revenue over time, funnel, reply rate and visits by step, channels, reply intents, lost reasons, time to first reply, rep leaderboard. Chart titles state the finding; each has "Show as table".
13. **Recovered revenue report:** a printable monthly list of attributed wins with amount, reason, deciding touch, totals and overrides.
14. **Settings, activity log and admin console** as listed in Section 4, each settings page saving on its own with an unsaved-changes guard.

### 12.1 Landing page

Use `ux-landing-page` and `product-proof-saas`. Header with "Sign in" and "Start free"; hero headline "Win back the jobs you already quoted", one supporting line, "Start free" and "Try the live demo" (signs into the AC owner demo), and an interactive preview built from the real board and reply components; how it works (import, follow up, recover); tabs for AC and HVAC, Solar, Interiors, Plumbing and electrical; languages (English, ಕನ್ನಡ, हिंदी); a "respectful follow-up" section (sending windows, frequency caps, one-tap opt-out); plans (Starter, Growth, Pro) listing what each includes, every button going to sign-up, noted "Free during early access"; FAQ; footer with privacy and terms. No fake testimonials, logos or statistics. SEO metadata, Open Graph tags, favicons, `robots.txt` and `sitemap.xml` via `fixing-metadata`.

---

## [ ] Outcome 13. UI/UX audit loop (required before finishing)

1. Screenshot every route at 360, 768, 1280 and 1920 px, light and dark, with seeded data, an empty new workspace, and `break-ui` worst cases (very long names, Kannada and Hindi text, 10,000-row tables, ₹18,00,000-plus totals, 40 line items, zero items).
2. Audit with `ux-heuristics-audit`, `ux-accessibility-audit`, `ux-aesthetics-audit`, `ux-mobile-responsiveness-audit`, `ux-microcopy-audit`, `ux-information-architecture-audit`, `ux-dark-patterns-audit` (including every follow-up template), `web-interface-guidelines`, `audit-ai-design-slop` and `improve-ui`.
3. Log findings in `docs/AUDIT_REPORT.md` (ID, screen, issue, rule, severity, fix, status) and fix every Critical, High and Medium one with `baseline-ui`, `fixing-accessibility`, `fixing-metadata` and `emil-design-eng`.
4. Verify by keyboard only (with a keyboard alternative to board drag), with a screen reader on login, estimates, inbox, import wizard and `/q/:token`, and with axe-core in Playwright on every route (zero serious or critical violations).
5. Repeat with `iterate-until-verified` until a full pass finds nothing Critical, High or Medium; add before-and-after screenshots of the ten biggest fixes.

---

## [ ] Outcome 14. Production readiness

- **Tests:** Vitest for sending rules, step scheduling, reply classification and entities in all three languages, VisitSlotFinder, attribution, temperature, CSV validation and RBAC. Supertest for auth, lockout, tenant and rep isolation, imports, the public estimate page and opt-out. Playwright for demo login, onboarding with sample data, CSV import, a touch being sent, a reply booking a visit, accepting on `/q/:token`, marking won and seeing recovered revenue update, and password reset. All pass; results in `docs/TEST_REPORT.md`.
- **Performance:** code splitting; virtualised lists above 200 items; indexed queries; dashboard API under 300 ms; imports in batches of 500 with progress; Lighthouse 90+ on the landing page and 95+ Accessibility on the dashboard.
- **Reliability and config:** React error boundary; error handler with request IDs and no leaked stack traces; graceful shutdown that finishes the current job batch; transactions for multi-step writes; idempotent jobs; validated environment variables (`NODE_ENV`, `PORT`, `SESSION_SECRET`, `APP_URL`, `DEMO_MODE` true, `AI_PROVIDER` rules, `DEFAULT_TIMEZONE`); the database connection comes from Manus automatically, never hard-coded.
- **Code quality:** ESLint and Prettier clean, zero TypeScript errors, shared Zod schemas, no unused dependencies, `server/src/{routes,services,db,engine,channels,jobs,imports,middleware}`.
- **Deploy** on Manus hosting with migrations and seed on first deploy; the live URL works from a fresh browser with the demo accounts.

---

## [ ] Outcome 15. Build phases

1. Skills and plan. 2. Foundations: `DESIGN.md`, tokens, fonts, themes, components, app shell. 3. Data: schema, migrations, seed; verify counts, no visit overlaps, attribution totals consistent. 4. Auth, roles, tenancy, demo chips, switcher, with tests. 5. Estimates board, table and detail, customers, schedule. 6. Imports and simulated connectors. 7. Sequences, sending rules and runner, channels, outbox. 8. Reply brain, inbox, customer simulator, public estimate page, missed calls and voice, with tests. 9. Attribution, temperature, analytics, recovered report, campaigns. 10. Admin console and landing page. 11. Tests and hardening (Section 14). 12. Audit loop (Section 13) until clean. 13. Final checklist and deliverables.

---

## [ ] Outcome 16. Do not

Use Supabase or any external database, or ask the user to connect one. Add any payment, invoicing or subscription code, or a payment link on the estimate page. Require any API key. Send automated messages outside the sending window, above the caps, or to opted-out customers. Let the AI promise discounts, prices or dates that are not in the data. Ship placeholder pages, fake buttons, "coming soon" or lorem ipsum. Invent testimonials, logos or statistics. Show raw errors or stack traces. Use emoji as icons, decorative 01/02/03 markers, purple gradients or heavy glassmorphism.

---

## [ ] Outcome 17. Final acceptance checklist

Verify each item on the deployed app, tick it in `docs/ACCEPTANCE.md`, and fix any failure before reporting completion.

- [ ] All eight demo accounts sign in; wrong passwords fail clearly; a sixth wrong attempt locks the account for 15 minutes.
- [ ] A new sign-up gets type-specific sequences and templates, can import the sample CSV in onboarding, and lands on a populated dashboard.
- [ ] Every route loads without console errors in light and dark themes at 360 px and 1440 px.
- [ ] A CSV with mixed good and bad rows imports the good rows, reports each bad row clearly, and respects the duplicate choice.
- [ ] An enrolled estimate receives its steps on schedule, respecting sending windows, caps and stop rules (tests prove it).
- [ ] Simulated replies in English, Kannada and Hindi are classified correctly for every intent in Section 9.3, with the right action each time.
- [ ] Opt-out by keyword or `/unsubscribe/:token` stops all automation immediately and blocks later sends.
- [ ] Accepting, requesting changes and booking on `/q/:token` update the estimate, inbox and schedule at once.
- [ ] Visits never overlap for a crew member, including travel buffer.
- [ ] Marking an estimate won produces the correct attribution decision and reason, and recovered revenue matches across dashboard, analytics and the report.
- [ ] Missed-call text-back and voice follow-up both work and appear on the right timelines.
- [ ] Users cannot see another organisation's data, and sales reps cannot see other reps' estimates (tests prove both).
- [ ] Password reset, invitation and Reset demo data work, and reset affects only that organisation.
- [ ] Exports are valid UTF-8 CSV with Kannada and Hindi names intact and protected against formula injection.
- [ ] All tests pass; Lighthouse targets are met; `docs/AUDIT_REPORT.md` has no open Critical, High or Medium findings; axe shows zero serious or critical violations.
- [ ] The repository contains no Supabase, payment or third-party database code or dependency.

---

## [ ] Outcome 18. Deliverables

Report back with: (1) the live URL and the demo accounts table; (2) five screenshots: dashboard with recovered revenue, estimates board, an estimate timeline showing a reply that booked a visit, the public estimate page in Kannada, analytics; (3) `README.md` covering the product, local setup, environment variables, scripts (`dev`, `build`, `start`, `db:migrate`, `db:seed`, `test`, `test:e2e`), architecture, the attribution rule, and how real WhatsApp, SMS, email, voice and CRM providers would plug into the adapters; (4) `DESIGN.md` and the `docs/` files named above; (5) a plain list of anything not completed, why, and the exact next step, or a statement that nothing is outstanding.

## Follow-up: comprehensive UI consistency and motion polish (3 December 2026)

- [x] Audit every routed UI page and its component/section spacing; record route coverage and concrete findings, preserving the distinction between source inspection, browser checks and full production acceptance.
- [x] Maintain a consistent 4px spacing rhythm and common content grid across dashboard, pipeline, inbox, schedule, operations, settings, admin, public and auth surfaces. Page content must not be indiscriminately centered; icons, labels and control contents must be optically centered and aligned, with right-aligned numeric tables preserved.
- [x] Add content-shaped skeleton loading effects for route, authentication and data-loading states, with accessible loading announcements and reduced-motion behavior; preserve empty/error recovery.
- [x] Add GSAP and attractive 21st.dev-inspired interaction/component polish while retaining the established Kaayaka visual identity, functional actions, keyboard access, light/dark themes and responsive layouts. No unsupported registry-import claims or heavy decorative animation.
- [x] Fix confirmed UI regressions and verify desktop/mobile light/dark coverage, loading states, console errors, alignment/overflow, reduced motion and existing automated checks. Keep unresolved production gates explicit; save a canonical checkpoint without silently republishing.

Evidence: `docs/ui-audit/REPORT.md`, 872 unique clean browser cells, 12 interaction checks, ten identity-validated capture pairs and 98 passing tests. UI implementation checkpoint `00018fbb854065d02962d606e9e33a33ab597249` is recorded without publication; original production acceptance outcomes above remain open.

## Follow-up: Campaigns layout correction (3 December 2026)

- [x] Re-audit `/app/campaigns` and repair missing section margins, panel padding, field/radio alignment, audience rows and campaign result metric spacing; prevent content collisions, clipping and horizontal overflow while preserving the established design and working campaign actions.
- [x] Verify seeded, empty and long multilingual/large-number Campaigns views at mobile/tablet/desktop sizes in light/dark, plus keyboard selection, loading/error and launch pending recovery. Record route-specific before/after evidence, run affected checks and save a canonical checkpoint without implicit publication; keep unrelated production gates open.

Evidence: `docs/ui-audit/campaigns/REPORT.md`, 48 unique clean final views, six passing interactions and 49 passing affected client tests. Canonical UI checkpoint `fd7da08faaf4a38204d99d963264cd7e5f91de0a` is recorded without publication. The original production acceptance outcomes above remain open.
