import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  AppShellSkeleton,
  LoadingSkeleton,
  loadingVariantForPath,
  type LoadingVariant,
} from "./LoadingSkeleton";

const variants: LoadingVariant[] = [
  "dashboard",
  "analytics",
  "report",
  "board",
  "table",
  "detail",
  "inbox",
  "schedule",
  "settings",
  "auth",
  "quote",
  "landing",
  "campaigns",
  "activity",
  "slots",
  "legal",
  "compact",
];
describe("Content-shaped loading", () => {
  it.each(variants)(
    "renders the %s shape with one accessible status",
    variant => {
      const html = renderToStaticMarkup(
        createElement(LoadingSkeleton, { variant, label: "Loading this view" })
      );
      expect(html).toContain(`data-loading-variant="${variant}"`);
      expect(html.match(/role="status"/g)).toHaveLength(1);
      expect(html).toContain('aria-live="polite"');
      expect(html).toContain('aria-busy="true"');
      expect(html).toContain('aria-hidden="true"');
      expect(html).toContain("Loading this view");
    }
  );
  it.each([
    ["/", "landing"],
    ["/login", "auth"],
    ["/signup", "auth"],
    ["/forgot-password", "auth"],
    ["/reset-password/token", "auth"],
    ["/invite/token", "auth"],
    ["/q/token", "quote"],
    ["/privacy", "legal"],
    ["/terms", "legal"],
    ["/404", "compact"],
    ["/not-a-page", "compact"],
    ["/unsubscribe/token", "compact"],
    ["/app", "dashboard"],
    ["/app/analytics", "analytics"],
    ["/app/reports/recovered", "report"],
    ["/app/estimates", "board"],
    ["/app/estimates?view=table", "table"],
    ["/app/estimates/id", "detail"],
    ["/app/imports/id", "detail"],
    ["/app/inbox/id", "inbox"],
    ["/app/schedule", "schedule"],
    ["/app/settings/business", "settings"],
    ["/app/activity", "activity"],
    ["/app/campaigns", "campaigns"],
    ["/admin/users", "table"],
    ["/admin/organizations/id", "detail"],
  ])("maps %s to the %s skeleton", (path, variant) =>
    expect(loadingVariantForPath(path)).toBe(variant)
  );
  it("matches the Campaigns builder, preview and results composition", () => {
    const html = renderToStaticMarkup(
      createElement(LoadingSkeleton, { variant: "campaigns" })
    );
    expect(html).toContain("skeleton-campaign-grid");
    expect(html.match(/skeleton-campaign-choice/g)).toHaveLength(3);
    expect(html.match(/class="skeleton-panel /g)).toHaveLength(3);
  });
  it("retains one status announcement in the full shell skeleton", () => {
    const html = renderToStaticMarkup(createElement(AppShellSkeleton));
    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(html).toContain("Loading your workspace");
    expect(html).toContain("shell-skeleton-topbar");
  });
});
