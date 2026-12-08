# Kaayaka Revive design implementation

## Design intent

Kaayaka Revive is a warm, practical indigo operations desk for busy Indian trades businesses. The interface is steady and accountable rather than ornamental: recovered money is prominent, follow-up work is easy to scan, and every action explains the next business result. The visual language is warm off-white and white surfaces, indigo action states, green money states, and burnt-orange attention states. The signature motifs are the connected recovery-arrow mark, green money figures, and fine-line follow-up journeys. No decorative photography is needed inside the operations tool.

The product direction is **dense in tables and the pipeline board, roomy where a decision needs context**. The fixed desktop sidebar is 240px in the shared shell, with a compact utility header, spacious revenue headline, restrained charts, and useful dense tables. At smaller widths the sidebar becomes a drawer and the shell exposes a bottom navigation bar; the public pages collapse into single-column decision paths.

This document describes the implementation evidenced in `client/src/index.css`, `client/src/pages/core.css`, `client/src/pages/public.css`, and `client/src/pages/operations.css`. It is not a claim that every acceptance or accessibility audit is complete.

## Token system

The shared application tokens are defined in `client/src/index.css`; `.dark` overrides the same semantic names. The public surface deliberately namespaces equivalent values as `--public-*` in `client/src/pages/public.css` so public/auth/quote styles do not collide with the app shell.

### Shared app tokens actually implemented

| Token | Light | Dark | Role |
|---|---|---|---|
| `--bg` | `#F7F7F4` | `#101214` | App background |
| `--surface` | `#FFFFFF` | `#171A1D` | Cards, columns, tables, dialogs |
| `--surface-2` | `#EFEFEA` | `#22262A` | Hover, headers, selected/secondary surfaces |
| `--border` | `#E1E0D9` | `#2C3136` | Hairlines and control borders |
| `--ink` | `#16191C` | `#EEF0F2` | Primary text |
| `--ink-2` | `#64686D` | `#A9B0B7` | Secondary text in the shared app |
| `--primary` | `#2F49C4` | `#8EA2FF` | Actions, links, focus, selected navigation |
| `--money` | `#147A4B` | `#57C98E` | Recovered/won amounts and positive change |
| `--accent` | `#BD491B` | `#F28A5B` | Replies, attention, hot estimates |
| `--danger` | `#B42318` | `#F07A6E` | Errors, destructive actions, opt-out/lost |
| `--primary-soft` | `#EBEEFC` | `#242E4B` | Primary tinted surfaces |
| `--money-soft` | `#ECF5EE` | `#182F25` | Money/positive tinted surfaces |
| `--accent-soft` | `#FFF2E8` | `#34251E` | Attention tinted surfaces |
| `--danger-soft` | `#FEF0EE` | `#3B2424` | Error/destructive tinted surfaces |

The product specification’s reference table uses `#5A6067` for light `--ink-2`, `#D9541E` for light `--accent`, and `#1F2327` for dark `--surface-2`. The shared implementation uses the values above instead (`#64686D`, `#BD491B`, and `#22262A`). The public namespace uses `#5A6067` secondary text and a darker `#B84518` accent after the contrast audit. This difference is documented rather than silently normalized.

### Public tokens

`public.css` uses the same semantic structure for `.public-site`, `.auth-page`, `.quote-page`, `.simple-public-page`, and `.legal-page`: `--public-bg`, `--public-surface`, `--public-surface-2`, `--public-border`, `--public-ink`, `--public-ink-2`, `--public-primary`, `--public-money`, `--public-accent`, and `--public-danger`, with dark-mode overrides. Public pages use a softer shadow for marketing/auth cards and a 12px base card radius; the quote page remains a clear, printable decision surface with no payment collection.

### Shape, spacing, and depth

- The spacing intent is a 4px grid. Existing CSS uses 4px-derived values throughout, with compact controls, 8px control radii, and 12px card/panel radii as the dominant shapes. Some implemented controls use 6–10px radii where the component needs a smaller or rounder treatment.
- Borders are preferred to heavy elevation. `--shadow-float` is reserved for floating layers, dialogs, and a dragged card; public marketing/auth cards have a restrained shadow.
- Shared controls use a 40px desktop minimum and 44px mobile minimum. Icon-only controls are square; text buttons remain content-sized with centered icon/label groups. Public large CTAs are 48px.
- The app shell retains a 240px sidebar and 1660px content maximum. `--page-gutter` is 32px, 24px at tablet, and 16px at mobile; header, banner, content and footer share that grid. Operations no longer adds a second centered 1120px container or nested page padding. Panels use 20px internal insets, reducing to 16px on mobile, with 24px major-section gaps. Public marketing content uses a 1240px maximum; public quotes use a 760px reading width.

## Typography and information hierarchy

The type stack is Manrope with `Noto Sans Kannada` and `Noto Sans Devanagari` fallbacks in the shared shell and public pages. Fonts and licenses are bundled locally; no Google Fonts import is required. Figures use tabular numerals and are right-aligned in tables and KPI contexts. Money is rendered with Indian grouping (for example `₹1,25,000`) and can be compacted to lakh/crore notation in KPI contexts when the full value remains available in supporting text or a tooltip.

The intended scale is 12, 14, 16, 20, 24, 32, and a 40px headline money figure. The shared implementation has a 14px body default, 12px secondary/table utility text, and larger page/KPI headings. Sentence case and direct action labels are the default: “Start follow-up”, “Mark as won”, and “Book site survey”.

Operational captions, controls and data use a 12px minimum. Smaller legacy operations captions were raised during the consistency pass. Text reflows and long Kannada/Hindi/English values retain full DOM text; numeric table columns use tabular right alignment. This size choice is not a substitute for manual accessibility certification.

## Surface-specific composition

### Core app and pipeline

The core app uses panels, KPI tiles, charts, timeline cards, and dense tables. The pipeline board is a horizontally scrollable set of 235px-plus columns with compact estimate cards, status markers, amount hierarchy, and a single soft drag shadow. The estimate detail view opens the decision space: status, amount, attribution reason, customer context, visit options, and a chronological timeline are separated into primary content and a supporting sidebar.

Tables are intentionally dense for scanning and comparison: 12px table text, compact headers, right-aligned numeric values, tabular figures, sortable headers, horizontal overflow where necessary, and row hover only as a supporting cue. The design does not use color alone for estimate status or channel; badges/icons retain text labels.

### Operations desk

Operational screens use the shared left-aligned shell grid, panels, explicit toolbars, searchable/paginated directories, compact metrics, settings forms, sequence editors, import stages, activity feeds, admin tables, and detail timelines. `operations.css` preserves the same semantic tokens while adding operational patterns: dense tables (`min-width: 760px` with region-contained horizontal overflow), compact metadata, two-column forms/results on desktop, and one-column mobile layouts. The tone is utilitarian and decision-led: a list row can open a detail view, a campaign exposes its audience before launch, and a destructive reset has an explicit confirmation path.

The operations surface is not meant to make every element equally spacious. Dense tables and sequence/import controls optimize comparison and throughput; customer/call details, settings explanations, transcript turns, and onboarding forms receive more breathing room because they require a decision or review.

### Public, auth, and quote surfaces

The public landing page has one primary conversion goal, a deterministic and explicitly labelled sample workflow preview, readable proof/FAQ sections, and no invented testimonials, logos, or statistics. Auth uses persistent labels, inline errors, password requirements, visible submission states, and demo chips that fill but do not submit. The public estimate page prioritizes quote total, validity, line items, language, visit slots, and explicit accept/change/question actions; it states that no payment is collected.

## Focus, input, and state behavior

The shared stylesheet gives keyboard focus a visible 3px `var(--primary)` outline with a 3px offset for buttons, links, and form controls. Search controls use `:focus-within`; public controls use a primary focus ring and border treatment; operation-specific controls repeat the visible focus rule. Radix/shadcn primitives should preserve this focus-visible behavior when composed, including for dialogs, sheets, command menus, menus, and selection controls. Focus must not be replaced by hover or color alone.

Loading, empty, and error states are first-class data-view states in the implemented surfaces. Search and pagination expose recovery paths; settings use explicit Save; reset-demo is confirmed; opt-out and destructive actions are explicit. Channels and statuses use an icon plus a text label, never color alone. Reduced-visibility or muted states must retain text and structure rather than relying on saturation.

## Motion

Motion retains 150–180ms control transitions and 150ms modal fade-in. The latest request explicitly extends the earlier interaction-only restriction: GSAP surface entrances use 200ms transform/opacity tweens, with at most 80ms total stagger across eight above-fold, non-nested surfaces. Content begins visible at 0.78 opacity and an 8px offset, not hidden. The match-media child context owns delayed loading-to-content animation; observers disconnect and contexts revert on route change or unmount. There is one motion owner per protected view.

`index.css`, `public.css`, and `operations.css` each include `prefers-reduced-motion: reduce` handling that collapses animation/transition duration and disables smooth scrolling. Any new Radix overlay or Framer Motion usage must preserve that behavior and must not make a reduced-motion user wait for a visual-only transition.

## Measured contrast checks

The ratios below were computed with the WCAG relative-luminance formula in Python from the implemented hex values. They are spot checks of semantic foreground/background pairs, not a full page audit or a blanket WCAG 2.2 AA certification. Normal-text AA is 4.5:1; large-text AA is 3:1. These checks do not cover every `color-mix()`, translucent overlay, chart color, image/composited state, tiny caption, or browser-rendered control.

| Theme / pair | Measured ratio |
|---|---:|
| Light `--ink` on `--bg` (`#16191C` / `#F7F7F4`) | 16.44:1 |
| Light `--ink` on `--surface` (`#16191C` / `#FFFFFF`) | 17.65:1 |
| Light `--ink-2` on `--bg` (`#64686D` / `#F7F7F4`) | 5.23:1 |
| Light `--ink-2` on `--surface-2` (`#64686D` / `#EFEFEA`) | 4.86:1 |
| Light `--primary` on `--surface` (`#2F49C4` / `#FFFFFF`) | 7.31:1 |
| Light `--money` on `--surface` (`#147A4B` / `#FFFFFF`) | 5.36:1 |
| Light `--accent` on `--surface` (`#BD491B` / `#FFFFFF`) | 5.08:1 |
| Light `--danger` on `--surface` (`#B42318` / `#FFFFFF`) | 6.57:1 |
| Light white text on primary button (`#FFFFFF` / `#2F49C4`) | 7.31:1 |
| Dark `--ink` on `--bg` (`#EEF0F2` / `#101214`) | 16.43:1 |
| Dark `--ink` on `--surface` (`#EEF0F2` / `#171A1D`) | 15.29:1 |
| Dark `--ink-2` on `--surface` (`#A9B0B7` / `#171A1D`) | 7.97:1 |
| Dark `--primary` on `--surface` (`#8EA2FF` / `#171A1D`) | 7.29:1 |
| Dark `--money` on `--surface` (`#57C98E` / `#171A1D`) | 8.45:1 |
| Dark `--accent` on `--surface` (`#F28A5B` / `#171A1D`) | 7.12:1 |
| Dark `--danger` on `--surface` (`#F07A6E` / `#171A1D`) | 6.42:1 |
| Dark primary-button text (`#101827` / `#8EA2FF`) | 7.41:1 |
| Public light `#5A6067` on white | 6.36:1 |
| Public light attention `#B84518` on white | 5.38:1 |
| Public dark `#A9B0B7` on `#171A1D` | 7.97:1 |
| Public dark button text (`#101214` / `#8EA2FF`) | 7.83:1 |

Known limitations and honest exceptions:

- The shared light border on white measures only 1.32:1 and the dark border on dark surface 1.33:1. Borders are not text, but these values should not be treated as a demonstrated 3:1 non-text-component result; focus/selected/error states need their stronger border or outline treatment.
- The earlier public attention color `#D9541E` measured 4.01:1 on white; the implemented text-bearing token is now `#B84518` at 5.38:1. This closes that measured pair, not every composited state.
- The product-spec light `#5A6067` and `#D9541E` are not the shared app’s actual `--ink-2`/`--accent`; both are measured separately above. `--muted-status` is specified in the product direction but is not declared in the shared `index.css`, so it is not claimed as measured.
- `color-mix()` backgrounds, translucent overlays, charts, and state combinations still require manual/element-level inspection. The operations captions now use a 12px minimum. No blanket WCAG certification is made here.

## Responsive and print behavior

The shared shell responds from wide desktop to 360px: the sidebar becomes a drawer below 768px, the mobile nav appears, the dashboard grids collapse, tables scroll horizontally, and detail layouts become single-column. Core board columns remain horizontally scrollable on mobile rather than shrinking cards below useful widths. Operations forms, result grids, settings navigation, campaign audiences, and connector cards collapse at 900px/680px. Public landing, auth, quote, legal, and print views have their own responsive rules; quote print hides interactive actions and keeps the estimate readable.

## Source map

- Shared variables, global type/focus/motion, shell, tables, dialogs, forms, and responsive app behavior: `client/src/index.css`
- Dashboard, estimates board/detail, inbox, schedule, analytics, and report compositions: `client/src/pages/core.css`
- Landing, auth, public estimate, legal/simple pages, public tokens, responsive and print behavior: `client/src/pages/public.css`
- Customers, calls, sequences, campaigns, imports, activity, settings, admin, onboarding, and operational responsive behavior: `client/src/pages/operations.css`
- Product direction and token intent: `plan.md` and `docs/PRODUCT_SPEC.md` sections 2 and 6
- Surface-specific implementation evidence: `docs/PUBLIC_NOTES.md` and `docs/OPERATIONAL_NOTES.md`

## Final evidence polish

Operation metrics stack labels, values and helper text rather than relying on inline flow; this removes the 360px admin health-card overflow. Board identifiers truncate within a min-width-zero flex child while preserving the complete value in DOM text and a title. Revenue bars render immediately without an entrance animation, with a table alternative retained. Avatar text and demo-banner opacity use explicit contrast-safe styles. The command control's accessible name includes its visible search text and keyboard shortcut, and the wordmark includes a real inter-word space for named home links.

## UI consistency follow-up — 3 December 2026

`LoadingSkeleton` now provides seventeen content-shaped variants: dashboard, analytics, report, board, table, detail, inbox, schedule, settings, auth, quote, landing, activity, slots, legal, compact and campaigns. The Campaigns correction added its builder/preview/results shape and route inference. Public legal/404/unsubscribe waits do not pretend to be workspace tables. Each view exposes one polite status and marks visual blocks decorative. Shimmer is disabled under reduced motion; no artificial delay or invented progress percentage is added. Pending actions use the shared loading button, stay disabled during the actual request, and retain entered data with inline recovery where applicable.

The attractive 21st.dev-inspired treatment uses original project components: precise spacing, aligned borders, restrained hover/focus states, shaped skeletons and coordinated GSAP entrances. Reference pages and MIT attribution are recorded in `docs/ui-audit/REFERENCES.md`; no key-gated registry source or Skills-library import is claimed. The final audit report distinguishes browser checks, source review, manual assistive-technology limits, and production gates.

## Campaigns-specific refinement

`client/src/pages/campaigns.css` applies the shared left shell grid, 24px section gaps and 20px desktop/16px mobile panel insets to Campaigns. Form spacing is owned by its grid rather than compounded child margins. Audience choices use 16px native radio visuals inside full-width padded rows; text fields retain the shared 40px/44px minimum. Builder and preview stack below 1180px, superseding the earlier generic Campaigns breakpoints. Audience rows wrap full names/areas and move status beneath details in narrow containers, with a named keyboard-scrollable sample list. Result cards use shrink-safe tracks, readable Indian-grouped figures and two/four metric columns selected by actual card width. Focus-scroll margins keep keyboard controls clear of fixed mobile navigation; the focused browser regression verifies this.
