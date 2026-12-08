# UI integration review

**Scope:** Read-only source integration review against `docs/PRODUCT_SPEC.md`, `TODO.md`, `docs/PLAN.md`, and the current `docs/ui-audit/*.json` inputs. Browser matrix and standard checks are outside this review. Findings below are confirmed from the current source; no production acceptance is inferred.

## Findings

### MEDIUM — `INTEGRATION-01`: Protected routes still have two motion owners

`client/src/App.tsx:95-100` wraps the entire route outlet in `MotionSurface`, while `client/src/components/AppShell.tsx:543-556` wraps protected children in a second `MotionSurface`. Both instances use the same selector set and pathname dependency (`client/src/components/MotionSurface.tsx:8-26, 37-86`). On protected routes, selectors such as `.page-heading`, `.stat-grid > *`, and `.ops-page > .panel` are therefore discovered by both GSAP contexts. `overwrite: "auto"` does not remove the duplicate ownership: the two contexts can start competing `fromTo` animations and each cleanup can clear the same target properties.

**Action:** Keep one `MotionSurface` for protected content (prefer the shell-owned surface) and reserve the outer wrapper for public routes, or make the outer wrapper exclude the shell subtree. Retain the current child-context GSAP cleanup; that former recursion issue is fixed.

### MEDIUM — `INTEGRATION-02`: Public legal/404 lazy loading uses a workspace-table skeleton

`client/src/App.tsx:77-83` renders `<Loading label="Loading page" />` for every non-`/app` and non-`/admin` lazy route. `Loading` derives its variant from the pathname (`client/src/components/LoadingSkeleton.tsx:304-315`), but `loadingVariantForPath` has no legal or not-found variant; `/privacy`, `/terms`, `/404`, and an unknown public path therefore fall through to the table variant. During the lazy chunk wait these public pages show a page heading plus toolbar/table geometry rather than the legal/simple-public loading contract.

**Action:** Add explicit `legal`/`public`/`not-found` variants (or pass a route-specific variant from `RouteLoading`) and map `/privacy`, `/terms`, `/404`, and public `*` accordingly.

### MEDIUM — `INTEGRATION-03`: Invalid settings sections render Business settings before redirect

`client/src/pages/Operations.tsx:2374-2375` coerces an invalid `requestedSection` to `"business"`, and only afterward `useEffect` redirects at `2385-2388`. Thus `/app/settings/<unknown>` first renders the Business form under the invalid URL before the effect commits the replacement navigation. This is a confirmed transient route/content mismatch, not an authorization bypass.

**Action:** Return a `<Navigate replace to="/app/settings/business" />` (or an explicit loading/redirect state) before rendering settings when `validSection` is false; keep the existing effect only as a secondary synchronization path if needed.

### MEDIUM — `INTEGRATION-04`: Customer consent action has no pending state

`client/src/pages/Operations.tsx:591-603` performs the opt-out/allow-follow-ups mutation but has no local busy state. The corresponding button at `613-618` has neither `loading` nor `disabled` while the request is in flight. Repeated clicks can issue repeated PATCH requests and provide no visual progress feedback; `useActions` only invalidates the workspace after completion (`client/src/lib/api.ts:276-293`).

**Action:** Add a `consentBusy` state with `try/finally`, pass `loading={consentBusy}` and `disabled={consentBusy}` to the button, and preserve the existing toast/error handling.

### MEDIUM — `INTEGRATION-05`: Activity refresh has no in-flight feedback or duplicate-click guard

`client/src/pages/Operations.tsx:2264-2269` reads the workspace query, but the refresh control at `2291-2294` calls `refetch()` without exposing its pending state. Unlike the Admin refresh button (`3146-3148`), it has no `loading`, `disabled`, or `aria-busy` contract. A user can repeatedly trigger refresh while the same activity query is pending and receives no control-level feedback.

**Action:** Use the query's fetching state (`isFetching`) for `loading`, `disabled`, and `aria-busy` on the Activity refresh button.

## Current fixes verified and not filed

The current `MotionSurface` registers the delayed reveal on the match-media child context (`mediaContext.add("reveal")`) and disconnects its observer before `media.revert()`; no former context-recursion or reduced-motion cleanup finding remains. The current global reduced-motion CSS and skeleton reduced-motion rules are present. `.table-wrap` and `.line-items` now establish `position: relative` in `client/src/index.css:2703-2706`, so the previously observed absolute screen-reader/table-label overflow issue is not filed here. Public estimate action controls, route-specific loading variants, invalid admin redirect handling, empty detail states, and numeric table alignment were also not found to have a confirmed residual integration defect in this source pass.
