# kaayaka revive

**MDN-DEMO-SW-02** · demo project by [MyDesignNexus](https://github.com/aiwithrakshi-dev)

| | |
|---|---|
| Demo number | MDN-DEMO-SW-02 |
| Live demo | https://demo-01.manus.space/ |
| Prompt | https://drive.google.com/file/d/1ffPo-tlpKSWpoxUcc_sEEJZdVJdEM0K_/view?usp=sharing |
| Source archive | https://drive.google.com/file/d/1_0m6GBhtJPgkpwzC-ws-HadKwr2D9fe6/view?usp=sharing |
| Platform | manus.im |
| Developer | Rakshith |
| Licence | [MIT](LICENSE) |

---

# Kaayaka Revive

A revenue-recovery workspace for Indian AC/HVAC, solar, interiors, plumbing and electrical businesses. Track estimates, follow up respectfully, classify simulated replies, arrange crew visits and explain recovered revenue.

**Demo safety:** WhatsApp, SMS, email, voice calls and CRM connections are simulated. No payment, billing, invoicing or checkout is implemented. Estimate acceptance records intent; it does not collect money. Fictional demo records are clearly labelled. There is no outbound email adapter.

## Demo logins

**Sign-in page:** [Open Kaayaka Revive demo login](https://kaayaka-9hzm3tet.manus.space/login)

Use any of the following eight demo accounts. The shared password is **`Demo@12345`**.

| Email | Password | Role | Demo workspace |
|---|---|---|---|
| `owner@coolbreeze.demo` | `Demo@12345` | Owner; also Solar sales manager | CoolBreeze AC Services |
| `manager@coolbreeze.demo` | `Demo@12345` | Sales manager | CoolBreeze AC Services |
| `arun@coolbreeze.demo` | `Demo@12345` | Sales rep | CoolBreeze AC Services |
| `dispatch@coolbreeze.demo` | `Demo@12345` | Dispatcher | CoolBreeze AC Services |
| `owner@suryakiran.demo` | `Demo@12345` | Owner | Suryakiran Solar Solutions |
| `deepa@suryakiran.demo` | `Demo@12345` | Sales rep | Suryakiran Solar Solutions |
| `owner@mane.demo` | `Demo@12345` | Owner | Mane Interiors and Modular Kitchens |
| `admin@kaayaka.demo` | `Demo@12345` | Platform admin | Administration only |

For the quickest tour, sign out of any existing app account, open the sign-in page, select **AC owner**, then press **Sign in**. Demo chips fill the form without submitting; accounts not listed as chips can be entered manually. The landing page's **Try the live demo** action signs into the AC owner account directly.

The three demo businesses are already populated with fictional customers, estimates, conversations, calls, visits and follow-up sequences. Newly signed-up workspaces intentionally start empty, so use a demo login to explore sample data. The platform-admin account opens the admin console rather than a business dashboard.

The published site is currently **Private**, so Manus login and site access are required before the app sign-in page. For anonymous page access, the site owner can choose **Change visibility → Public** on the publish result card; this does not change the app's demo credentials.

## Run locally

Node.js 22 and pnpm 10.18.0 are used by the production container. The repository declares `client`, `server` and `shared` workspace packages. Root scripts run the integrated app.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Manus supplies the managed MySQL `DATABASE_URL` automatically. Local setup needs access to that managed environment; do not add an external database service. Do not commit `.env` or credentials. Development listens on port 3000. Production Express serves the built SPA and REST API from one origin.

The scripts currently declared in `package.json` are:

| Script | Purpose |
|---|---|
| `pnpm dev` | Development Express/Vite server. |
| `pnpm build` | Vite client build plus bundled production server. |
| `pnpm start` | Start the production Express bundle. |
| `pnpm check` | TypeScript check with no emit. |
| `pnpm format` | Write Prettier formatting across the repository. |
| `pnpm format:check` | Check Prettier formatting for `client/src`, `server`, `shared` and `tests`. |
| `pnpm lint` | ESLint for `client/src`, `server`, `shared` and `tests`. |
| `pnpm test` | Vitest test run. |
| `pnpm db:push` | Generate and apply Drizzle migrations. |
| `pnpm db:migrate` | Apply the application migrations through `server/migrate.ts`. |
| `pnpm db:seed` | Run the idempotent fictional demo seed. |
| `pnpm dev:static` / `pnpm build:static` | Run / build the static Vite app. |
| `pnpm test:e2e` | Playwright browser tests. |
| `pnpm test:audit` | Browser audit runner. |
| `pnpm test:public-audit` | Public-route audit runner. |
| `pnpm test:admin-audit` / `pnpm test:token-audit` | Separate admin and valid-token route matrices. |
| `pnpm test:lighthouse` | Lighthouse runner. |

Install Chromium with `pnpm exec playwright install chromium`. Browser tests and demos write to the same managed database used by the app. Do not run destructive tests against business data. Tests use fictional `.demo` records. Set `TEST_BASE_URL` for a permitted alternative test environment.

## Configuration

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Manus-managed MySQL, injected automatically; never browser-visible. |
| `NODE_ENV` | Development uses Vite middleware; production serves `dist/public`. |
| `PORT` | HTTP listener, default 3000. |
| `LOG_LEVEL` | Pino level, default `info`. |
| `DEMO_MODE` | Validated `true` or `false`, default `true`. Enables exact-demo reset-link disclosure, not email delivery. |
| `AI_PROVIDER` | Validated `rules` or `llm`, default `rules`; deterministic operation needs no key. |
| `APP_URL` | Intended application origin; browser navigation uses relative URLs. |
| `DEFAULT_TIMEZONE` | Product default is `Asia/Kolkata`. |

The active first-party REST/password auth path uses an `HttpOnly` `kr_session` cookie containing a random 32-byte value; only its SHA-256 hash is stored in `kr_sessions`. Sessions expire after 14 days and are extended on authenticated use. `SESSION_SECRET` is not required for this database-backed session path because it does not sign sessions with a shared secret. HTTPS embedded Preview requires `SameSite=None; Secure`; local HTTP has a separate policy.

## Demo password recovery

The eight accounts in [Demo logins](#demo-logins) are the exact identities for which a simulated password-reset link may be disclosed.

The forgot-password endpoint returns a simulated `demoLink` only for those exact eight published emails when `DEMO_MODE` is not the literal `false`. It does not send an email. An arbitrary real-workspace or new-workspace email receives no link; because there is no actual email adapter, password recovery is unavailable for those accounts. Unknown addresses receive no link as well. Reset values are random and only their hashes are stored; the raw value is present only in the disclosed one-time URL.

## Architecture

- `client/src/App.tsx`: lazy React Router screens, error boundary, theme and query providers.
- `client/src/components/`: product primitives, Radix dialogs, responsive navigation and role boundaries.
- `client/src/lib/api.ts`: REST client, TanStack Query cache, typed view contracts, Indian currency/dates and formula-safe UTF-8 CSV export.
- `client/src/pages/`: dashboard, pipeline/detail, inbox/schedule, operations and public/auth/legal screens.
- `server/_core/index.ts`: Express, security headers, cron registration, migration/seed and development/production serving.
- `server/api.ts`: active REST resources under `/api/v1`, password auth, server authorization, workspace serialization, simulated actions, password recovery and the owner-only demo reset route.
- `server/recoveryService.ts`: transactional estimate events, engagement, enrollment, simulated outbox/touch dispatch, sequence batches, attribution decisions and attribution overrides.
- `server/importService.ts`: local CSV parsing, header mapping, validation, duplicate handling and transactional customer/estimate import. Invalid rows are recorded and skipped while infrastructure failures roll back the import.
- `server/visitService.ts`: offered-slot calculation and transactional visit booking/moving. The booking transaction locks the estimate, moving visit and crew, rechecks availability and conflicts, then stops follow-up and cancels queued outbox work.
- `server/publicLinks.ts`: mints random public-quote values and stores only SHA-256 token hashes in `kr_public_links`; the raw value is returned only as the generated `/q/<token>` path.
- `server/callCampaignService.ts`: selects and de-duplicates an eligible audience, then transactionally persists the campaign, campaign-estimate associations and enrollments. It returns simulated counters (`sent`, `replies`, `visits` and `recovered` start at zero); it does not contact a CRM, phone provider or customer.
- `server/db.ts`: managed MySQL pool, transactions and Drizzle support.
- `server/migrate.ts`, `drizzle/`: application migrations and schema history.
- `server/seed.ts`: deterministic, today-relative fictional seed, `seedIfNeeded()` guard and demo reset implementation.
- `shared/`: product name, business terminology and Zod contracts.
- `tests/`: browser recovery-flow checks and route screenshot/axe runner.
- `docs/`: original specification, decisions, plan, skill use, tests, audit and acceptance status.

The active app uses REST under `/api/v1`, not the retained starter tRPC/OAuth examples. Business scope comes from the signed-in membership, never an authoritative client-supplied organization ID. UI restrictions supplement server permissions.

### Transactional recovery flows

When an estimate is marked won, `recoveryService.ts` locks the estimate and existing attribution, evaluates touches, engagement and attribution settings, then updates the estimate, inserts the attribution decision, cancels active enrollment/outbox work and records activity in one transaction. The event append follows that transaction. Attribution overrides also lock and update the attribution and estimate and write an audit record in one transaction.

`visitService.ts` preflights an offered 30-minute slot, then rechecks it inside a transaction while holding the relevant estimate, visit and crew locks. It prevents a race-created conflict before inserting or moving the visit, changes the estimate to `visit_booked`, stops enrollments, cancels queued outbox messages and records a customer/AI engagement when applicable.

### Hash-only token handling

Password sessions, password-reset values, invitation values and public quote-link values are generated randomly. Persistence stores hashes rather than raw tokens. A raw value is exposed only where the current flow must return a one-time URL; the seed report’s `Raw public tokens` column verifies that seeded estimates have no raw `public_token` values.

### Demo reset and seeding boundaries

The owner-only `POST /api/v1/settings/reset-demo` route requires the literal confirmation `RESET`. `resetDemoOrg(orgId)` first verifies that the organization is one of the fictional demo organizations and has `is_demo=1`. It then performs a full organization-scoped deletion across the reset tables in one transaction, including base demo rows, imported rows and user-created rows in that demo workspace, and restores the organization metadata. After that transaction commits, it calls `seedDemo(orgId)` separately. Deletion and rebuilding are therefore **not one atomic rebuild**: a failure during the separate seed can leave the workspace deleted or only partially reseeded.

`seedIfNeeded()` returns without a database URL. With a database, it skips seeding only when all three canonical demo organizations meet its current minimum checks (at least 400 estimates, 2,400 touches and 5 sequences each); otherwise it runs `seedDemo()`.

## Attribution rule

The recovered-revenue rule requires an automated touch or AI reply before the win; a win inside the attribution window (default 30 days); and, when required, a customer reply, view or call after the first touch. Wins without evidence must not count as recovered. The decision and reason appear on the estimate and report. Dashboard, analytics and report totals derive from the same records for the selected period.

The implementation records these decisions and overrides transactionally, but the documentation and test reports describe scoped behavior and observed checks only. They are not a production certification or a complete security, compliance or accessibility audit.

## Connecting real providers later

The current outbox is simulated and needs no credentials. Keep real-provider work server-side:

1. Define a channel adapter accepting organization, customer, estimate, rendered message, idempotency key and consent evidence. Implement send, callbacks and status mapping. Never send directly from React.
2. Apply opt-out, closed-estimate, sending-window and frequency checks before every automated adapter call. Persist touches/outbox transactionally and deduplicate retries.
3. Verify provider webhook signatures, resolve organization from a server-owned connector and attach inbound events to the right conversation. Never trust a webhook’s org ID alone.
4. Google Sheets, Zoho CRM, Tally and Jobber are simulated connectors, not authorized external accounts. Connecting and syncing imports two stable fictional, business-type-specific estimates through the real CSV service, records import history, skips duplicates on repeat sync, and rejects disconnected sync. There is no external CRM fetch, OAuth connector, telephony integration or email delivery adapter.
5. Keep production credentials only in Manus-managed server secrets. Add no provider SDK or billing capability without explicit requirements.
6. Have native speakers review Kannada/Hindi before real outreach. Complete consent, retention, security and accessibility review before real customer data.

## Delivery evidence

`DESIGN.md` describes tokens and measured contrast. `docs/PLAN.md`, `DECISIONS.md`, `SKILLS_USED.md`, `TEST_REPORT.md`, `AUDIT_REPORT.md` and `ACCEPTANCE.md` record the scoped outcomes available for this build. Requested product screenshots live in `docs/screenshots/`. None of these documents should be read as production certification or a claim that every requested audit is complete.

### Existing-schema upgrades

Startup applies additive migrations before seeding and serving. `0005_legacy_indexes.sql` is paired with a guarded compatibility runner for old managed tables: it detects equivalent existing indexes, adds missing lookups/uniqueness, merges connector configuration metadata, and narrowly renumbers recognized fictional browser fixtures without deleting their estimates. It refuses unknown real-data estimate-number collisions. Do not replace this migration with a destructive schema push or a demo reset.

### Verification boundary

The final local Lighthouse run measured landing 95 Performance / 98 Accessibility / 96 Best Practices / 100 SEO, and dashboard 100 Accessibility. Expanded-tag audits passed 80 focused app, 50 admin, 70 public, 30 valid-token and 12 recorded-amount quote screens. The older 270-screen app baseline used narrower tags and predates final shared-name fixes; it is not a homogeneous final full-route certification. Full test counts and the publication receipt are recorded in `docs/TEST_REPORT.md` and `docs/RELEASE.md`.

The authenticated workspace endpoint is not yet within the requested 300 ms target: three quiet sequential successful responses were 3,672 / 3,179 / 3,204 ms (median 3,204 ms; approximately 789 KB). Split dashboard aggregates from paginated detail payloads, profile SQL plans, then remeasure p50/p95. See `docs/ACCEPTANCE.md` for the remaining production gates; this version must not be described as fully production-accepted.

## Published access

Published at **https://kaayaka-9hzm3tet.manus.space** from runtime commit `608e605d70e5e1d0c5401d3065b9a6c84de70ad0`. Visibility is **Private** and requires Manus access before the app login. To allow anonymous page visitors, choose **Change visibility → Public** on the publish result card; no rebuild is needed. Private API gateway protection is enabled with no public exceptions; external unauthenticated smoke requests were blocked before app login. The API also implements its own app authentication for authorized visitors and future Public visibility. See `docs/RELEASE.md` for the receipt and exact outstanding work. Do not use real customer data or enable real outreach before the remaining production gates are closed.
