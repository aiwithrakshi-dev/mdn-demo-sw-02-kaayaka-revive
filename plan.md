# Kaayaka Revive implementation plan

Software: revenue recovery for Indian trades businesses.

## Approach and structure
Use the provisioned React 19 / Vite / TypeScript / Tailwind / Radix foundation and Manus-managed MySQL with Drizzle migrations. Replace starter OAuth with first-party email/password authentication and cookie sessions. REST resources live under `/api/v1`. Browser data uses TanStack Query. One origin serves the API and compiled client. No payments, real message providers or keys.

`client/src/` contains the app shell, shared UI, dashboard and operational pages. `server/src/` contains the REST API, auth, deterministic engine and data seed. `shared/` contains product constants and contracts. `drizzle/` owns SQL migrations. `docs/` records skills, decisions, testing, audit and acceptance evidence.

## Design
Preserve the user's warm off-white, white surfaces, indigo primary, green money and burnt-orange attention system. This is an operations desk: a fixed 240px sidebar, compact utility header, spacious revenue headline, restrained charts and useful dense tables. Manrope with Indian-script fallbacks; 4px spacing grid, 8px controls and 12px cards, thin neutral borders. Signature motifs are the connected recovery-arrow mark, green money figures, and the fine-line follow-up journey. Every chart explains a business result. Motion is limited to 160ms overlays and state transitions, with reduced-motion support.

Brand: recover the work already quoted, without bothering customers. Practical, steady, accountable. Voice: “Your follow-ups are working.” “A reply needs a person, not another message.” Logo: three rising rounded strokes ending in an upward arrow; indigo is the signature action color. No decorative photos are needed inside an operations tool; researched asset references are not presented as the demo business's people or work.

## Ordered phases
1. Read the requested skill library, define design and track decisions.
2. Implement tokens, accessible primitives and responsive app shell.
3. Implement managed SQL schema, deterministic seed and migrations.
4. Implement local auth, demo accounts, roles and tenant boundaries.
5. Implement estimates, customers and schedule.
6. Implement CSV imports and simulated connectors.
7. Implement sequences, sending rules and outbox.
8. Implement reply classification, inbox, public quote and simulated calls.
9. Connect revenue attribution, analytics, report and campaigns.
10. Implement admin and public marketing/auth pages.
11. Run type checks, automated engine/API tests and production build.
12. Inspect desktop/mobile/light/dark, audit accessibility and resolve confirmed issues.
13. Save checkpoint and deliver the documentation with honest remaining-work disclosure.

## Material constraints and choices
The supplied design tokens and practical density override the third-party taste skill's full-screen marketing layouts and random palette selection. Application data must be truthful and persisted; seeded activity is explicitly demo activity. HTTPS Preview needs SameSite=None; Secure cookies instead of Lax. Kannada/Hindi copy requires native review before real provider rollout. Do not claim production certification or audit completion without recorded evidence.
