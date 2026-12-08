# Kaayaka Revive release record

Date: 3 December 2026 (Asia/Kolkata).

## Confirmed publication and access boundary

**Published URL:** https://kaayaka-9hzm3tet.manus.space
**Published runtime commit:** `608e605d70e5e1d0c5401d3065b9a6c84de70ad0`
**Receipt:** Manus publish job completed successfully on 3 December 2026 at 18:14 IST; operation `wdo_ac5ec9cadad735030f58e759`.
**Visibility:** Private (`owner`). Page visits require Manus login and site access. The owner can select **Change visibility → Public** on the publish result card without a rebuild. This release did not bypass or probe that page gate.

A read-only API-protection check confirms `protectPrivateApi=true`, `visibility=owner`, and no public-path exceptions. External requests to health, workspace, admin and app login returned gateway 401; this is a **blocked deployed test**, not proof of app credentials or app RBAC. No gateway exceptions were added and no access control was bypassed. The exact record is `test-evidence/deployed-api-smoke.json`. Authorized private-page visitors carry their Manus access session; Public visibility removes this private gateway boundary, while the app must still enforce its own sessions and roles. Any later documentation-only checkpoint records receipts; it does not change the published runtime code.

The application is a persisted, fictional-data demonstration, **not fully production-accepted**. All sixteen deployed proof boxes remain open in `ACCEPTANCE.md` unless separately supported by a real deployed test receipt. All outbound messaging, CRM and telephony are simulated, and estimate acceptance never collects payment.

## Evidence and deliverables

The exact local production bundle passed startup and health (200), meaningful public landing HTML (200) and unknown-route 404 checks; see `test-evidence/production-smoke.json`. `TEST_REPORT.md` records the final unit/API, browser, static-check, Lighthouse and responsive evidence. `AUDIT_REPORT.md` distinguishes closed defects from open requirement gates. `ACCEPTANCE.md` preserves the full deployed acceptance checklist. The requested dashboard, board, reply/visit timeline, Kannada quote and analytics screenshots are in `screenshots/`. The README covers setup, environment, scripts, adapters, architecture and attribution; `DESIGN.md` records the implemented visual system and contrast limits.

## Outstanding work and exact next steps

| Remaining work | Why it is not complete | Exact next step |
|---|---|---|
| Deployed acceptance | Publication succeeded, but Private blocks anonymous page access and the full deployed checklist is not proven. | Set Public on the result card if desired, then exercise all sixteen Section 17 clauses from a fresh browser. |
| Dashboard API under 300 ms | Quiet authenticated workspace samples were 3,672 / 3,179 / 3,204 ms, median 3,204 ms, approximately 789 KB. | Split aggregate dashboard responses from paginated workspace details, profile query plans, and measure quiet p50/p95. |
| Full audit breadth | Only seeded/valid-token automated matrices are retained; the 270-screen app baseline used older tags. Manual AT, full keyboard, empty and worst-case matrices and ten before/after pairs are incomplete. | Run the entire final-source expanded-tag matrix, then login/estimates/inbox/import/quote screen-reader and keyboard tasks; test 10,000 rows, 40/zero items and long multilingual strings, retaining ten distinct pairs. |
| Auth delivery | Non-demo reset has no delivery adapter; invitations are manually copied. Safe anonymous bearer disclosure is intentionally unavailable. | Add a server-side simulated auth outbox/approved delivery adapter and verify single-use reset/invite end to end without disclosing real-account links. |
| Atomic demo reset and full seed invariants | Scoped deletion commits before separate reseeding. The 27-row chronology correction is not a full historical invariant proof. | Rebuild atomically or provide a tested recovery transaction, then prove isolation, idempotence, sending/opt-out, travel/overlap and attribution invariants. |
| Complete business and security matrix | Targeted tests do not prove every endpoint body/query/param, permission, mutation audit, all twelve intents in three languages, entities/actions or advanced UI branches. | Trace each API and role with positive/negative tests; complete multilingual actions, approvals, non-IST requested-date handling, advanced schedule/bulk/analytics branches and provider failure paths; reserve isolated fictional crew/calendar fixtures for repeatable browser CI. |
| Strict CSP and deployment compatibility | Inline script/style allowance remains; nonce policy and platform-injected CDN compatibility are not certified. | Introduce nonces with the documented platform response contract, inspect actual deployed headers and verify hydration/analytics without console failures. |
| Metadata and language review | Root public HTML is prerendered; canonical/per-route initial metadata and sharing are not verified on the permanent origin. Kannada/Hindi require native review. | Configure the actual origin, implement/verify route metadata and correct response statuses, inspect crawler/social responses, and obtain native copy review. |
| Requested Skills-library imports | The requested repository was cloned and the skill files read; no library-import receipt exists. | Import the reviewed skill folders through Manus Skills and retain the import receipts. |
| Remaining dependency/architecture conformance | Starter modules and broad dependencies remain; source organization is simplified. | Remove demonstrably unused dependencies/modules with affected regressions and complete the requested service/route separation without changing behavior. |

No open gate is waived by the local passing counts or by publication.
