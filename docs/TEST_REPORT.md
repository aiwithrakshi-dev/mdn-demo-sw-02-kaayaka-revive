# Kaayaka Revive test report

**Report timestamp:** 2026-12-03 (Asia/Kolkata)  
**Status:** Local/demo verification is strong, but this is **not production acceptance**. Runtime commit `608e605d70e5e1d0c5401d3065b9a6c84de70ad0` is published privately at https://kaayaka-9hzm3tet.manus.space.

## Evidence boundary

Evidence below is from the repository's saved receipts and local production runs. It is not evidence for a deployed origin. Product Spec Sections 13–18 require a complete audit loop, production-readiness checks, and verification on the deployed app; those gates remain open.

## Recorded results

| Area | Result | Evidence and boundary |
|---|---:|---|
| TypeScript | **Pass** | Latest release check. |
| ESLint | **Pass** | Latest release lint run. |
| Prettier | **Pass** | Latest format check. |
| Production build | **Pass** | Latest build; non-fatal tool warnings do not change the pass. |
| Full Vitest/Supertest | **52/52 pass** | `docs/test-evidence/vitest-supertest.txt`; 12 test files, including connector sync, auth, tenancy/RBAC, reset, migration, chronology and API flows. The old 44/45 connector failure is obsolete. |
| Playwright recovery | **8/8 pass** | `docs/test-evidence/playwright-recovery.txt`; sign-in, estimate creation, Saturday reply flow, Kannada quote, win consistency, mixed CSV, public acceptance without payment, and onboarding sample import. |
| Public route audit | **70/70 clean** | `docs/audit-evidence/public-audit.json`; light/dark at 360/768/1280/1440/1920. Expanded WCAG 2a/2aa/21a/21aa/22a/22aa axe coverage passed. |
| Token route audit | **30/30 clean** | `docs/audit-evidence/token-audit.json`; reset, invitation and unsubscribe route renders across both themes and five widths. Submitted unsubscribe behavior remains separately unproven. |
| Focused app polish audit | **80/80 clean** | `docs/audit-evidence/polish-audit.json`; zero findings, overflow or errors for its focused app routes. |
| Full app route baseline | **270/270 clean in its recorded scope** | `docs/audit-evidence/route-audit.json`; this predates the latest shared accessible-name fixes and omitted WCAG 2.1a/2.2a coverage. Do not call it homogeneous all-source final coverage or combine it with other counts as “all 420.” |
| Admin audit | **50/50 clean** | `docs/audit-evidence/admin-audit.json`; zero errors, findings or overflow across the confirmed 50-case run. |
| Quote adjustment audit | **12/12 PASS** | `docs/audit-evidence/quote-adjustment-audit.json`; Kannada at five widths in both themes plus English/Hindi at 360 px. Original item prices remain intact; displayed sum equals persisted actual total through the explicit recorded-amount adjustment. This does not prove every public-quote branch or deployed acceptance. |
| Lighthouse landing | **95 performance / 98 accessibility / 96 best practices / 100 SEO** | `docs/lighthouse/landing.json`, local production only. `label-content-name-mismatch` is now score 1. |
| Lighthouse dashboard | **100 accessibility** | `docs/lighthouse/dashboard.json`, local production only. `label-content-name-mismatch` is now score 1. |
| Seed chronology | **27 future historical wins repaired to 0** | `docs/test-evidence/seed-chronology.json`; deterministic chronology test passes. It explicitly does not certify every seed sending/opt-out/travel/attribution invariant. |
| Migration/connectors | **77 indexes read back; 0 connector duplicate groups** | `docs/test-evidence/legacy-index-readback.json`; both browser-fixture duplicate estimates were preserved intentionally. |
| Exact local production smoke | **Pass** | `docs/test-evidence/production-smoke.json`: startup/health 200, public landing body 200, unknown route 404. Not deployed proof. |
| Deployed API smoke | **Blocked by private gateway** | `docs/test-evidence/deployed-api-smoke.json`: external requests including health/app login received 401; readback confirms private API protection and no exceptions. No application credential/RBAC conclusion. |
| Workspace latency | **Fail against target** | `docs/test-evidence/workspace-latency.json`; authenticated local samples 3672/3179/3204 ms, median 3204 ms, about 789 KB each, versus the Section 14 target under 300 ms. |

## Confirmed fixes not to report as open findings

Font CSP handling, shared accessible names, the blank-chart animation issue, long board identifiers, admin metric mobile overflow, and the Saturday reply-to-visit slot-ranking bug have been fixed in the latest evidence/parent confirmation. The former connector-sync failure and obsolete migration failure are also closed. These fixes do not establish strict nonce CSP or deployed compatibility with the platform CDN.

The final replacement receipt confirms **52/52** across twelve files. All eight browser recovery flows pass with an explicit Saturday weekday and morning-hour assertion. The pure regression also rejects later-day and afternoon alternatives and detects the former double-counted travel buffer.

## Remaining test and release gates

- Publication is confirmed, but no full fresh-browser deployed acceptance run is available. Private page access was not bypassed; all 16 Section 17 acceptance boxes remain unchecked.
- Manual keyboard-only and assistive-technology review is incomplete, including the board keyboard alternative.
- Empty and worst-case coverage is incomplete: 10,000-row tables, 40 line items, zero items, large totals, long names, Kannada/Hindi and all required route/theme/width combinations.
- Only three before examples are retained, not the ten distinct before/after pairs required by Section 13.
- Workspace performance is far above target; a deployed p50/p95 measurement is absent.
- Non-demo password-reset email delivery is absent; invite delivery remains simulated/manual-copy. Demo reset delete plus reseed is not atomic, and full reset invariants are unverified.
- Full endpoint Zod/RBAC/audit mutation coverage, advanced UI/approval/analytics/schedule branches, and exports remain unproven as a complete matrix.
- All 12 reply intents × 3 languages with complete entities/actions are not proven. The stronger Saturday-morning E2E receipt passes; the complete weekday/entity matrix and non-IST local-date handling remain open. Browser flows persist fictional fixtures in the shared demo calendar; repeated booking runs can exhaust a requested window. Reserve a fresh isolated fictional crew/calendar per CI run before treating that suite as repeatable unattended acceptance.
- Strict CSP nonce policy versus unsafe-inline and production platform-CDN compatibility are unverified.
- Complete seed sending, history, opt-out, travel-buffer and attribution invariants are unproven.
- Actual Skills-library imports were not evidenced; clone/review is not an import receipt. Per-route initial metadata, canonical and share metadata are not verified on a permanent origin.

## Conclusion

The evidence supports a substantial local/demo verification pass and the corrected 52/52 test result. It does **not** support a production-ready, fully audited, or accepted claim. The publication receipt is in `RELEASE.md`; it does not waive any open acceptance gate.

## UI consistency follow-up — 3 December 2026

The latest suite passes **98/98 tests across 14 files**: 42 skeleton rendering/path cases, four exact-period chart boundary cases, and the original 52 backend/domain cases. TypeScript, ESLint, Prettier and the production build pass. A main-chunk size warning remains; earlier Lighthouse receipts do not certify this UI version.

The focused UI suite passes **12/12** normal/reduced-motion, keyboard, navigation, pending/recovery and contained-scroll checks. Synthetic consent failures never write saved customer data. The route/layout/axe receipts and ten actual before/after pairs are in `ui-audit/REPORT.md`; later targeted cells replace old failed cells instead of being added as extra coverage. Historical empty/worst and three-before-example limitations above are superseded for client rendering by these receipts. Manual AT, genuine new-workspace end-to-end, API performance and deployed acceptance remain open.

## Campaigns correction — 3 December 2026

`ui-audit/campaigns/after/results.json` passes 48 unique Campaigns cells (three datasets, eight widths, both themes) with zero recorded internal layout faults/browser errors/serious-critical axe violations. All six interaction cases pass, including keyboard clearance above mobile navigation, actual empty-state recovery, launch duplicate suppression/inline error retention, the new Campaigns skeleton and fetch retry. The affected client Vitest pass is 49/49 across two files (45 loader cases and four period cases); TypeScript, ESLint, `format:check` and the production build pass. No backend-mutating suite was rerun and no actual campaign was launched. The previous 98-test full-suite receipt is historical, not a freshly rerun result for this correction. Performance, manual AT and deployed acceptance remain open.
