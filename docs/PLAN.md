# Kaayaka Revive implementation plan

## Approach and repository

The integrated application uses React 19, Vite, TypeScript, Tailwind and Radix on the client; Express REST under `/api/v1`; and Manus-managed MySQL/TiDB with Drizzle migrations. `client/src/` owns screens and UI, `server/` owns the API and persisted services, `shared/` owns product terminology and validation/engine contracts, and `drizzle/` owns migration history. Root workspace scripts build one production Express origin. There is no payment flow or required external messaging account.

The design is a practical operations desk: warm off-white surfaces, restrained indigo actions, green recovered money, orange attention states, a compact sidebar, tabular Indian currency, Manrope with local Kannada/Devanagari fonts, and limited reduced-motion-aware transitions. Supplied product direction overrides conflicting generic taste-kit recommendations.

A checked task below means the stated implementation/evidence exists, not that every requirement in its phase is certified. `ACCEPTANCE.md` and `TEST_REPORT.md` distinguish verified scope from outstanding work. The original full outcome clauses remain in `TODO.md`.

## Phase 1 — Skills and plan

- [x] Clone and review the requested design-skill repository; record use in `SKILLS_USED.md`.
- [x] Preserve the full specification and document implementation decisions.
- [ ] Import each skill into the user's Manus Skills library; repository review is not a library-import receipt.

## Phase 2 — Foundations

- [x] Implement design tokens, light/dark themes, locally bundled fonts, primitives, dialogs and responsive navigation.
- [x] Add accessible control names, loading status and safe error-boundary recovery.
- [ ] Complete the manual keyboard/screen-reader certification across every required task.

## Phase 3 — Managed data

- [x] Add real managed-SQL migrations, deterministic fictional demo data and migration-on-startup.
- [x] Verify large demo volumes and hash-only public-token storage; see `SEED_REPORT.md`.
- [x] Scope demo reset deletion to an allowed seeded demo organization.
- [ ] Make deletion plus the entire reseed one atomic operation and prove all historical sending/visit/attribution seed invariants.

## Phase 4 — Authentication, roles and tenancy

- [x] Verify all eight advertised demo credentials and targeted tenant/rep isolation.
- [x] Implement random hashed sessions, CSRF headers, password validation, row-locked lockout, hashed invitations and transactional single-use reset/session invalidation.
- [x] Restrict public reset-link disclosure to the eight published demo identities; block manager-to-owner invitation escalation.
- [ ] Deliver auth email through a safe adapter/outbox for non-demo accounts and complete the full endpoint permission matrix.

## Phase 5 — Estimates, customers and schedule

- [x] Implement board/table/detail routes, persisted estimate creation, customer views and booking.
- [x] Verify a real simulated reply books a visit and adds timeline/inbox effects; booking rechecks conflicts transactionally.
- [ ] Verify all advanced edit/bulk/schedule-drag/crew-management requirements and worst-case item counts.

## Phase 6 — Imports and simulated connectors

- [x] Commit mapped CSV rows, preserve mixed-row errors, offer error CSV and optionally enroll estimates.
- [x] Verify the actual wizard imports one valid row and reports two invalid rows.
- [x] Make simulated connector sync create real fictional import rows; repeat sync skips duplicates and disconnected sync is rejected.
- [ ] Exercise every duplicate mode and the 10,000-row stress case in the browser.

## Phase 7 — Sequences and channels

- [x] Persist enrollment/runner/outbox state with stop rules, quiet hours, caps, processing leases and retry validation.
- [x] Test deterministic sending rules and persisted idempotency paths.
- [ ] Complete timed, multi-worker end-to-end proof of every step/condition and every provider failure state.

## Phase 8 — Replies, inbox, public quotes and calls

- [x] Connect multilingual rule-based classification, tasks, reply simulation and visit actions.
- [x] Verify anonymous Kannada quote viewing and public acceptance without payment.
- [x] Persist missed-call text-back and scripted voice activity through simulated services.
- [ ] Verify all 12 intents × 3 languages with their complete action chains, per-intent approval and every public change/question/unsubscribe branch.

## Phase 9 — Attribution, analytics and campaigns

- [x] Persist attribution decisions and audited overrides; repeated wins are idempotent.
- [x] Verify the won amount and recovered total agree with underlying attributed records.
- [x] Persist campaign enrollment/associations and derive results from real post-launch activity.
- [ ] Prove every requested analytics dimension/period comparison and distinguish activity between overlapping campaigns on one estimate.

## Phase 10 — Admin and public screens

- [x] Implement the landing page, auth/legal screens, route manifest and public-only landing HTML snapshot.
- [x] Finish route-specific admin organization/user/system views and pass the 50-screen responsive/axe matrix.
- [ ] Verify canonical/share metadata on the confirmed published origin, not a guessed Preview address.

## Phase 11 — Tests and hardening

- [x] Run TypeScript, ESLint, production build and database-backed unit/API regression suites; results in `TEST_REPORT.md`.
- [x] Pass the eight browser recovery flows.
- [x] Measure production Lighthouse: landing Performance 95 and dashboard Accessibility 100.
- [x] Correct bundled migration/seed CLI guards so production does not exit during startup.
- [x] Validate runtime flags, port, database presence, origin shape and timezone without requiring an unused signing secret.
- [ ] Meet the cold dashboard API <300 ms target and complete dependency/strict-CSP hardening.

## Phase 12 — Audit loop

- [x] Run the initial four-width/two-theme seeded route matrices and fix confirmed shared contrast, select-name, scrolling and font-CSP defects.
- [x] Record clean expanded-tag focused app (80), admin (50), public (70), token (30) and quote-adjustment (12) matrices at five widths including 1440px.
- [ ] Repeat the entire 270-screen app baseline on the same final source and expanded Level A tags; do not combine heterogeneous evidence into one final full-route claim.
- [ ] Complete all empty/worst-case datasets, manual assistive-technology review and ten distinct before/after fixes.
- [ ] Close every remaining Critical/High/Medium requirement finding; do not equate axe automation with complete WCAG certification.

## Phase 13 — Delivery

- [x] Finalize evidence-based acceptance, test/audit reports and the five requested screenshots; retain open production gates.
- [x] Save canonical checkpoint `608e605d70e5e1d0c5401d3065b9a6c84de70ad0` and publish it successfully with Private visibility.
- [x] Record the confirmed Private page-access boundary and exact remaining production steps in `RELEASE.md`; anonymous fresh-browser acceptance remains open.

## Follow-up — UI consistency, skeletons and GSAP (3 December 2026)

Reuse the current product architecture and warm-neutral/indigo design. Audit all active page implementation modules and shared shell/primitives in parallel, enumerate every route/view branch, and consolidate concrete findings. Normalize outer page gutters, panel padding, related/unrelated gaps, control heights, icon frames and typography on the existing 4px scale. Keep content left-aligned to a consistent grid, center icon/label groups inside controls, and retain right-aligned numeric data and intentional centered empty states.

Implement shared content-shaped skeleton variants for route, dashboard, tables, detail, inbox, schedule, settings and public/auth waits rather than page-specific spinners. Use accessible status announcements and no artificial loading delays. Add GSAP with lifecycle cleanup and matchMedia-based reduced-motion handling for short bounded entrances. Reuse existing primitives; 21st-style refinement means crisp borders, subtly layered surfaces and coordinated transitions, not an unverified registry import or replacement of working flows.

Implementation lives in client/src/components, client/src/index.css and page styles, with targeted page wiring for confirmed findings. Audit scripts/report artifacts live in tests and docs/ui-audit. Validate rendered routes with fictional demo data at 360/768/1280/1920 in both themes, exercise genuine loading/error states through network interception, and rerun affected type/lint/build/unit checks. Record evidence and remaining gates honestly. This scope does not authorize publication or certify unrelated backend/security gates.

- [x] Complete the UI follow-up with consistent spacing/left content grids, centered control contents, sixteen skeleton variants and scoped GSAP/reduced-motion entrances. Final receipts: 872 unique clean browser cells, 12 passing focused interactions, 98 passing tests and ten identity-validated before/after pairs in `ui-audit/REPORT.md`. Implementation checkpoint: `00018fbb854065d02962d606e9e33a33ab597249`; completion receipt: `904b96141f9a50311618c3ab8b75b9c499839865`. This is not publication or full production sign-off; outstanding backend/security, performance, manual assistive-technology and deployed acceptance outcomes remain open.

## Follow-up — Campaigns layout correction

Reproduce the reported `/app/campaigns` defects against the current checkpoint before editing. Keep the existing design system, align panel bodies with their headings, remove conflicting input sizing from radio controls, make audience rows and result metrics adapt to their actual container width, and retain safe campaign action states. Verify the repaired page with a focused, read-only browser fixture harness and geometry assertions that inspect internal content, not merely root overflow. Store before/after receipts under `docs/ui-audit/campaigns/`; no database reset, real outreach or publication is part of this correction.

- [x] Implement the scoped Campaigns correction and validate 48 unique layout/axe cells, all six focused interactions and 49 affected client tests. Before/after evidence and precise production boundaries are in `ui-audit/campaigns/REPORT.md`. Canonical UI checkpoint `fd7da08faaf4a38204d99d963264cd7e5f91de0a` is recorded without publication; unrelated production gates remain open.
