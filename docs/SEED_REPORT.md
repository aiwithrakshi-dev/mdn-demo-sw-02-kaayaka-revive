# Demo seed enrichment report

Generated 3 Dec 2026 after the final idempotent run of `pnpm db:seed` against the managed TiDB database. No destructive reset or truncate was executed for this report.

## What changed

- `server/seed.ts` adds deterministic, `INSERT IGNORE`-based enrichment in the per-organisation `org_*_demo_bulk_*` namespace.
- Each demo organisation receives 2,400 historical touches, 400 enrollments, 100 tasks, 100 audit-log rows, 16 job-run rows, three import fixtures, and 12 import errors. Touches have matching simulated outbox rows and deterministic sent times within the relative 180-day window.
- The five canonical sequence purposes are present for every demo organisation: `estimate_follow_up`, `high_value`, `missed_call`, `reactivation`, and `post_visit`. Existing follow-up/reactivation rows are never overwritten; missing defaults are inserted only.
- New seed contacts use `.demo` email addresses and the synthetic `+91900001XXXX` range. Existing rows are not rewritten during enrichment.
- `resetDemoOrg(orgId: string): Promise<void>` is exported for the API owner. It verifies that the requested organization is one of the fictional demo organizations and has `is_demo=1`. It then deletes all rows scoped to that organization from the reset tables in one deletion transaction, restores the organization metadata, commits, and calls `seedDemo(orgId)` in a separate step. This is a full scoped reset, not a namespace-only cleanup, and it is not an atomic delete-and-rebuild.
- `server/engineMigration.ts` creates or compatibly extends the engine tables, adds `kr_audit_logs`, quotes the TiDB-reserved `delayed` and `row_number` identifiers, and preserves `UPDATE kr_estimates SET public_token='' WHERE public_token<>''`.
- `server/recoveryService.ts` now quotes the runtime `delayed` identifier in its job-run update (`SET \`delayed\`=?`). The earlier caveat that this runtime reference still needed quoting is obsolete.
- `server/importService.ts` uses a quoted `` `row_number` `` in its import-error insert. The shared seed bulk-insert helper quotes all identifiers safely.
- `drizzle/schema.ts`, `drizzle/0002_engine.sql`, and the Drizzle journal reflect the additive engine/audit/import-error tables.

## Managed database evidence

Read-only verification immediately after the final seed run reported:

| Organisation | Customers | Estimates | Sequences | Enrollments | Touches | Conversations | Calls | Visits | Tasks | Audit logs | Job runs | Import errors | Raw public tokens |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| CoolBreeze | 452 | 502 | 5 | 400 | 2,400 | 261 | 160 | 12 | 100 | 100 | 16 | 12 | 0 |
| Suryakiran | 450 | 500 | 5 | 400 | 2,400 | 260 | 160 | 12 | 100 | 100 | 16 | 12 | 0 |
| Mane | 450 | 500 | 5 | 400 | 2,400 | 260 | 160 | 12 | 100 | 100 | 16 | 12 | 0 |

Additional checks: `bulkTouches=2,400` per organisation; `touchesWithoutOutbox=0` per organisation; all customer emails matched `%.demo`; all customer phones matched `^+91900001[0-9]{4}$`; and all raw `kr_estimates.public_token` values were empty. The CoolBreeze counts above include pre-existing rows and were not normalized or deleted.

## Verification commands

- `pnpm exec tsc --noEmit --pretty false` — passed.
- `pnpm db:seed` — passed repeatedly; reruns completed without duplicate-key failures and without destructive operations.
- Read-only SQL count/invariant query — passed as recorded above.

## Explicit gaps / caveats

- The existing application baseline still uses simplified legacy table shapes and fixture volumes for conversations, calls, and visits; this task enriched touches, tasks, audit history, and jobs without rewriting parent-owned service/API behavior.
- The reset route requires owner authorization and the literal `RESET` confirmation. Its full organization-scoped deletion is transactional, but the subsequent `seedDemo(orgId)` call is outside that transaction. A failure between the two steps, or during reseeding, can leave the workspace empty or only partially rebuilt; deletion and rebuilding are not atomic.
- Because reset deletes every listed row for the selected demo organization, it removes imported records and user-created records in that workspace as well as seeded rows. It does not affect other organizations.
- `seedIfNeeded()` returns without `DATABASE_URL`; otherwise it skips only when all three canonical demo organizations meet its current minimum checks of at least 400 estimates, 2,400 touches and 5 sequences each. Otherwise it runs `seedDemo()`.
- This report records the seed counts, invariants and commands above. It is not a production certification or a claim that a complete security, compliance or accessibility audit has been performed.

## Later scoped corrections — 3 Dec 2026

The earlier counts above are a snapshot, not today's final totals: browser/API fixtures and imports have since added records. A scoped chronology readback found 27 future `won_at` values among deterministic `_e_<integer>` rows in the three exact fictional demo organizations. `historicalEstimateCreatedAt()` now reserves seven days for the six-day seed win lifecycle; matching win events use the same date. A narrowly scoped repair updated those 27 rows and their attribution dates without deleting or resetting estimates, imports or browser fixtures. `docs/test-evidence/seed-chronology.json` records zero remaining future deterministic seeded wins. The helper regression covers 500 lifecycles at midnight, year and leap-boundary clocks; it does not certify all seed sending, opt-out, travel or attribution invariants.

The legacy managed-schema upgrade also reconciles declared indexes on existing tables, where `CREATE TABLE IF NOT EXISTS` alone had not added them. Migration `0005_legacy_indexes.sql` and the guarded compatibility runner add equivalent missing unique/lookups, merge duplicate connector configuration metadata, and preserve both exact fictional browser fixtures with colliding estimate numbers by renumbering only those recognized fixtures. Unknown real estimate collisions are refused rather than silently rewritten. Readback records 77 indexes and zero connector duplicate groups in `docs/test-evidence/legacy-index-readback.json`. Repeated `pnpm db:migrate` passed.
