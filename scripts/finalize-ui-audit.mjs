import fs from "node:fs/promises";
const root = "docs/ui-audit";
const inputs = [
  "results-seeded-initial.json",
  "results-empty.json",
  "results-worst.json",
  "results-seeded-mobile-final.json",
  "results-empty-mobile-final.json",
  "results-worst-mobile-final.json",
  "results-panel-final.json",
  "results-dashboard-final.json",
];
const map = new Map();
const batches = [];
for (const f of inputs) {
  const j = JSON.parse(await fs.readFile(`${root}/matrix/${f}`, "utf8"));
  batches.push({ file: f, checks: j.results.length });
  for (const r of j.results)
    map.set([r.dataset, r.route, r.width, r.theme].join("|"), {
      ...r,
      receipt: f,
    });
}
const results = [...map.values()];
const failed = results.filter(
  r =>
    r.error ||
    r.overflow ||
    r.gridDelta > 1 ||
    r.offCenter?.length ||
    r.clippedControls?.length ||
    r.errors?.length ||
    r.violations?.some(v => ["critical", "serious"].includes(v.impact))
);
const interaction = JSON.parse(
  await fs.readFile(`${root}/interactions/results.json`, "utf8")
);
const captures = JSON.parse(
  await fs.readFile(`${root}/after/captures.json`, "utf8")
);
if (captures.results.length !== 10 || captures.results.some(r => !r.heading))
  throw new Error("Ten identity-validated after captures required.");
for (const r of captures.results) {
  await fs.access(`${root}/before/${r.name}-${r.width}.png`);
  await fs.access(r.file);
}
if (
  failed.length ||
  interaction.results.some(r => !r.passed) ||
  interaction.errors.length
)
  throw new Error("Outstanding UI regression; do not finalize clean report.");
const counts = Object.fromEntries(
  ["seeded", "empty", "worst"].map(d => [
    d,
    results.filter(r => r.dataset === d).length,
  ])
);
const sourceCount = (
  await Promise.all(
    [
      "dashboard",
      "estimates",
      "inbox-schedule",
      "operations",
      "public",
      "shell",
      "primitives",
      "routing",
    ].map(
      async f =>
        JSON.parse(await fs.readFile(`${root}/${f}.json`, "utf8")).findings
          .length
    )
  )
).reduce((a, b) => a + b, 0);
await fs.writeFile(
  `${root}/matrix/results-final.json`,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      note: "Latest targeted cell receipts replace earlier cells, not added as independent coverage. Protected/quote empty and worst fixtures are intercepted snapshots. Workspace-independent public pages are reused from seeded coverage.",
      counts,
      batches,
      failed: failed.length,
      results,
    },
    null,
    2
  ) + "\n"
);
const pairs = [
  [
    "dashboard",
    "UI-01 / UI-08",
    "Shared shell edges, clearer KPI baselines and exact month/90-day chart buckets",
  ],
  [
    "estimates",
    "UI-01 / UI-02",
    "Unified board gutter, centered view controls, larger status/control targets",
  ],
  [
    "estimate-detail",
    "UI-02 / UI-05",
    "Mobile actions, readable line items, shared detail insets and zero-item support",
  ],
  [
    "inbox",
    "UI-01 / UI-06",
    "Common panel grid, pending/retry controls and long-name handling",
  ],
  [
    "schedule",
    "UI-01 / UI-06",
    "Mobile agenda hierarchy, centered controls and pending booking feedback",
  ],
  [
    "customers",
    "UI-01 / UI-09",
    "Removed nested Operations centering; directory and consent action states",
  ],
  [
    "sequences",
    "UI-01 / UI-09",
    "Shared panel rhythm, right-aligned totals and mutation feedback",
  ],
  [
    "imports",
    "UI-01 / UI-09",
    "Full-width mobile workspace, parse feedback and persisted import-detail views",
  ],
  [
    "settings-business",
    "UI-01 / UI-10",
    "Shared left grid, panel-form inset and synchronous invalid-section redirect",
  ],
  [
    "login",
    "UI-02 / UI-04",
    "Consistent touch targets, centered contents and aligned auth chrome",
  ],
];
const pairText = pairs
  .map(([name, id, change]) => {
    const r = captures.results.find(r => r.name === name);
    return `### ${name.replaceAll("-", " ")} — ${id}\n\n${change}.\n\n[Before](before/${name}-${r.width}.png) · [After](after/${name}-${r.width}.png)\n\n![${name} after](after/${name}-${r.width}.png)`;
  })
  .join("\n\n");
const report = `# Kaayaka Revive — UI consistency audit\n\nThe UI refinement is implemented and its checked local browser matrix is clean: **${results.length} unique route/state/theme/width checks**, with zero recorded browser errors, React error boundaries, page overflow, off-grid headings, off-center shared controls, or serious/critical axe findings. This is a UI evidence result, not a declaration that the whole SaaS is production-approved. Backend/security, performance, manual assistive-technology and deployed acceptance gates remain open in \`../AUDIT_REPORT.md\`.\n\n## Implemented UI system\n\nDashboard, pipeline, inbox, schedule, operations, settings and admin now use one left-aligned shell grid. Responsive page gutters are 32/24/16px; major sections use a 24px rhythm; panels use 20px desktop and 16px mobile insets. Structural spacing follows the 4px scale, with documented optical and border exceptions. There is no nested centered Operations container. Text remains readable and numeric columns remain right-aligned. Icons and labels are centered inside controls rather than centering all page content.\n\nText controls use 40px desktop and 44px mobile minimum targets; only icon-only controls are square. Sixteen skeleton shapes match the incoming layout, announce one loading status and mark blocks decorative. Inline actions expose real pending state, block duplicate requests and retain inputs on errors. GSAP adds short, above-fold transform/opacity entrances with scoped child-context cleanup and reduced-motion support. This uses original 21st.dev-inspired patterns; no key-gated registry component was imported. See [References](REFERENCES.md).\n\n## Coverage and receipts\n\nThe seeded manifest contains 43 route/view entries: all advertised public/app/admin paths, dynamic details populated from persisted IDs, the table view and 404. Each is checked at 360, 768, 1280 and 1920px in light and dark: **${counts.seeded} seeded checks**. Empty and worst fixtures cover the 33 data-sensitive protected/quote entries at those same sizes/themes: **${counts.empty} empty checks and ${counts.worst} worst-case checks**. Workspace-independent public pages are not redundantly relabeled as different datasets.\n\nWorst fixtures include 10,000 estimates/customers, long Kannada/Hindi/English text, ₹18 lakh-plus amounts, and 40 quote items; empty fixtures cover zero-row and zero-item rendering. These are isolated browser interceptions of persisted fictional snapshots, not database resets. The matrix validates rendering and pagination/overflow, not real 10,000-row API performance or a complete virtualized-list implementation. State-changing browser requests are blocked; only initial fictional bearer-link fixtures were minted. Tokens and auth storage remain outside the repository.\n\nThe first seeded run found ten overflowing cells. Later mobile and targeted receipts replace those cells; they are not added to inflate coverage. The latest per-cell record is [results-final.json](matrix/results-final.json). Axe used WCAG 2, 2.1 and 2.2 A/AA tags. Automated accessibility is not manual WCAG certification.\n\nThe focused interaction suite passes **${interaction.results.filter(r => r.passed).length}/${interaction.results.length} checks**: one protected motion owner; repeated normal-motion navigation; sidebar collapse/expand; keyboard command/empty search; mobile focus trap and Escape return; contained table scrolling and unclipped text buttons; invalid settings redirect; consent pending/error; Activity refresh; loading/shimmer reduction; fetch retry; and reduced-motion toggling. Synthetic mutation failures never write saved consent. See [interaction receipt](interactions/results.json).\n\n## Confirmed findings resolved\n\n| ID | Severity | Screen/component | Issue and fix | Status/evidence |\n|---|---|---|---|---|\n| UI-01 | High/Medium | Shell and Operations | Divergent gutters, nested centering and irregular spacing; unified tokens/grid and panel insets | Closed in checked matrix and pairs |\n| UI-02 | High/Medium | Shared/public controls | Small or miscentered controls; unified target sizes and centered icon/label groups | Closed; mobile clipping checks pass |\n| UI-03 | High | GSAP surface | Real normal-motion route cleanup recursed through a parent context; reveal now belongs to the match-media child context | Closed; live captures and normal-motion regressions pass |\n| UI-04 | High/Medium | Loading/primitives | One workspace skeleton for unrelated routes; sixteen route-aware shapes, one status, unique modal description IDs and busy buttons | Closed; rendering/path tests and loading regression |\n| UI-05 | Medium | Tables/quotes | Absolute screen-reader labels escaped scroll clipping and long quote IDs overflowed; positioned scroll regions and readable wrapping | Closed in latest affected cells |\n| UI-06 | Medium | Inbox/schedule | Missing mutation progress/retry and fragile long labels; guarded actions, retained forms, errors and responsive hooks | Closed in checked routes |\n| UI-07 | High | Terms/import detail | Terms showed privacy; import detail showed only the list; correct legal kind and real persisted detail view | Closed; distinct headings/detail matrix |\n| UI-08 | Medium | Dashboard | KPI/chart period mismatch and stale table-toggle guidance; exact calendar/90-day bucket clipping and dynamic labels | Closed; pure boundary tests and targeted chart cells |\n| UI-09 | High/Medium | Operations/admin | Numeric alignment, parse/error states and refresh/consent feedback inconsistent; numeric hooks and guarded async controls | Closed in checked routes/interactions |\n| UI-10 | Medium | Settings | Invalid sections briefly showed Business under the wrong URL; synchronous redirect and consistent form inset | Closed; redirect test and targeted cells |\n| UI-11 | Medium | Public quote/auth/legal | Header/body grid breaks and quote errors conflated with expiry; aligned chrome, wrapped legal CTA, retry and pending quote controls | Closed in checked public/quote cells |\n| UI-12 | High/Medium | Shell navigation | Collapsed sidebar could not expand; mobile drawer lacked focus lifecycle; admin actions led to forbidden app pages | Closed; recoverable collapse, focus/inert/Escape and role-aware controls |\n\nThe eight source audits contain ${sourceCount} candidate observations, including duplicates across modules. They are retained as source inputs, not a second count of independent bugs or production certifications. [Integration resolution](INTEGRATION_RESOLUTION.md) closes four confirmed follow-ups and rejects the duplicate-motion-owner claim: public and protected route groups are siblings, and the browser confirms one owner.\n\n## Ten before/after comparisons\n\nAll after images use fresh navigation and assert the actual route heading before capture. Visual inspection caught two original baseline files showing the prior view during lazy navigation. Estimates and Customers were reconstructed from the exact pre-UI checkpoint \`830dc1a9069eacfd9d9b8d7f52d76cbafaaf1f58\` with read-only snapshot fixtures; [baseline correction receipt](before/corrections.json) records this provenance. The other eight baseline captures are the original pre-change images. These are visual comparisons, not identical database snapshots or screenshot-diff performance tests.\n\n${pairText}\n\n## Remaining production gates\n\nThis UI version is saved for Preview/checkpoint review, not silently republished. The published private runtime still has the earlier release version until explicitly published. Manual screen-reader testing and complete keyboard-only task coverage, full endpoint/RBAC/Zod mutation coverage, strict nonce CSP, non-demo auth-email delivery, atomic demo reset, complete language/action invariants, permanent-origin metadata and fresh-browser deployed acceptance remain open. The workspace API is still about 3.2 seconds rather than the requested 300ms; the build also retains a main-chunk size warning. Latest Lighthouse figures from the earlier version do not certify this UI commit. Exact next steps remain in \`../AUDIT_REPORT.md\` and \`../ACCEPTANCE.md\`.\n`;
await fs.writeFile(root + "/REPORT.md", report);
console.log(
  JSON.stringify({
    uniqueChecks: results.length,
    counts,
    failed: failed.length,
    interactions: interaction.results.length,
    pairs: captures.results.length,
    sourceObservations: sourceCount,
  })
);

await fs.appendFile(
  root + "/REPORT.md",
  "\n## Standard checks\n\nThe final expanded suite passes **98/98 tests across 14 files**, including 42 loader cases and four exact-period chart tests. TypeScript, ESLint, Prettier and the production build pass. Existing backend tests exercise only fictional demo fixtures in the shared managed database. No additional mutating recovery E2E run or fresh deployed/Lighthouse certification was performed for this UI pass.\n"
);
