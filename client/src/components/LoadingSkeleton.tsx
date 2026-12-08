import type { ReactNode } from "react";
import "./loading-skeleton.css";

export type LoadingVariant =
  | "dashboard"
  | "analytics"
  | "report"
  | "board"
  | "table"
  | "detail"
  | "inbox"
  | "schedule"
  | "settings"
  | "auth"
  | "quote"
  | "campaigns"
  | "landing"
  | "activity"
  | "slots"
  | "legal"
  | "compact";

export function loadingVariantForPath(location: string): LoadingVariant {
  const [path, query] = location.split("?");
  if (path === "/") return "landing";
  if (/^\/(login|signup|forgot-password|reset-password|invite)/.test(path))
    return "auth";
  if (/^\/q\//.test(path)) return "quote";
  if (path === "/privacy" || path === "/terms") return "legal";
  if (/^\/unsubscribe\//.test(path)) return "compact";
  if (!/^\/(app|admin)(\/|$)/.test(path)) return "compact";
  if (path.includes("/settings") || path.includes("/onboarding"))
    return "settings";
  if (path.includes("/inbox")) return "inbox";
  if (path.includes("/schedule")) return "schedule";
  if (path.includes("/analytics")) return "analytics";
  if (path.includes("/reports/")) return "report";
  if (path === "/app/campaigns") return "campaigns";
  if (path.includes("/activity")) return "activity";
  if (path === "/app/estimates")
    return new URLSearchParams(query).get("view") === "table"
      ? "table"
      : "board";
  if (
    /\/(estimates|customers|calls|sequences|imports|organizations)\/[^/]+$/.test(
      path
    )
  )
    return "detail";
  if (path === "/app" || path === "/admin") return "dashboard";
  return "table";
}

function Block({ className = "" }: { className?: string }) {
  return <div className={`skeleton skeleton-block ${className}`} />;
}
function Lines({ count = 3 }: { count?: number }) {
  return (
    <div className="skeleton-lines">
      {Array.from({ length: count }, (_, i) => (
        <Block
          key={i}
          className={i === count - 1 ? "skeleton-line short" : "skeleton-line"}
        />
      ))}
    </div>
  );
}
function Card({
  children,
  className = "",
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`skeleton-panel ${className}`}>
      {children || (
        <>
          <Block className="skeleton-line short" />
          <Block className="skeleton-value" />
          <Block className="skeleton-line medium" />
        </>
      )}
    </div>
  );
}
function Rows({ count = 6 }: { count?: number }) {
  return (
    <div className="skeleton-rows">
      {Array.from({ length: count }, (_, i) => (
        <div className="skeleton-row" key={i}>
          <Block className="skeleton-avatar" />
          <Lines count={2} />
          <Block className="skeleton-line skeleton-row-value" />
        </div>
      ))}
    </div>
  );
}
function SkeletonBody({ variant }: { variant: LoadingVariant }) {
  if (variant === "campaigns")
    return (
      <>
        <div className="skeleton-campaign-grid">
          <Card>
            <Block className="skeleton-line medium" />
            <Block className="skeleton-input" />
            <Block className="skeleton-line short" />
            {Array.from({ length: 3 }, (_, i) => (
              <Block key={i} className="skeleton-campaign-choice" />
            ))}
            <Block className="skeleton-input" />
            <Block className="skeleton-input medium" />
          </Card>
          <Card>
            <Block className="skeleton-line medium" />
            <Block className="skeleton-input" />
            <Rows count={6} />
          </Card>
        </div>
        <Card>
          <Block className="skeleton-line medium" />
          <Rows count={3} />
        </Card>
      </>
    );
  if (variant === "legal")
    return (
      <div className="skeleton-legal">
        <Block className="skeleton-heading" />
        <Lines count={3} />
        <Block className="skeleton-line short" />
        <Lines count={5} />
        <Block className="skeleton-line short" />
        <Lines count={5} />
      </div>
    );
  if (variant === "compact")
    return (
      <Card>
        <Block className="skeleton-avatar" />
        <Lines count={3} />
      </Card>
    );
  if (variant === "slots")
    return (
      <div className="skeleton-slot-list">
        {Array.from({ length: 3 }, (_, i) => (
          <Card key={i}>
            <Lines count={2} />
          </Card>
        ))}
      </div>
    );
  if (variant === "auth")
    return (
      <div className="skeleton-auth">
        <Card>
          <Block className="skeleton-line short" />
          <Block className="skeleton-heading" />
          <Lines count={2} />
          <Block className="skeleton-input" />
          <Block className="skeleton-input" />
          <Block className="skeleton-input" />
          <div className="skeleton-chip-row">
            <Block />
            <Block />
            <Block />
          </div>
        </Card>
        <Card className="skeleton-auth-preview">
          <Block className="skeleton-line short" />
          <Block className="skeleton-value" />
          <Rows count={3} />
        </Card>
      </div>
    );
  if (variant === "landing")
    return (
      <div className="skeleton-hero">
        <div>
          <Block className="skeleton-line short" />
          <Block className="skeleton-headline" />
          <Lines count={3} />
          <Block className="skeleton-input medium" />
        </div>
        <Card>
          <Rows count={4} />
        </Card>
      </div>
    );
  if (variant === "inbox")
    return (
      <div className="skeleton-inbox">
        <Card>
          <Block className="skeleton-input" />
          <Rows count={5} />
        </Card>
        <Card>
          <div className="skeleton-row">
            <Block className="skeleton-avatar" />
            <Lines count={2} />
          </div>
          <Block className="skeleton-message" />
          <Block className="skeleton-message outgoing" />
          <Block className="skeleton-message" />
          <Block className="skeleton-input skeleton-composer" />
        </Card>
        <Card className="skeleton-inbox-context">
          <Block className="skeleton-avatar" />
          <Lines />
          <Rows count={2} />
        </Card>
      </div>
    );
  if (variant === "board")
    return (
      <>
        <div className="skeleton-toolbar">
          <Block className="skeleton-input" />
          <Block className="skeleton-input" />
          <Block className="skeleton-input" />
        </div>
        <div className="skeleton-board">
          {Array.from({ length: 4 }, (_, i) => (
            <div className="skeleton-column" key={i}>
              <Block className="skeleton-line medium" />
              {Array.from({ length: 3 }, (_, j) => (
                <Card key={j}>
                  <Lines count={2} />
                  <Block className="skeleton-value" />
                  <Block className="skeleton-line medium" />
                </Card>
              ))}
            </div>
          ))}
        </div>
      </>
    );
  if (variant === "schedule")
    return (
      <>
        <div className="skeleton-toolbar">
          <Block className="skeleton-input" />
          <Block className="skeleton-input" />
        </div>
        <Card className="skeleton-calendar">
          <div className="skeleton-calendar-head">
            {Array.from({ length: 7 }, (_, i) => (
              <Block className="skeleton-input" key={i} />
            ))}
          </div>
          {Array.from({ length: 3 }, (_, i) => (
            <div className="skeleton-calendar-week" key={i}>
              <Block className="skeleton-avatar" />
              <Block className="skeleton-visit" />
              <Block className="skeleton-visit" />
              <Block className="skeleton-visit" />
            </div>
          ))}
        </Card>
        <Card className="skeleton-agenda">
          <Rows count={5} />
        </Card>
      </>
    );
  if (variant === "settings")
    return (
      <div className="skeleton-settings">
        <Card className="skeleton-settings-nav">
          <Lines count={7} />
        </Card>
        <Card>
          <Block className="skeleton-line medium" />
          <Lines count={2} />
          <div className="skeleton-form-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <div className="skeleton-field" key={i}>
                <Block className="skeleton-line short" />
                <Block className="skeleton-input" />
              </div>
            ))}
          </div>
          <Block className="skeleton-input short" />
        </Card>
      </div>
    );
  if (variant === "detail" || variant === "quote")
    return (
      <div
        className={`skeleton-detail ${variant === "quote" ? "skeleton-quote" : ""}`}
      >
        <Card>
          <Block className="skeleton-line medium" />
          <Rows count={5} />
        </Card>
        <div>
          <Card>
            <Block className="skeleton-avatar" />
            <Lines />
            <Block className="skeleton-input" />
          </Card>
          <Card>
            <Lines />
            <Block className="skeleton-input" />
          </Card>
        </div>
      </div>
    );
  if (variant === "table" || variant === "report" || variant === "activity")
    return (
      <>
        <div className="skeleton-toolbar">
          <Block className="skeleton-input" />
          <Block className="skeleton-input" />
        </div>
        <Card>
          <Block className="skeleton-input" />
          <Rows count={7} />
        </Card>
      </>
    );
  return (
    <>
      <div className="skeleton-metrics">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} />
        ))}
      </div>
      <div className="skeleton-dashboard-grid">
        <Card>
          <Block className="skeleton-line medium" />
          <div className="skeleton-chart">
            {[36, 55, 44, 72, 60, 84, 68, 94].map((height, i) => (
              <Block
                key={i}
                className={`skeleton-bar skeleton-bar-${height}`}
              />
            ))}
          </div>
        </Card>
        <Card>
          <Block className="skeleton-line medium" />
          <Rows count={3} />
        </Card>
      </div>
      <Card>
        <Rows count={3} />
      </Card>
    </>
  );
}

export function LoadingSkeleton({
  variant,
  label = "Loading content",
  className = "",
}: {
  variant?: LoadingVariant;
  label?: string;
  className?: string;
}) {
  const shape =
    variant ||
    loadingVariantForPath(
      typeof window === "undefined"
        ? "/app"
        : window.location.pathname + window.location.search
    );
  return (
    <div
      className={`loading-view loading-${shape} ${className}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-loading-variant={shape}
    >
      <span className="sr-only">{label}</span>
      <div className="skeleton-content" aria-hidden="true">
        <div className="skeleton-page-heading">
          <div>
            <Block className="skeleton-heading" />
            <Block className="skeleton-line medium" />
          </div>
          <Block className="skeleton-input skeleton-heading-action" />
        </div>
        <SkeletonBody variant={shape} />
      </div>
    </div>
  );
}

export function AppShellSkeleton() {
  return (
    <div className="shell-skeleton">
      <aside aria-hidden="true">
        <Block className="skeleton-heading" />
        <Block className="skeleton-input" />
        <Lines count={9} />
        <Card />
      </aside>
      <div className="shell-skeleton-main">
        <div className="shell-skeleton-topbar" aria-hidden="true">
          <Block className="skeleton-line medium" />
          <Block className="skeleton-avatar" />
        </div>
        <LoadingSkeleton label="Loading your workspace" />
      </div>
    </div>
  );
}
