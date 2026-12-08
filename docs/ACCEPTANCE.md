# Kaayaka Revive acceptance record

**Report timestamp:** 2026-12-03 (Asia/Kolkata)  
**Acceptance state:** **Not accepted.** Section 17 requires proof on the deployed app. Publication and the permanent URL are confirmed in `RELEASE.md`; the site is Private, and no full fresh-browser deployed acceptance receipt exists. All 16 acceptance boxes remain unchecked.

## Section 17 checklist

| # | Requirement | Current evidence boundary | Status |
|---:|---|---|:---:|
| 1 | Eight demo accounts, clear wrong-password failure, sixth-attempt lockout | 52/52 API tests cover targeted auth; no deployed proof | [ ] |
| 2 | Type-specific sign-up, templates, sample CSV and populated dashboard | Playwright onboarding test passes locally; no deployed proof | [ ] |
| 3 | Every route, light/dark, 360/1440, no console errors | Public/token/app/admin receipts are partial; admin is now 50/50 clean and full route scope is not homogeneous | [ ] |
| 4 | Mixed CSV, bad-row reporting and duplicate choice | Playwright mixed CSV passes; 10,000-row stress and full duplicate matrix unproven | [ ] |
| 5 | Scheduled steps obey windows, caps and stop rules | Deterministic tests exist; complete timed multi-worker deployed proof absent | [ ] |
| 6 | Every Section 9.3 intent in English/Kannada/Hindi with correct actions | 12 intents × 3 languages and complete entities/actions/weekday behavior remain unproven; Saturday-morning E2E now passes, but non-IST local-date handling and the complete matrix remain open | [ ] |
| 7 | Keyword or unsubscribe-token opt-out stops all later sends | Token route render passes; submitted opt-out and later-send behavior not proven on deployed app | [ ] |
| 8 | Quote accept/change/book updates estimate, inbox and schedule | 12-check quote-adjustment receipt is clean; complete public branches and deployed transaction proof remain open | [ ] |
| 9 | No crew overlap including travel buffer | Targeted behavior exists; complete seed/travel-buffer invariant proof is absent | [ ] |
| 10 | Won attribution reason and revenue agree across dashboard/analytics/report | Local win consistency test passes; full analytics and deployed proof remain open | [ ] |
| 11 | Missed-call text-back and voice follow-up timelines | Simulated paths exist; complete deployed acceptance proof absent | [ ] |
| 12 | Tenant and sales-rep isolation | Targeted 52/52 API coverage passes; exhaustive endpoint/RBAC mutation matrix and deployed proof absent | [ ] |
| 13 | Password reset, invitation and organisation-scoped demo reset | Reset tests exist; non-demo email delivery is absent, invites are simulated/manual-copy, delete+reseed is non-atomic | [ ] |
| 14 | Safe UTF-8 CSV exports with Kannada/Hindi and formula-injection protection | Implementation evidence is not a deployed acceptance receipt | [ ] |
| 15 | All tests, Lighthouse targets, no open Critical/High/Medium audit findings, no serious/critical axe | 52/52 pass and local Lighthouse 95/98/96/100 landing plus 100 dashboard a11y; genuine gates remain open | [ ] |
| 16 | No Supabase, payment or third-party database code/dependency | Scoped repository review supports this item only; it cannot substitute for the other 15 | [ ] |

## Local evidence summary (not acceptance)

- `docs/test-evidence/vitest-supertest.txt`: 12 files, **52/52 tests passed**. Connector sync now passes first sync, repeat duplicate-safe sync and disconnected behavior; the old 44/45 failure must not be reported.
- `docs/test-evidence/playwright-recovery.txt`: **8/8 passed**.
- `docs/audit-evidence/public-audit.json`: **70/70 clean**; expanded WCAG 2a/2aa/21a/21aa/22a/22aa coverage passed.
- `docs/audit-evidence/token-audit.json`: **30/30 clean**.
- `docs/audit-evidence/polish-audit.json`: focused app **80/80 clean**. The older 270-route app baseline is clean in its scope but predates shared-name fixes and omitted WCAG 21a/22a; it is not homogeneous all-420 final coverage.
- `docs/audit-evidence/admin-audit.json`: **50/50 clean**, zero errors/findings/overflow.
- `docs/audit-evidence/quote-adjustment-audit.json`: **12/12 PASS**: Kannada at five widths in both themes plus English/Hindi at 360 px; displayed sum equals persisted actual total after the explicit recorded-amount adjustment.
- `docs/test-evidence/seed-chronology.json`: future historical wins corrected from 27 to 0. `legacy-index-readback.json` records 77 indexes, zero connector duplicate groups, and preserved browser-fixture duplicates.
- The deployed API smoke is blocked by confirmed Private gateway protection (401 even on health/login); it is not application-login or RBAC proof. Exact local production startup/health/HTML/404 smoke passes.
- Lighthouse files are local-only. The final landing is 95 Performance, 98 Accessibility, 96 Best Practices, 100 SEO; dashboard Accessibility is 100; accessible-name mismatch score is 1 in both.

## Acceptance-blocking gates

1. Use the published revision and confirmed URL in `RELEASE.md`, choose Public on the result card if desired, then rerun every item in a fresh browser.
2. Finish manual keyboard/AT, empty/worst-case matrices, and seven additional before/after pairs (only three are retained).
3. Meet or explain the workspace target: current authenticated local samples are 3672/3179/3204 ms, median 3204 ms, about 789 KB, versus <300 ms.
4. Prove non-demo auth mail delivery/invites, atomic or recoverable reset-reseed, complete seed invariants, full endpoint Zod/RBAC/audit/advanced UI branches, and exports.
5. Complete all intents/entities/actions in three languages, including weekday/entity behavior; verify strict nonce CSP, platform-CDN production compatibility, and per-route metadata/canonical/share behavior.
6. Complete the requested Skills-library imports; clone/review alone is insufficient.

## Release decision

**Do not report production acceptance or completion.** The record currently supports a substantial corrected local/demo verification pass only. The confirmed publication does not check an acceptance box: deployed evidence must satisfy the entire corresponding requirement.
