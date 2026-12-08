# Public surfaces implementation notes

## Owned files

- `client/src/pages/Public.tsx` — named exports: `Landing`, `Login`, `Signup`, `ForgotPassword`, `ResetPassword`, `PublicEstimate`, `Unsubscribe`, `Legal`, `Invite`, and `NotFound`.
- `client/src/pages/public.css` — namespaced `public-*`, `auth-*`, `quote-*`, and legal/simple-page styles. It uses the requested light/dark tokens without changing global CSS.

## Applied design guidance

- `ux-login-signup`: separate login and signup pages, visible route switching, inline blur validation, show/hide password, live password requirements, generic auth errors, complete reset flow, and demo chips that fill but do not submit.
- `ux-landing-page`: one primary conversion goal (start a workspace), direct hero copy, visible CTA, compact navigation, scannable sections, honest FAQ, and no invented social proof, testimonials, logos, or statistics.
- `ux-microcopy`: action-led labels, plain error/success messages, explicit next steps, neutral opt-out language, and consistent terminology such as estimate, visit, and follow-up.
- `ux-inputs-and-forms`: persistent labels, one-column auth forms, input types/autocomplete, inline errors, constrained fields, and visible submission states.
- `ux-tooltips`: no tooltip crutch was added; necessary guidance is visible as helper text or inline copy.
- `product-proof-saas`: the landing hero uses a deterministic, explicitly labelled “Sample workflow” preview with visible quote/reply/visit state changes instead of decorative imagery or unverifiable claims. Pricing and FAQ remain in the same decision path, with every plan CTA linked to signup.

The product-proof skill was found at the installed path `/home/ubuntu/skills/claude-design-skills/plugins/website-dev-mengto-collection/skills/product-proof-saas/SKILL.md`; the alternate path in the task prompt did not exist.

## API contract coverage

- Login: `POST /auth/login { email, password }`, then invalidates `['auth']` and routes platform admins to `/admin`, everyone else to `/app`.
- Signup: `POST /auth/signup { name, email, password, businessName, type }`, then routes to `/app/onboarding`.
- Forgot/reset: `POST /auth/forgot-password { email }` and `POST /auth/reset-password { token, password }`, including demo reset-link handling.
- Public estimate: `GET /public/estimates/:token`, plus accept, changes, question, and book actions. The public page has loading, empty/error, success, print, mobile line-item, total, validity, date, language, and no-payment states.
- Unsubscribe: GET/POST endpoints are called with explicit confirmation UI for the POST action.
- Invite: `POST /auth/accept-invitation { token, name, password }` is wired and surfaces the backend message when unavailable.

## Verified gaps and parent integration requirements

1. The current `client/src/App.tsx` still uses Wouter and only mounts `Home` and `/404`. The parent must connect React Router routes to these named exports for `/`, `/login`, `/signup`, `/forgot-password`, `/reset-password/:token`, `/q/:token`, `/unsubscribe/:token`, `/privacy`, `/terms`, `/invite/:token`, and `*`. `Public.tsx` intentionally does not modify `App.tsx` because ownership was limited to the public files and notes.
2. The current server has no `POST /auth/accept-invitation` route in `server/api.ts`. The Invite page intentionally shows the returned API error instead of pretending the invitation was accepted.
3. The current server `GET /public/unsubscribe/:token` already sets `opted_out=1`; that is a backend side-effect mismatch with a read-only confirmation GET. The page still provides a clearly labelled “Stop messages” POST action, but the backend should be changed to make GET read-only before production.
4. `GET /public/estimates/:token` currently returns slots derived from active crew without the full availability/holiday/travel-buffer logic described in the product prompt. The page renders the returned slots faithfully and does not invent availability.
5. `POST /public/estimates/:token/question` currently returns a classification object but does not return an AI response body. The page displays the sent-question success state and refetches the quote; if a response message is added to the backend, the UI can render it in the same success area.

## Verification

- Focused project TypeScript output contained no errors from `Public.tsx` or `public.css`.
- Full `pnpm check` remains blocked by pre-existing errors in `client/src/pages/Operations.tsx` and `server/api.ts`; no files outside the owned scope were changed to address them.
- No browser work was performed, per task instruction.
