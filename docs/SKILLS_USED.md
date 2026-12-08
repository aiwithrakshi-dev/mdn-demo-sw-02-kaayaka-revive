# Skills used and evidence

## Installation status

The open-source clone requested by the product specification is installed at:

`/home/ubuntu/skills/claude-design-skills`

It is available as a Git checkout and its skill folders are the source paths referenced below. It was **not imported into the user’s Manus Skills library UI**; that import was not completed. This record therefore distinguishes cloned-repository evidence from any library-import claim.

The scope below is based on the skill list in `docs/PRODUCT_SPEC.md` section 2 and the implementation evidence in `docs/PUBLIC_NOTES.md`, `docs/OPERATIONAL_NOTES.md`, and the parent planning/audit work. No external research or extra design assets were used for this documentation.

## Foundations and core direction

The foundational/core skill set was read by the parent agent before UI work, and the current token/layout direction was shaped from that work and the product specification. This subtask does not re-claim an independent full read where the parent is the evidence source.

- `website-dev-ux-product/skills/ux-design-from-scratch` — read by parent; foundational direction.
- `website-dev-design-taste/skills/design-taste-frontend` — read by parent; its broad marketing-layout/random-palette defaults were intentionally bounded by the supplied Kaayaka operations-desk direction.
- `website-dev-mengto-collection/skills/no-ai-design-slop` — read by parent; quality gate informing the shipped-product/no-placeholder intent.
- `website-dev-ux-product/skills/ux-color` — read by parent; semantic warm off-white/indigo/money/attention tokens.
- `website-dev-ux-product/skills/ux-typography` — read by parent; Manrope plus Indian-script fallback strategy and hierarchy.
- `website-dev-ux-product/skills/ux-layout-spacing-grids` — read by parent; 4px spacing direction and density decisions.
- `website-dev-ux-product/skills/ux-iconography` — read by parent; icon-plus-label status/channel treatment.

## Public and authentication surfaces

The public notes document the following applied guidance in `client/src/pages/Public.tsx` and `client/src/pages/public.css`:

- `website-dev-ux-product/skills/ux-login-signup` — applied: separate login/signup routes, visible switching, inline validation, password visibility/requirements, generic auth errors, reset flow, and non-submitting demo chips.
- `website-dev-ux-product/skills/ux-landing-page` — applied: one primary conversion goal, direct hero, compact navigation, scannable sections, honest FAQ, and no invented proof.
- `website-dev-ux-product/skills/ux-microcopy` — applied: action-led labels, plain success/error messages, explicit next steps, neutral opt-out language, and consistent estimate/visit/follow-up terminology.
- `website-dev-ux-product/skills/ux-inputs-and-forms` — applied: persistent labels, constrained one-column auth forms, autocomplete/input types, inline errors, and visible submission states.
- `website-dev-ux-product/skills/ux-tooltips` — applied as a restraint: no tooltip crutch; necessary guidance is visible helper or inline copy.
- `website-dev-mengto-collection/skills/product-proof-saas` — applied to the deterministic, explicitly labelled “Sample workflow” preview and decision-path pricing/FAQ. Evidence path: `/home/ubuntu/skills/claude-design-skills/plugins/website-dev-mengto-collection/skills/product-proof-saas/SKILL.md`. The alternate path named in the task prompt did not exist.

The public notes also record current parent integration gaps and state that no browser work was performed for that owned-surface task; those facts are not converted into a pass claim here.

## Operational surfaces

`docs/OPERATIONAL_NOTES.md` explicitly records that the full skill files below were read and applied to `Operations.tsx`/`operations.css`:

- `website-dev-ux-product/skills/ux-inputs-and-forms`
- `website-dev-ux-product/skills/ux-selection-controls`
- `website-dev-ux-product/skills/ux-search`
- `website-dev-ux-product/skills/ux-empty-states`
- `website-dev-ux-product/skills/ux-loaders-and-progress`
- `website-dev-ux-product/skills/ux-error-recovery`
- `website-dev-ux-product/skills/ux-notifications-and-toasts`
- `website-dev-ux-product/skills/ux-activity-feed`
- `website-dev-ux-product/skills/ux-settings`
- `website-dev-ux-product/skills/ux-onboarding`
- `website-dev-emil-motion/skills/emil-design-eng`

The documented effects include labels outside controls, short grouped forms, radio controls for small mutually exclusive policies, explicit Save and reset confirmation, search match counts/recovery copy, explicit loading/error/empty states, chronological activity treatment, and restrained transform/opacity motion with reduced-motion handling.

## Audit, polish, and verification status

The audit skill set was read during implementation and the final repair loop. Saved local browser matrices and their precise coverage are recorded in `TEST_REPORT.md` and `AUDIT_REPORT.md`; **there is no full audit pass claim in this file** and no claim that all Critical/High/Medium issues have been resolved.

- `website-dev-ux-product/skills/ux-heuristics-audit`
- `website-dev-ux-product/skills/ux-accessibility-audit`
- `website-dev-ux-product/skills/ux-aesthetics-audit`
- `website-dev-ux-product/skills/ux-mobile-responsiveness-audit`
- `website-dev-ux-product/skills/ux-microcopy-audit`
- `website-dev-ux-product/skills/ux-information-architecture-audit`
- `website-dev-ux-product/skills/ux-dark-patterns-audit`
- `website-dev-ux-product/skills/ux-design-review`
- `website-dev-interface-guidelines/skills/web-interface-guidelines`
- `website-dev-mengto-collection/skills/audit-ai-design-slop`
- `website-dev-ui-polish/skills/improve-ui`
- `website-dev-ui-polish/skills/baseline-ui`
- `website-dev-ui-polish/skills/fixing-accessibility`
- `website-dev-ui-polish/skills/fixing-metadata`
- `website-dev-emil-motion/skills/break-ui`
- `website-dev-emil-motion/skills/animation-performance`
- `website-dev-mengto-collection/skills/iterate-until-verified`

These are recorded as reviewed guidance, not as individually passed certifications. The CSS documentation likewise reports measured contrast samples and known exceptions without blanket WCAG certification.

## Listed skills not evidenced as independently read/applied here

The product specification lists additional screen/component or motion skills for which the supplied public/operations notes do not provide evidence of a full read or a distinct applied decision. They are intentionally **not** marked read/applied:

- `website-dev-ux-product/skills/ux-dashboard`
- `website-dev-ux-product/skills/ux-tables`
- `website-dev-ux-product/skills/ux-cards`
- `website-dev-ux-product/skills/ux-buttons`
- `website-dev-ux-product/skills/ux-navigation`
- `website-dev-ux-product/skills/ux-menus`
- `website-dev-ux-product/skills/ux-modals-and-dialogs`
- `website-dev-emil-motion/skills/gestures`
- `website-dev-framer-motion/skills/framer-motion-react`

The absence of a claim here does not mean the corresponding UI pattern is absent; it means the available evidence does not justify attributing that pattern to a separately read/applied skill.

## Explicitly skipped

- `website-dev-ux-product/skills/ux-checkout-payment` — skipped because payments, checkout, billing, and payment collection are explicitly out of scope. Public estimate acceptance records intent/visit booking only; it does not collect money.

## Evidence boundaries

Earlier contributor notes preserve their original, narrower integration-stage observations; current implementation and regression status is in the final test/audit/acceptance reports. The final repair loop re-read `iterate-until-verified`, `baseline-ui`, `ux-accessibility-audit` and `ux-mobile-responsiveness-audit` and used them for accessible naming, responsive metric/identifier layout and receipt-based validation. No library UI import was completed, and no production certification or complete audit pass is claimed.

## UI consistency follow-up — 3 December 2026

Repository-read `ux-layout-spacing-grids` guided the shared left content grid, 4px structural rhythm and responsive gutters. `ux-iconography` guided centered Lucide frames, accessible names and 40/44px targets. `ux-loaders-and-progress` guided shaped skeletons, real pending states and polite announcements. `ux-design-review` shaped the eight module audits and integration severity review. Existing audit lenses were reused without claiming another library import.

`gsap-react`, `gsap-core` and `gsap-performance` guided scoped useGSAP lifecycle cleanup, child match-media ownership, transform/opacity-only motion, bounded above-fold entrances and reduced-motion behavior. GSAP and @gsap/react are installed dependencies. Actual 21st.dev Animated Tabs and Skeleton references were read with authors/licensing in `ui-audit/REFERENCES.md`. The key-gated registry was not imported; these are original inspired project patterns. Skills-library import receipts remain absent.

## Campaigns correction — 3 December 2026

Re-read the cloned `ux-layout-spacing-grids`, `ux-mobile-responsiveness-audit` and `ux-design-review` guidance for application of the existing design system: panel insets, grouped field spacing, native control sizing, available-width reflow and trustworthy sample copy. A read-only source reviewer independently confirmed missing panel-body wrappers, radio/text-input cascade and nested-grid pressure. Local screenshot inspection used image-processing guidance; verification uses dedicated read-only `tests/ui-campaign-audit.mjs` rather than treating root overflow checks as an audit of every internal component. No registry asset or new external component dependency was imported.
