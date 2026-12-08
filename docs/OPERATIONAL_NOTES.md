# Kaayaka Revive operational screens

## Scope completed

Owned files only:

- `client/src/pages/Operations.tsx`
- `client/src/pages/operations.css`
- `docs/OPERATIONAL_NOTES.md`

`Operations({ section }: { section: string })` is the default export and switches across `customers`, `calls`, `sequences`, `campaigns`, `imports`, `activity`, `settings`, `admin`, and `onboarding`. The page uses `react-router-dom` `useLocation`, `useParams`, and `useNavigate`; the parent shell should mount it inside the application router and pass the section value for each operational route.

Implemented surfaces include:

- Searchable, paginated customer directory with Add Customer modal, CSV export, detail profile, linked estimates/visits, and opt-out consent PATCH.
- Calls table and detail transcript with deterministic missed-call / voice simulation modal.
- Sequence cards with active toggle and a language-aware vertical step editor for EN / KN / HI, delay editing, and full-step save.
- Campaign audience controls, actual customer sample preview, launch mutation, and result cards.
- Local Papa Parse CSV wizard with 5 MB / 10,000-row guardrails, suggested column mapping, 20-row preview, good/bad validation, duplicate mode, optional enrollment, sample CSV, import history, and connector cards for Google Sheets / Zoho / Tally / Jobber.
- Chronological activity feed with search/filter/refresh and a useful empty state.
- Settings subsections for business, sending, attribution, connectors, team, account, and data, including explicit Save, invitation demo link, CSV export, sign-out-other-sessions action, and confirmed reset-demo action.
- Admin view using `GET /api/v1/admin` through `api()` with organisations/users/system/data tabs and recoverable loading/error states.
- Type-specific onboarding checklist and business-profile save flow.

## Applied design skills

Read and applied the full skill files at these paths:

- `/home/ubuntu/skills/claude-design-skills/plugins/website-dev-ux-product/skills/ux-inputs-and-forms/SKILL.md`
- `/home/ubuntu/skills/claude-design-skills/plugins/website-dev-ux-product/skills/ux-selection-controls/SKILL.md`
- `/home/ubuntu/skills/claude-design-skills/plugins/website-dev-ux-product/skills/ux-search/SKILL.md`
- `/home/ubuntu/skills/claude-design-skills/plugins/website-dev-ux-product/skills/ux-empty-states/SKILL.md`
- `/home/ubuntu/skills/claude-design-skills/plugins/website-dev-ux-product/skills/ux-loaders-and-progress/SKILL.md`
- `/home/ubuntu/skills/claude-design-skills/plugins/website-dev-ux-product/skills/ux-error-recovery/SKILL.md`
- `/home/ubuntu/skills/claude-design-skills/plugins/website-dev-ux-product/skills/ux-notifications-and-toasts/SKILL.md`
- `/home/ubuntu/skills/claude-design-skills/plugins/website-dev-ux-product/skills/ux-activity-feed/SKILL.md`
- `/home/ubuntu/skills/claude-design-skills/plugins/website-dev-ux-product/skills/ux-settings/SKILL.md`
- `/home/ubuntu/skills/claude-design-skills/plugins/website-dev-ux-product/skills/ux-onboarding/SKILL.md`
- `/home/ubuntu/skills/claude-design-skills/plugins/website-dev-emil-motion/skills/emil-design-eng/SKILL.md`

Notable applied decisions: labels remain outside controls, forms are short and grouped, radio controls are used for small mutually exclusive audiences/policies, settings use explicit Save for grouped edits and confirmation for reset, search has match counts and recovery copy, loading/error/empty states are explicit, activity is chronological and timestamps are visually subordinate, and motion is restrained to transform/opacity transitions with reduced-motion handling.

## Contract and integration notes

- The current authoritative `Call` interface in `client/src/lib/api.ts` has `id`, `customerName`, `estimateId`, `kind`, `direction`, `outcome`, `duration`, `createdAt`, `summary`, and `turns`, but **does not expose `customerId`**. Call detail therefore resolves the customer link by matching `customerName`; adding `customerId` to the shared contract/backend payload would make this link deterministic.
- `useActions()` is non-generic in the current API helper. Team invite response is therefore narrowed locally to `{ link?: string }` after the action resolves.
- `Workspace.settings` is typed as `Record<string, Record<string, unknown>>`; settings form state is narrowed locally to primitive `FormValues` before editing and PATCHing arbitrary section payloads.
- `Workspace` currently has no explicit admin response type; the admin surface intentionally renders the first six keys of each array row returned by `api('/admin')` and has a graceful empty/error state.
- The existing repository shell currently uses `wouter` in `App.tsx` / `DashboardLayout.tsx`, while the user contract explicitly asked for React Router hooks. `Operations.tsx` follows the user contract and imports `react-router-dom`; the parent shell/router should ensure the mounted app is under a React Router provider or adapt the route integration consistently.
- The requested account endpoint `/auth/sessions/others` is called defensively through `useActions`; if the backend does not implement it yet, the shared toast/error path keeps the interaction recoverable.
- No parent, server, shared API, or shell files were modified.

## Verification

`pnpm exec tsc --noEmit --pretty false` reports no errors from `client/src/pages/Operations.tsx` or `client/src/pages/operations.css`. The repository check still reports three pre-existing errors in `server/api.ts` (two `Date` calls with possibly undefined values and one `AuthRequest` cast). Those should be handled by the backend owner.
