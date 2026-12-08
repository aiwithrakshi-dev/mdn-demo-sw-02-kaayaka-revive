# Decisions

- Use the provisioned MySQL database; no external database or real messaging provider.
- Preserve the requested Manrope typography and warm-neutral/indigo palette over random third-party taste-kit palettes.
- HTTPS embedded Preview uses SameSite=None; Secure session cookies for working iframe authentication.
- Kannada and Hindi templates need native-speaker review before enabling real customer messaging.
- Demo activity and amounts are seeded, fictional records, never marketing claims.
- Temperature uses view +30, reply +40, question +20, visit +50, stale −20, expired −40 and high value +10; hot >=60, warm >=25.
- Repository cloning is available; Skills-library UI import is not automatically claimed. Requested skill files are reviewed from the clone.
- Public metadata omits canonical and og:url until a confirmed permanent public origin exists; never infer an origin from a request Host or Preview URL. Private quote/token/application routes are excluded from indexing.
- Route screenshots and browser tests use only fictional demo data in the shared managed database; no destructive test runs against non-demo workspaces.
- Public operational microcopy uses a 12px minimum; light attention text is darkened to #B84518 and dark primary-filled initials use dark ink to meet measured text contrast.

- Public estimate links are random bearer tokens stored only as SHA-256 hashes in `kr_public_links`; authenticated users mint links on demand, and workspace JSON never contains reusable public tokens.
- CSV outcomes persist per-row errors; the wizard reports committed counts and offers a UTF-8 error CSV instead of a generic started message.
- Onboarding sample import uses the same mapped CSV service and enrollment records as business CSV imports.

- Reset links are disclosed only for the exact eight published demo identities, never arbitrary sign-ups or `.demo` suffixes; non-demo recovery waits for a real auth-email adapter rather than exposing bearer tokens anonymously.
- Password failure counters and session creation run under a user-row lock; reset consumption, password update and session invalidation share one transaction.
- Sales managers may invite team roles but cannot grant owner privilege; public limits are keyed by a hash of the bearer token rather than an entire shared IP.
- Campaign results use organization-scoped activity since campaign launch; overlapping campaigns on the same estimate cannot yet be independently credited.
- Production landing HTML includes a public-only prerender snapshot, regenerated explicitly in development, never by a browser during the hosted build.
- A signing secret is not required for random database-backed sessions; SESSION_SECRET/JWT_SECRET are not used to invent or sign public links.
- Revenue bars render without an entrance animation so initial chart views and evidence cannot show only axes; the existing chart/table alternative remains available.
- Historical seeded estimates reserve seven days before the reference clock for their six-day lifecycle; only 27 future-dated deterministic seed wins were corrected in place, without resetting the demo or removing imported/browser fixtures.
- Fix visible-label/accessibility-name mismatches by preserving the literal search label and separating wordmark words in DOM text; include WCAG 2.1/2.2 Level A tags in reusable audit scripts as well as AA tags.
- Legacy databases receive equivalent-definition-checked unique/lookup indexes, because CREATE TABLE IF NOT EXISTS cannot upgrade existing tables. Only surplus connector configuration rows are deduplicated; the two exact fictional browser-test estimates are preserved and renumbered when necessary. Unknown real estimate collisions fail migration for explicit repair.
- Newly created estimate numbers use a cryptographically random suffix rather than a timestamp-derived range; managed SQL enforces organization/number uniqueness.

- 2026-12-03: Preserve original quoted unit prices when staff records a different final won amount; the public quote explicitly renders the computed recorded-amount adjustment so displayed rows reconcile to the persisted total. This is not an AI-promised discount.
- 2026-12-03: Rank available visit dates before distance to a preferred clock time. Auto-book only a slot matching an explicitly requested local date and window; offer nonmatching alternatives as unbooked and create a human confirmation task rather than silently booking a different day.
- 2026-12-03: Report the old-tag 270-screen app baseline separately from the expanded-tag 80-screen focused app, 50 admin, 70 public, 30 token and 12 quote-adjustment matrices. Automation and Lighthouse do not constitute manual WCAG certification or deployed acceptance.
- 2026-12-03: Apply one 45-minute inter-visit travel gap by expanding only the existing visit interval. Expanding both candidate and existing intervals incorrectly imposed 90 minutes; the pure finder now agrees with the locked SQL conflict check. A deterministic Saturday-morning regression detected this distinction.

- 2026-12-03 UI follow-up: interpret the alignment request as a shared left-aligned content grid with centered icon/label groups inside controls, not globally centered prose/tables. The explicit GSAP/21st-style request expands the earlier motion restriction to short reduced-motion-aware surface entrances without changing business semantics or fabricating registry imports.

- UI follow-up: square dimensions apply only to icon-only controls; mobile text buttons retain content-driven width and a 44px minimum target. Horizontal table scrolling is region-contained, never hidden at document level.
- UI follow-up: delayed GSAP reveal belongs to its match-media child context, not the parent useGSAP context, preventing cyclic cleanup ownership; protected pages have one motion owner.
- UI follow-up: empty/worst-case datasets are browser-intercepted copies of persisted fictional snapshots, not shared-database resets; workspace-independent public pages are covered once, while quote zero/40-item variants are additionally exercised.

- Campaigns correction: use page-scoped CSS and existing `panel-body`/spacing tokens rather than changing every Panel or operational form. Size native radio visuals independently from their full-row hit targets; collapse builder columns at 1180px and result metrics by card container width. The preview is explicitly a reachable-customer sample, not a final eligibility count; backend eligibility and opt-out checks remain authoritative on launch.
