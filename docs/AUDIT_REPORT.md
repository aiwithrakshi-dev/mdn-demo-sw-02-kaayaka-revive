# Kaayaka Revive audit report

**Report timestamp:** 2026-12-03 (Asia/Kolkata)  
**Status:** Local audit evidence is substantially improved, but the Section 13 loop is **not complete** and this is not a clean production audit.

## Audit basis and limits

Product Spec Section 13 requires every route at 360/768/1280/1920 in light and dark with seeded, empty and `break-ui` worst cases; heuristic, accessibility, responsiveness, microcopy, IA, dark-pattern, interface-guideline and design-slop review; keyboard and screen-reader checks; axe; and ten distinct before/after pairs. Sections 14, 17 and 18 additionally require production-readiness tests, deployed verification and a plain list of anything incomplete. The saved evidence is local and partial against that bar.

## Evidence inventory

| Artifact | Current receipt | Boundary |
|---|---|---|
| `public-audit.json` | **70/70 clean**, zero errors/violations/overflow | Both themes, five widths; expanded WCAG 2a/2aa/21a/21aa/22a/22aa coverage passed. |
| `token-audit.json` | **30/30 clean**, zero errors/violations/overflow | Reset/invitation/unsubscribe renders; unsubscribe confirmation was not submitted. |
| `polish-audit.json` | **80/80 clean**, zero findings/errors/overflow | Focused app polish set only. |
| `route-audit.json` | **270/270 clean in recorded scope** | Older full app baseline; predates latest shared names and omitted WCAG 21a/22a. Not homogeneous all-source final coverage. |
| `admin-audit.json` | **50/50 clean** | Confirmed zero errors, findings and overflow across the full admin matrix. |
| `quote-adjustment-audit.json` | **12/12 PASS** | Kannada at five widths in both themes plus English/Hindi at 360 px; displayed sum equals persisted actual total after the explicit recorded-amount adjustment. This is not a complete deployed quote-branch acceptance. |
| `lighthouse/landing.json` | 95/98/96/100 | Local production landing: performance/accessibility/best-practices/SEO. |
| `lighthouse/dashboard.json` | 100 accessibility | Local production dashboard only. Both Lighthouse files now report `label-content-name-mismatch` score 1. |

Do not add the 70, 30, 80, 270 and 50 admin counts and call the result homogeneous “all 420” full-source coverage. They have different manifests, dates and rule sets.

## Confirmed fixes

The following obsolete findings are closed in the latest evidence and must not remain in the open register: connector sync/migration failure; font CSP handling; shared accessible names and the Lighthouse accessible-name mismatch; blank Analytics chart animation; long board identifiers; admin metric mobile overflow; and the Saturday reply-to-visit slot-ranking bug. The current admin JSON is confirmed clean for all 50 results.

## Findings register

| ID | Severity | Finding/status | Required next step |
|---|---|---|---|
| AUD-01 | **High — release blocker** | Published privately at the confirmed permanent URL, but no full fresh-browser deployed acceptance or canonical metadata verification. | Use the confirmed release, choose Public on its result card if desired, and rerun the complete Section 17 checklist with dated receipts. |
| AUD-02 | **High** | Strict nonce CSP and production platform-CDN compatibility are not verified; do not confuse the fixed font CSP with this broader gate. | Verify a nonce-based policy without unsafe-inline fallback on the intended origin. |
| AUD-03 | **High** | Complete endpoint Zod, RBAC, audit-log and state-changing mutation matrix is not evidenced. | Run all roles, tenant/rep isolation and negative mutation cases, then retain the receipt. |
| AUD-05 | **Medium** | Manual keyboard-only, screen-reader and board keyboard-alternative checks are incomplete. | Review login, estimates, inbox, import wizard and `/q/:token`; record AT/browser versions and retest. |
| AUD-06 | **Closed for client rendering; full acceptance remains separate** | Seeded/empty/worst browser fixtures cover all data-sensitive routes at 360/768/1280/1920 in both themes, including 10,000 rows, zero/40 items and multilingual long text. | See `ui-audit/REPORT.md` and latest per-cell receipts. Genuine new-workspace end-to-end and real 10,000-row API performance are not certified. |
| AUD-07 | **Closed** | Ten distinct identity-validated before/after pairs now exist. Two mislabeled original baselines were reconstructed from the exact pre-UI checkpoint, with provenance recorded. | See `ui-audit/before/corrections.json`, `ui-audit/after/captures.json` and report comparisons. |
| AUD-08 | **Medium** | Workspace API latency is 3672/3179/3204 ms locally (median 3204), versus the <300 ms target. | Profile/optimize and measure p50/p95 on the deployed origin. |
| AUD-09 | **Medium** | Complete multilingual intent/entity/action coverage is not proven; the explicit Saturday-morning E2E now passes, but non-IST local-date handling and the full matrix remain open. | Finish all 12 intents × 3 languages, weekday/entity cases, approval branches and advanced UI actions, then retain the E2E receipt. |
| AUD-10 | **Medium** | Non-demo auth mail delivery/invites, atomic demo reset-reseed and full seed sending/opt-out/travel/attribution invariants are not proven. | Exercise real delivery boundary, make reset rebuild atomic or recoverable, and run the invariant suite. |
| AUD-11 | **Medium** | Per-route initial metadata, canonical/share metadata and permanent-origin SEO behavior are unverified. | Inspect every public route on the confirmed permanent origin, including robots and sitemap. |
| AUD-12 | **Low/Medium** | Actual requested Skills-library imports are not evidenced; repository clone/review is not an import receipt. | Retain import receipts or explicitly record the requirement incomplete. |

## Scope non-claims

Zero findings in a saved local JSON does not certify WCAG 2.2 AA, manual keyboard/AT behavior, deployed performance, complete route coverage, or absence of all High/Medium issues. The clean focused app and public/token receipts show meaningful local improvement, not Section 13 completion. Publication of runtime commit `608e605d70e5e1d0c5401d3065b9a6c84de70ad0` is confirmed; see `RELEASE.md`. It is Private, and no full deployed UI acceptance is claimed.

## Late regression receipt

The replacement full suite passes 52/52 across twelve files, and all eight browser recovery flows pass with explicit Saturday/morning assertions. The finder now applies a single 45-minute inter-visit gap, matching the locked SQL conflict check. Later-day or out-of-window alternatives are not silently booked. These India/default-timezone checks do not certify non-IST date handling or the complete multilingual action matrix.

The attempted deployed API smoke is blocked by the confirmed Private API gateway (`protectPrivateApi=true`, no public paths), including health/login 401 responses. No gateway bypass was attempted. Local exact-production startup/health/public-body/404 smoke passes; this does not replace deployed fresh-browser acceptance.

## UI consistency follow-up — 3 December 2026

`ui-audit/REPORT.md` consolidates the current UI pass: **872 unique clean cells** (344 seeded, 264 empty, 264 worst), four sizes, both themes, zero serious/critical axe findings and zero recorded page overflow/browser errors. The 12 focused keyboard/motion/loading/recovery checks and 98 tests pass; ten identity-validated comparison pairs are retained. The first seeded ten overflow cells are superseded by targeted clean receipts, not concealed or counted twice. Eight source reports retain 92 candidate observations including duplicate findings; the UI register groups their concrete fixes. The false nested-motion ownership observation is rejected with source and DOM evidence.

This closes the checked UI rendering, spacing, motion, loading, button alignment and screenshot-pair findings in that register. It does not close AUD-01/02/03/05/08/09/10/11/12 or certify a production release. The UI checkpoint is not implicitly republished, and the previously published Private runtime remains the older release until explicitly published.

## Campaigns correction — 3 December 2026

The user's `/app/campaigns` report reproduced defects not asserted by the earlier broad geometry checks: zero audience/results panel insets, 18×39px radios inheriting text-input sizing, compounded form gaps and clipped nested preview content. `ui-audit/campaigns/REPORT.md` records CMP-01–08 and their repairs. The final focused matrix passes 48 unique seeded/empty/worst cells at eight widths in both themes, with internal inset/radio/clipping/sibling-overlap checks and zero serious/critical axe findings. Six focused interactions and 49 affected client tests pass. This supersedes the Campaigns component-spacing conclusion, not the historical counts or unrelated production gates. The preview is explicitly a reachable-customer sample, not final eligibility. No campaign was launched, no database was reset and no new publication is implied.
