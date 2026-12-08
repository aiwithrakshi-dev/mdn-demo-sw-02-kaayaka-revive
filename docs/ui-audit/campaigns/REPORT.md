# Campaigns — focused UI correction

**Route:** `/app/campaigns`
**Date:** 3 December 2026
**Result:** 48 unique responsive/state/theme cells and all six focused interaction checks pass. This closes the confirmed Campaigns layout defects in the checked scope, not the whole application's production acceptance.

## What was wrong

The user-reported issue was reproduced on the current UI checkpoint `0b3ecb7c2aa4faeb8bd875b256da5462296caeb8`. All 12 baseline views exposed missing inner padding in the audience and results panels and incorrectly sized radios. At 1280px, seeded customer names were clipped by a nested two-column preview. The earlier broad matrix checked root overflow, the page heading grid, shared buttons and axe; it did not assert inner panel insets, radio dimensions or clipped customer text. Passing that matrix did not prove these components were correctly laid out. The new dedicated harness checks those missing internal contracts.

## Confirmed fixes

| ID | Severity | Defect | Repair and evidence |
|---|---|---|---|
| CMP-01 | High | Audience rows and result cards touched panel edges; content did not align with headings | Existing `panel-body` wrapper now provides 20px desktop / 16px mobile insets. Every checked panel body passes its inset assertion. |
| CMP-02 | High | Generic text-input styling created 18×39px radio controls in narrow tracks | Page-scoped native radios are 16×16px inside padded, full-row clickable choices, with visible focus and a 12px gap to copy. All three radios pass size/collision checks. |
| CMP-03 | Medium | Grid gaps, field margins, fieldset margins and footer margins compounded into uneven spacing | One 24px page section rhythm and a 20px form grid; redundant child margins removed. Panel top margins no longer add another gap. |
| CMP-04 | High | Two-column audience preview squeezed names, area labels, avatars and status badges | One readable, shrink-safe list; full multilingual names/areas wrap. Narrow preview containers place status below details. Eight real reachable samples are shown in a named, keyboard-scrollable region. |
| CMP-05 | Medium | Result metric tracks and nowrap money could exceed narrow cards; number and label edges differed | Auto-fitting cards, min-width-zero tracks, semantic definition lists, right-aligned Indian-grouped values and two/four metrics based on actual card width. Long unbroken titles and large numbers pass clipping/collision checks. |
| CMP-06 | Medium | Sequence IDs were shown as labels, and inactive sequences appeared launchable | Select displays actual active sequence names. Empty/missing active sequence prevents launch and offers Manage sequences. Audience copy now describes the implemented eligibility branches, not an unsupported future-date promise. |
| CMP-07 | Medium | Pending state lacked a synchronous duplicate guard and a retained inline error; empty recovery was weak | Launch has a ref-based duplicate guard, busy/disabled state, inline error and retained name/audience/sequence. Empty views offer working customer navigation and builder focus recovery. |
| CMP-08 | Medium | Campaigns loaded as a generic table | A dedicated seventeenth skeleton variant matches builder, customer preview and results, with route inference, one status, decorative blocks and the existing reduced-motion behavior. |

The shared shell, tokens and other operational pages are not globally redefined. Campaigns-specific CSS lives in `client/src/pages/campaigns.css`. Builder/preview stack below 1180px instead of squeezing beside the desktop sidebar. Focus-scroll margins retain clearance above the fixed mobile tab bar; actual keyboard tabbing to the sequence selector and launch button verifies that clearance.

## Final verification

[Final browser receipt](after/results.json) contains **48 distinct cells**: seeded, empty and worst-case snapshots × 360/600/768/900/1024/1280/1440/1920px × light/dark. There are zero recorded layout faults, browser errors or serious/critical axe violations. Checks inspect panel insets, oversized radios, radio/copy collisions, clipping of names/areas/titles/metric labels and values, sibling overlap, button clipping, root overflow and section/form spacing.

Worst fixtures include long Kannada/Hindi/English names and areas, long unbroken campaign titles, six result cards, 10,000 sent/reply/visit-scale figures and ₹1,80,00,00,000 recovered values. These test rendering, not actual delivery, attribution, audience capacity or API performance. Empty fixtures include no customers, no sequences and no campaigns.

The six interaction checks pass: keyboard selection and visible focus (including selector/launch clearance); human-readable sequences; pending launch, duplicate suppression and retained inline errors; disabled empty launch plus working recovery actions; a real delayed-query Campaigns skeleton; and fetch-error retry. The interaction context uses normal motion, while matrix contexts use reduced motion. API mutation requests are blocked or intercepted; no campaign was launched and no database was reset.

**Affected client tests:** 49/49 pass across two files: 45 skeleton rendering/path/composition tests and four revenue-period boundary tests. TypeScript, ESLint, the read-only Prettier check and the production build pass. The main-chunk size warning remains. The earlier 98-test full-suite receipt predates this correction; database-mutating backend/recovery suites were not unnecessarily rerun for this frontend-only patch.

One verification attempt was interrupted by a development-server restart during a broad formatter command. Incidental formatting changes were reverted, the stable managed server was confirmed healthy, and the full focused matrix plus interactions were rerun successfully. The 48-cell final receipt is not inflated with interrupted/rerun counts.

## Before and after

The baseline and final harness navigate directly to Campaigns and require its actual heading before capture. They use the same saved fictional workspace snapshot; empty/worst fixtures are browser-only copies. [Baseline receipt](before/results.json) retains the 12 reproduced failures.

| View | Before | After |
|---|---|---|
| Desktop, 1280px, light | [Before](before/seeded-1280-light.png) | [After](after/seeded-1280-light.png) |
| Mobile, 360px, light | [Before](before/seeded-360-light.png) | [After](after/seeded-360-light.png) |
| Desktop, 1280px, dark | [Before](before/seeded-1280-dark.png) | [After](after/seeded-1280-dark.png) |
| Multilingual stress, 360px, dark | [Before](before/worst-360-dark.png) | [After](after/worst-360-dark.png) |

![Corrected Campaigns desktop](after/seeded-1280-light.png)

[Loading skeleton](after/loading-1280-dark.png) · [Recoverable fetch error](after/error-360-light.png)

## Remaining production boundaries

This change is a saved UI checkpoint for Preview, not a new publication. Full manual screen-reader/keyboard task certification, complete endpoint/RBAC/Zod/action coverage, strict nonce CSP, non-demo auth mail, atomic demo reset, full language/action invariants, API performance and deployed acceptance remain open in the main audit register. Exact next steps are retained in `docs/AUDIT_REPORT.md` and `docs/ACCEPTANCE.md`.

The customer preview is explicitly a **reachability sample**, not a final eligible-audience count. The backend remains authoritative for campaign eligibility and opt-outs at launch. This correction does not claim a full audience-builder feature, real-message delivery, or completion of the separate advanced campaign/attribution acceptance work.
