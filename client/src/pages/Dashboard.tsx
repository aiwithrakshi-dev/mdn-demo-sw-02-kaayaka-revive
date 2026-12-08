import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { revenueByPeriod } from "@/lib/revenue-period";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  ArrowUpRight,
  TrendingUp,
  IndianRupee,
  Layers3,
  MessageSquare,
  CalendarDays,
  Plus,
  Sun,
  CircleHelp,
  Check,
  Flame,
  Sparkles,
  Download,
  Printer,
  Table2,
  ShieldCheck,
  CircleCheck,
  Phone,
} from "lucide-react";
import {
  useWorkspace,
  useAuth,
  money,
  date,
  label,
  exportCsv,
  type Estimate,
} from "@/lib/api";
import {
  PageHeader,
  Panel,
  Badge,
  Button,
  Avatar,
  TextLink,
  EmptyState,
  Loading,
  ErrorState,
} from "@/components/primitives";

const closed = ["won", "lost", "expired"];
const DAY_MS = 86400000;
type DashboardPeriod = "month" | "quarter";

function dashboardWindow(period: DashboardPeriod) {
  const now = new Date();
  if (period === "month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const previousStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return { start, end, previousStart, previousEnd: start };
  }
  const start = new Date(now.getTime() - 90 * DAY_MS);
  const previousStart = new Date(start.getTime() - 90 * DAY_MS);
  return { start, end: now, previousStart, previousEnd: start };
}

function isAttributedWinInRange(estimate: Estimate, start: Date, end: Date) {
  const wonAt = new Date(estimate.wonAt || estimate.createdAt);
  return (
    estimate.status === "won" &&
    estimate.attributed &&
    wonAt >= start &&
    wonAt < end
  );
}
export function weeklyRevenue(estimates: Estimate[], weeks = 12) {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const endDay = end.getDay();
  end.setDate(end.getDate() + ((7 - endDay) % 7));
  return Array.from({ length: weeks }, (_, i) => {
    const start = new Date(end);
    start.setDate(start.getDate() - (weeks - i) * 7 + 1);
    start.setHours(0, 0, 0, 0);
    const stop = new Date(start);
    stop.setDate(stop.getDate() + 7);
    const previousStart = new Date(start);
    previousStart.setDate(previousStart.getDate() - weeks * 7);
    const previousEnd = new Date(stop);
    previousEnd.setDate(previousEnd.getDate() - weeks * 7);
    return {
      name: date(start.toISOString()),
      recovered: estimates
        .filter(
          e =>
            e.status === "won" &&
            e.attributed &&
            new Date(e.wonAt || e.createdAt) >= start &&
            new Date(e.wonAt || e.createdAt) < stop
        )
        .reduce((s, e) => s + e.amount, 0),
      previous: estimates
        .filter(
          e =>
            e.status === "won" &&
            e.attributed &&
            new Date(e.wonAt || e.createdAt) >= previousStart &&
            new Date(e.wonAt || e.createdAt) < previousEnd
        )
        .reduce((s, e) => s + e.amount, 0),
    };
  });
}
const chartFormatter = (v: number) =>
  v >= 100000
    ? `₹${(v / 100000).toFixed(1)}L`
    : v >= 1000
      ? `₹${(v / 1000).toFixed(0)}k`
      : `₹${v}`;
function RevenueChart({
  data,
  showPrevious = true,
  previousLabel = "Previous period",
}: {
  data: ReturnType<typeof weeklyRevenue>;
  showPrevious?: boolean;
  previousLabel?: string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={data}
        barGap={3}
        margin={{ top: 12, right: 12, left: 0, bottom: 4 }}
      >
        <CartesianGrid
          stroke="var(--border)"
          strokeDasharray="3 4"
          vertical={false}
        />
        <XAxis
          dataKey="name"
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 12, fill: "var(--ink-2)", fontFamily: "Manrope" }}
          interval="preserveStartEnd"
          minTickGap={20}
          dy={8}
        />
        <YAxis
          tickFormatter={chartFormatter}
          tick={{ fontSize: 12, fill: "var(--ink-2)", fontFamily: "Manrope" }}
          axisLine={false}
          tickLine={false}
          width={53}
          tickCount={4}
        />
        <Tooltip
          formatter={(v: number, name: string) => [
            money(v),
            name === "recovered" ? "Recovered revenue" : previousLabel,
          ]}
          contentStyle={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            fontSize: 12,
            color: "var(--ink)",
          }}
          cursor={{ fill: "var(--surface-2)", opacity: 0.5 }}
        />
        {showPrevious && (
          <Bar
            name="previous"
            dataKey="previous"
            fill="var(--chart-previous)"
            isAnimationActive={false}
            radius={[3, 3, 0, 0]}
            maxBarSize={17}
          />
        )}
        <Bar
          name="recovered"
          dataKey="recovered"
          fill="var(--primary)"
          isAnimationActive={false}
          radius={[3, 3, 0, 0]}
          maxBarSize={18}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
export default function Dashboard() {
  const { data: d, isLoading, isError, error, refetch } = useWorkspace();
  const { data: auth } = useAuth();
  const navigate = useNavigate();
  const [period, setPeriod] = useState<DashboardPeriod>("month");
  const [asTable, setAsTable] = useState(false);
  if (isLoading) {
    return <Loading variant="dashboard" label="Loading dashboard" />;
  }
  if (isError || error || !d) {
    return <ErrorState retry={() => void refetch()} loading={isLoading} />;
  }
  const estimates = d.estimates;
  const wins = estimates.filter(e => e.status === "won" && e.attributed);
  const { start, end, previousStart, previousEnd } = dashboardWindow(period);
  const periodWins = wins.filter(e => isAttributedWinInRange(e, start, end));
  const previousWins = wins.filter(e =>
    isAttributedWinInRange(e, previousStart, previousEnd)
  );
  const recovered = periodWins.reduce((s, e) => s + e.amount, 0);
  const previous = previousWins.reduce((s, e) => s + e.amount, 0);
  const difference = previous
    ? Math.round(((recovered - previous) / previous) * 100)
    : 0;
  const periodLabel = period === "month" ? "This month" : "Last 90 days";
  const comparisonLabel =
    period === "month" ? "Previous month" : "Previous 90 days";
  const chartToggleLabel = asTable ? "Show chart" : "Show as table";
  const pipeline = estimates.filter(e => !closed.includes(e.status));
  const pipelineValue = pipeline.reduce((s, e) => s + e.amount, 0);
  const replies = d.conversations.filter(
    c => c.status === "needs_human" || c.unreadCount > 0
  );
  const upcoming = d.visits.filter(
    v =>
      v.status !== "cancelled" &&
      new Date(v.startsAt) >= new Date() &&
      new Date(v.startsAt) <= new Date(Date.now() + 7 * 86400000)
  );
  const weeks = revenueByPeriod(estimates, {
    start,
    end,
    previousStart,
    previousEnd,
  }).map(row => ({
    name: date(row.startsAt),
    recovered: row.recovered,
    previous: row.previous,
  }));
  const recent = [...wins]
    .sort(
      (a, b) =>
        new Date(b.wonAt || b.createdAt).getTime() -
        new Date(a.wonAt || a.createdAt).getTime()
    )
    .slice(0, 4);
  const hot = pipeline.find(e => e.temperature === "hot");
  const human = d.conversations.find(c => c.status === "needs_human");
  const firstVisit = upcoming[0];
  const name = auth?.user.name.split(" ")[0] || "there";
  const withTouch = estimates.filter(e => e.lastTouchAt);
  const withoutTouch = estimates.filter(e => !e.lastTouchAt);
  const withRate = withTouch.length
    ? Math.round(
        (withTouch.filter(e => e.status === "won").length / withTouch.length) *
          100
      )
    : 0;
  const withoutRate = withoutTouch.length
    ? Math.round(
        (withoutTouch.filter(e => e.status === "won").length /
          withoutTouch.length) *
          100
      )
    : 0;
  return (
    <div className="dashboard">
      <div className="page-heading dashboard-title-row">
        <div className="greeting-heading">
          <div className="dashboard-date">
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "Asia/Kolkata",
            })}
          </div>
          <h1>
            Good{" "}
            {new Date().getHours() < 12
              ? "morning"
              : new Date().getHours() < 17
                ? "afternoon"
                : "evening"}
            , {name}
            <Sun className="greeting-sun" size={25} />
          </h1>
          <p>Here’s how your follow-ups are turning into real work.</p>
        </div>
        <div className="heading-actions">
          <select
            className="filter-select date-picker"
            value={period}
            aria-label="Dashboard period"
            onChange={e => setPeriod(e.target.value as DashboardPeriod)}
          >
            <option value="month">This month</option>
            <option value="quarter">Last 90 days</option>
          </select>
          <Button
            variant="primary"
            onClick={() => navigate("/app/estimates?new=1")}
          >
            <Plus size={15} />
            New estimate
          </Button>
        </div>
      </div>
      <div className="stat-grid">
        <div className="metric-card metric-featured">
          <div className="metric-label">
            Recovered {period === "month" ? "this month" : "in 90 days"}
            <IndianRupee size={17} />
          </div>
          <div className="metric-value money" title={money(recovered)}>
            {money(recovered, true)}
            {difference > 0 && (
              <span
                className="growth-tag"
                title={`Compared with ${comparisonLabel.toLowerCase()}`}
                aria-label={`Up ${difference}% compared with ${comparisonLabel.toLowerCase()}`}
              >
                <TrendingUp size={10} />+{difference}%
              </span>
            )}
          </div>
          <div className="metric-footer">
            <Check size={11} />
            From {periodWins.length} estimates that came back to life
            <CircleHelp size={10} />
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">
            Open pipeline
            <Layers3 />
          </div>
          <div className="metric-value money">{money(pipelineValue, true)}</div>
          <div className="metric-footer">
            <span className="up">{pipeline.length} estimates</span>
            <span>with work still to win</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">
            Replies waiting
            <MessageSquare />
          </div>
          <div className="metric-value replies-metric-value">
            <span className="metric-number">{replies.length}</span>
            <span className="metric-status">
              <Badge tone="orange">Needs attention</Badge>
            </span>
          </div>
          <div className="metric-footer">
            <span className="accent-text">
              {d.conversations.filter(c => c.status === "needs_human").length}{" "}
              need a human
            </span>
            <span>· the rest handled by AI</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">
            Visits this week
            <CalendarDays />
          </div>
          <div className="metric-value">{upcoming.length}</div>
          <div className="metric-footer">
            <span className="up">
              <Sparkles size={10} />
              {upcoming.filter(v => v.bookedBy !== "user").length} booked by AI
            </span>
            <span>or the customer</span>
          </div>
        </div>
      </div>
      <div className="dashboard-middle">
        <Panel
          title="Small follow-ups. Real revenue."
          subtitle={`Recovered revenue, week by week · ${periodLabel}`}
          className="chart-card"
          action={
            <div className="chart-header-right">
              <div className="chart-legend">
                <span>
                  <i />
                  Recovered
                </span>
                <span>
                  <i className="previous" />
                  {comparisonLabel}
                </span>
              </div>
              <button
                className="icon-btn"
                aria-label={chartToggleLabel}
                title={chartToggleLabel}
                onClick={() => setAsTable(v => !v)}
              >
                <Table2 size={14} />
              </button>
            </div>
          }
        >
          {asTable ? (
            <div
              className="table-wrap"
              tabIndex={0}
              role="region"
              aria-label="Scrollable data table"
            >
              <table>
                <thead>
                  <tr>
                    <th>Week</th>
                    <th className="text-right">Recovered</th>
                    <th className="text-right">{comparisonLabel}</th>
                  </tr>
                </thead>
                <tbody>
                  {weeks.map(w => (
                    <tr key={w.name}>
                      <td>{w.name}</td>
                      <td className="text-right money">{money(w.recovered)}</td>
                      <td className="text-right money">{money(w.previous)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="chart-container">
              <RevenueChart data={weeks} previousLabel={comparisonLabel} />
            </div>
          )}
          <div className="chart-bottom">
            <ShieldCheck size={12} />
            Only attributed wins. No guesswork, no double counting.
            <TextLink onClick={() => navigate("/app/analytics")}>
              View analytics
            </TextLink>
          </div>
        </Panel>
        <Panel
          title="A little attention, a lot of potential"
          subtitle="The next best moves for your business"
          className="act-now"
          action={<Badge tone="orange">Act now</Badge>}
        >
          <div className="action-list">
            {human && (
              <div className="action-item">
                <span className="action-icon">
                  <MessageSquare size={15} />
                </span>
                <div className="action-item-text">
                  <strong>{human.customerName} needs a reply</strong>
                  <p>{human.lastMessage?.slice(0, 69)}</p>
                  <TextLink onClick={() => navigate(`/app/inbox/${human.id}`)}>
                    Open conversation
                  </TextLink>
                </div>
              </div>
            )}
            {hot && (
              <div className="action-item">
                <span className="action-icon blue">
                  <Flame size={15} />
                </span>
                <div className="action-item-text">
                  <strong>A warm lead is getting warmer</strong>
                  <p>
                    {hot.customerName} · {hot.title}
                  </p>
                  <TextLink
                    onClick={() => navigate(`/app/estimates/${hot.id}`)}
                  >
                    View estimate
                  </TextLink>
                </div>
                <span className="money">{money(hot.amount, true)}</span>
              </div>
            )}
            {firstVisit && (
              <div className="action-item">
                <span className="action-icon green">
                  <CalendarDays size={15} />
                </span>
                <div className="action-item-text">
                  <strong>A visit is on the calendar</strong>
                  <p>
                    {firstVisit.customerName} ·{" "}
                    {date(firstVisit.startsAt, {
                      day: "numeric",
                      month: "short",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                  <TextLink onClick={() => navigate("/app/schedule")}>
                    View schedule
                  </TextLink>
                </div>
              </div>
            )}
            {!human && !hot && !firstVisit && (
              <EmptyState
                title="You’re all caught up"
                description="New replies and hot estimates will appear here."
                action={
                  <Link to="/app/estimates" className="btn btn-secondary">
                    View estimates
                  </Link>
                }
              />
            )}
          </div>
        </Panel>
      </div>
      <Panel
        title="Your pipeline, at a glance"
        subtitle="Every estimate has a next chapter."
        className="pipeline-strip"
        action={
          <TextLink onClick={() => navigate("/app/estimates")}>
            Open pipeline
          </TextLink>
        }
      >
        <div className="pipeline-stages">
          {["open", "following_up", "replied", "visit_booked", "won"].map(
            status => {
              const list = estimates.filter(e => e.status === status);
              return (
                <button
                  key={status}
                  className={`pipeline-stage stage-${status}`}
                  onClick={() => navigate(`/app/estimates?status=${status}`)}
                >
                  <div>
                    <i />
                    {label(status)}
                    <b>{list.length}</b>
                  </div>
                  <strong
                    className={`money ${status === "won" ? "green" : ""}`}
                  >
                    {money(
                      list.reduce((s, e) => s + e.amount, 0),
                      true
                    )}
                  </strong>
                  <small>
                    {list.length} estimates{" "}
                    {status === "won" ? "won" : "in this stage"}
                  </small>
                </button>
              );
            }
          )}
        </div>
      </Panel>
      <Panel
        title="Good work, won back"
        subtitle="Recently recovered estimates and the follow-up that made a difference."
        className="recent-wins"
        action={
          <TextLink onClick={() => navigate("/app/reports/recovered")}>
            View recovered report
          </TextLink>
        }
      >
        {recent.length ? (
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Scrollable data table"
          >
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Estimate</th>
                  <th>Why it’s recovered</th>
                  <th className="text-right">Recovered</th>
                  <th>Won on</th>
                  <th>
                    <span className="sr-only">Open estimate</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {recent.map(e => (
                  <tr key={e.id}>
                    <td>
                      <Link
                        className="customer-cell"
                        to={`/app/estimates/${e.id}`}
                      >
                        <Avatar name={e.customerName} />
                        <span>
                          <strong>{e.customerName}</strong>
                          <small>{e.area}</small>
                        </span>
                      </Link>
                    </td>
                    <td>
                      <Link to={`/app/estimates/${e.id}`}>{e.title}</Link>
                      <div className="table-subtext">{e.number}</div>
                    </td>
                    <td className="attribution-cell">
                      <span>
                        <CircleCheck size={13} />
                        {e.attributionReason ||
                          "Customer engaged after an automated follow-up"}
                      </span>
                    </td>
                    <td className="text-right">
                      <span className="recovered-amount money">
                        {money(e.amount)}
                      </span>
                    </td>
                    <td className="muted">{date(e.wonAt || e.createdAt)}</td>
                    <td>
                      <Link
                        to={`/app/estimates/${e.id}`}
                        aria-label={`Open ${e.number}`}
                      >
                        <ArrowUpRight size={15} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="Your first recovered win starts here"
            description="Follow up an open estimate. Recovered wins will appear here with a clear reason."
            action={
              <Link to="/app/estimates" className="btn btn-secondary">
                View estimates
              </Link>
            }
          />
        )}
      </Panel>
      <div className="dashboard-insight">
        <Sparkles size={15} />
        <span>
          <strong>Follow-up makes a difference.</strong> Estimates with
          follow-up have a {withRate}% win rate, compared with {withoutRate}%
          without.
        </span>
        <TextLink onClick={() => navigate("/app/sequences")}>
          Explore sequences
        </TextLink>
      </div>
    </div>
  );
}

export function Analytics() {
  const { data: d, isLoading, isError, error, refetch } = useWorkspace();
  const [days, setDays] = useState(90);
  const [showTable, setShowTable] = useState(false);
  const [channelTable, setChannelTable] = useState(false);
  if (isLoading) {
    return <Loading variant="analytics" label="Loading analytics" />;
  }
  if (isError || error || !d) {
    return <ErrorState retry={() => void refetch()} loading={isLoading} />;
  }
  const cutoff = Date.now() - days * 86400000;
  const estimates = d.estimates.filter(
    e => new Date(e.wonAt || e.createdAt).getTime() >= cutoff
  );
  const wins = estimates.filter(e => e.status === "won" && e.attributed);
  const revenue = wins.reduce((s, e) => s + e.amount, 0);
  const chart = weeklyRevenue(estimates, Math.ceil(days / 7));
  const replied = estimates.filter(e => e.lastReplyAt).length;
  const channels = ["whatsapp", "sms", "email", "voice"].map(channel => ({
    name: label(channel),
    count:
      d.conversations.filter(c => c.channel === channel).length +
      (channel === "voice" ? d.calls.length : 0),
  }));
  const owners = Array.from(new Set(estimates.map(e => e.ownerName)))
    .map(name => ({
      name,
      estimates: estimates.filter(e => e.ownerName === name).length,
      won: estimates.filter(e => e.ownerName === name && e.status === "won")
        .length,
      recovered: wins
        .filter(e => e.ownerName === name)
        .reduce((s, e) => s + e.amount, 0),
    }))
    .sort((a, b) => b.recovered - a.recovered);
  const funnel = [
    { name: "Estimates sent", count: estimates.length },
    {
      name: "Following up",
      count: estimates.filter(e => e.lastTouchAt).length,
    },
    { name: "Customer replied", count: replied },
    {
      name: "Visit booked",
      count: d.visits.filter(v => new Date(v.startsAt).getTime() >= cutoff)
        .length,
    },
    { name: "Won", count: estimates.filter(e => e.status === "won").length },
  ];
  return (
    <>
      <PageHeader
        eyebrow="Every rupee has a story"
        title="Know what’s bringing the work back"
        description="A clear view of your follow-ups, conversations and recovered revenue."
      >
        <select
          className="filter-select"
          value={days}
          onChange={e => setDays(Number(e.target.value))}
          aria-label="Analytics period"
        >
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
          <option value={180}>Last 180 days</option>
        </select>
        <Button
          onClick={() =>
            exportCsv(
              "kaayaka-analytics.csv",
              wins.map(e => ({
                estimate: e.number,
                customer: e.customerName,
                amount: e.amount,
                reason: e.attributionReason,
                date: e.wonAt,
              }))
            )
          }
        >
          <Download size={14} />
          Export report
        </Button>
      </PageHeader>
      <div className="stat-grid">
        <div className="metric-card metric-featured">
          <div className="metric-label">
            Recovered revenue
            <IndianRupee size={16} />
          </div>
          <div className="metric-value money">{money(revenue, true)}</div>
          <div className="metric-footer">
            From {wins.length} attributed wins
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">
            Reply rate
            <MessageSquare size={16} />
          </div>
          <div className="metric-value">
            {estimates.length
              ? Math.round((replied / estimates.length) * 100)
              : 0}
            %
          </div>
          <div className="metric-footer">
            {replied} estimates with a customer reply
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">
            Visits booked
            <CalendarDays size={16} />
          </div>
          <div className="metric-value">{funnel[3].count}</div>
          <div className="metric-footer">Site visits in this period</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">
            Overall win rate
            <TrendingUp size={16} />
          </div>
          <div className="metric-value">
            {estimates.length
              ? Math.round((funnel[4].count / estimates.length) * 100)
              : 0}
            %
          </div>
          <div className="metric-footer">
            {funnel[4].count} won of {estimates.length} estimates
          </div>
        </div>
      </div>
      <Panel
        title={`${money(revenue, true)} of quoted work became recovered revenue`}
        subtitle={`Attributed wins over the last ${days} days`}
        action={
          <Button variant="ghost" onClick={() => setShowTable(v => !v)}>
            <Table2 size={14} />
            {showTable ? "Show chart" : "Show as table"}
          </Button>
        }
      >
        {showTable ? (
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Scrollable data table"
          >
            <table>
              <thead>
                <tr>
                  <th>Week</th>
                  <th className="text-right">Recovered revenue</th>
                </tr>
              </thead>
              <tbody>
                {chart.map(w => (
                  <tr key={w.name}>
                    <td>{w.name}</td>
                    <td className="text-right money">{money(w.recovered)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="chart-container analytics-chart">
            <RevenueChart data={chart} showPrevious={false} />
          </div>
        )}
      </Panel>
      <div className="analytics-grid">
        <Panel
          title="From a quote to a job"
          subtitle="How customers move through your pipeline"
        >
          <div className="funnel-list">
            {funnel.map((f, i) => (
              <div key={f.name}>
                <span>{f.name}</span>
                <strong>{f.count}</strong>
                <div>
                  <i
                    style={{
                      width: `${Math.max(2, (f.count / Math.max(funnel[0].count, 1)) * 100)}%`,
                      background: i === 4 ? "var(--money)" : "var(--primary)",
                      opacity: 0.35 + i * 0.14,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Panel>
        <Panel
          title="Conversations happen across channels"
          subtitle="Conversation records by channel, including voice calls"
          action={
            <button
              className="icon-btn"
              aria-label={
                channelTable ? "Show channel chart" : "Show channels as table"
              }
              title={
                channelTable ? "Show channel chart" : "Show channels as table"
              }
              onClick={() => setChannelTable(v => !v)}
            >
              <Table2 size={14} />
            </button>
          }
        >
          {channelTable ? (
            <div
              className="table-wrap"
              tabIndex={0}
              role="region"
              aria-label="Scrollable data table"
            >
              <table>
                <thead>
                  <tr>
                    <th>Channel</th>
                    <th className="text-right">Records</th>
                  </tr>
                </thead>
                <tbody>
                  {channels.map(c => (
                    <tr key={c.name}>
                      <td>{c.name}</td>
                      <td className="text-right">{c.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="channel-list">
              {channels.map((c, i) => (
                <div key={c.name}>
                  <span className={`channel-icon channel-${i}`}>
                    {i === 3 ? (
                      <Phone size={16} />
                    ) : (
                      <MessageSquare size={16} />
                    )}
                  </span>
                  <span>
                    <strong>{c.name}</strong>
                    <div className="channel-bar">
                      <i
                        style={{
                          width: `${(c.count / Math.max(...channels.map(c => c.count), 1)) * 100}%`,
                        }}
                      />
                    </div>
                  </span>
                  <b>{c.count}</b>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
      <Panel
        title="The people bringing the work back"
        subtitle="Rep performance based on this period’s estimate records"
      >
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable data table"
        >
          <table>
            <thead>
              <tr>
                <th>Team member</th>
                <th className="text-right">Estimates</th>
                <th className="text-right">Won</th>
                <th className="text-right">Recovered revenue</th>
              </tr>
            </thead>
            <tbody>
              {owners.map(o => (
                <tr key={o.name}>
                  <td>
                    <div className="customer-cell">
                      <Avatar name={o.name} />
                      <strong>{o.name}</strong>
                    </div>
                  </td>
                  <td className="text-right">{o.estimates}</td>
                  <td className="text-right">{o.won}</td>
                  <td className="text-right money green">
                    <strong>{money(o.recovered)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <p className="analytics-note">
        <ShieldCheck size={14} />
        Revenue counts only when an automated touch was followed by customer
        engagement and a win inside your attribution window.{" "}
        <Link to="/app/settings/attribution">
          Review attribution rules
          <ArrowUpRight size={12} />
        </Link>
      </p>
    </>
  );
}

export function RecoveredReport() {
  const { data: d, isLoading, isError, error, refetch } = useWorkspace();
  const { data: auth } = useAuth();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  if (isLoading) {
    return <Loading variant="report" label="Loading recovered report" />;
  }
  if (isError || error || !d) {
    return <ErrorState retry={() => void refetch()} loading={isLoading} />;
  }
  const wins = d.estimates.filter(
    e =>
      e.status === "won" &&
      e.attributed &&
      (e.wonAt || e.createdAt).startsWith(month)
  );
  const total = wins.reduce((s, e) => s + e.amount, 0);
  return (
    <>
      <PageHeader
        eyebrow={auth?.org.name}
        title="Recovered revenue report"
        description="Every recovered win, with a clear explanation of why it counts."
      >
        <input
          className="filter-select"
          type="month"
          aria-label="Report month"
          value={month}
          onChange={e => setMonth(e.target.value)}
        />
        <Button onClick={() => window.print()}>
          <Printer size={15} />
          Print report
        </Button>
        <Button
          onClick={() =>
            exportCsv(
              `recovered-${month}.csv`,
              wins.map(e => ({
                Estimate: e.number,
                Customer: e.customerName,
                Amount: e.amount,
                Reason: e.attributionReason,
                Won: e.wonAt,
              }))
            )
          }
        >
          <Download size={15} />
          Export CSV
        </Button>
      </PageHeader>
      <div className="report-summary">
        <div>
          <span className="eyebrow">
            Recovered in{" "}
            {new Date(`${month}-15`).toLocaleDateString("en-IN", {
              month: "long",
              year: "numeric",
            })}
          </span>
          <h2 className="money green">{money(total)}</h2>
          <p>{wins.length} estimates recovered by respectful follow-up.</p>
        </div>
        <ShieldCheck size={44} />
      </div>
      <Panel
        title="Attributed wins"
        subtitle="These totals match your dashboard and analytics for the same period."
      >
        {wins.length ? (
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Scrollable data table"
          >
            <table>
              <thead>
                <tr>
                  <th>Estimate</th>
                  <th>Customer</th>
                  <th>Attribution reason</th>
                  <th>Won on</th>
                  <th className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {wins.map(e => (
                  <tr key={e.id}>
                    <td>
                      <Link to={`/app/estimates/${e.id}`} className="green">
                        {e.number}
                      </Link>
                    </td>
                    <td>{e.customerName}</td>
                    <td>
                      {e.attributionReason ||
                        "Customer engaged after an automated touch"}
                    </td>
                    <td>{date(e.wonAt)}</td>
                    <td className="text-right money">
                      <strong>{money(e.amount)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4}>
                    <strong>Total recovered revenue</strong>
                  </td>
                  <td className="text-right money green">
                    <strong>{money(total)}</strong>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No recovered wins in this month"
            description="Pick another month or follow up your open estimates."
          />
        )}
      </Panel>
    </>
  );
}
