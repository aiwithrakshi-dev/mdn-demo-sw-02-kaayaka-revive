import {
  cloneElement,
  isValidElement,
  useId,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Navigate,
  NavLink,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import Papa from "papaparse";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  Download,
  FileText,
  Headphones,
  Link2,
  Mail,
  Phone,
  Play,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  UserPlus,
  X,
  Zap,
} from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Loading,
  Modal,
  PageHeader,
  Panel,
  Pagination,
  SearchInput,
  Status,
} from "@/components/primitives";
import {
  api,
  date,
  exportCsv,
  label,
  money,
  useActions,
  useAuth,
  useWorkspace,
  type Activity,
  type Campaign,
  type Connector,
  type ImportRecord,
  type Sequence,
  type SequenceStep,
  type TeamMember,
} from "@/lib/api";
import "./operations.css";
import "./campaigns.css";

const PAGE_SIZE = 12;
const CHANNELS = ["whatsapp", "sms", "email", "voice"];
const SETTINGS_TABS = [
  "business",
  "sending",
  "attribution",
  "connectors",
  "team",
  "account",
  "data",
];
const SKILL_PATHS = [
  "website-dev-ux-product/skills/ux-inputs-and-forms",
  "website-dev-ux-product/skills/ux-selection-controls",
  "website-dev-ux-product/skills/ux-search",
  "website-dev-ux-product/skills/ux-empty-states",
  "website-dev-ux-product/skills/ux-loaders-and-progress",
  "website-dev-ux-product/skills/ux-error-recovery",
  "website-dev-ux-product/skills/ux-notifications-and-toasts",
  "website-dev-ux-product/skills/ux-activity-feed",
  "website-dev-ux-product/skills/ux-settings",
  "website-dev-ux-product/skills/ux-onboarding",
  "website-dev-emil-motion/skills/emil-design-eng",
];

type FormValues = Record<string, string | boolean | number>;
type ParsedImport = {
  rows: Record<string, string>[];
  fields: string[];
  filename: string;
};

function safeDate(value?: string) {
  return value
    ? date(value, { day: "numeric", month: "short", year: "numeric" })
    : "—";
}
function getSetting(
  settings: Record<string, Record<string, unknown>>,
  section: string,
  key: string,
  fallback = ""
) {
  const value = settings?.[section]?.[key];
  return value === undefined || value === null ? fallback : String(value);
}
function toNumber(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}
function toneForStatus(
  status = ""
): "blue" | "green" | "orange" | "neutral" | "red" {
  if (
    ["won", "done", "connected_simulated", "completed", "active"].includes(
      status
    )
  )
    return "green";
  if (["replied", "needs_human", "failed", "error"].includes(status))
    return "orange";
  if (["lost", "opted_out", "disconnected"].includes(status)) return "red";
  if (["following_up", "visit_booked", "importing", "ready"].includes(status))
    return "blue";
  return "neutral";
}
function safeError(error: unknown) {
  return error instanceof Error ? error.message : "Please try again.";
}
function formatRelative(value?: string) {
  if (!value) return "—";
  const diff = Math.max(0, Date.now() - new Date(value).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function Field({
  label: fieldLabel,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  const id = useId();
  const control = isValidElement<{ id?: string; "aria-describedby"?: string }>(
    children
  )
    ? cloneElement(children, {
        id,
        "aria-describedby": hint ? `${id}-hint` : undefined,
      })
    : children;
  return (
    <div className="field">
      <label htmlFor={id}>{fieldLabel}</label>
      {control}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}
function SelectField({
  label: fieldLabel,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <Field label={fieldLabel}>
      <select value={value} onChange={e => onChange(e.target.value)}>
        {options.map(option => (
          <option value={option} key={option}>
            {label(option)}
          </option>
        ))}
      </select>
    </Field>
  );
}
function SectionTabs({
  items,
  active,
  onChange,
}: {
  items: string[];
  active: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="tabs ops-tabs" role="tablist">
      {items.map(item => (
        <button
          key={item}
          role="tab"
          aria-selected={active === item}
          className={active === item ? "active" : ""}
          onClick={() => onChange(item)}
        >
          {label(item)}
        </button>
      ))}
    </div>
  );
}
function InlineNotice({
  kind = "info",
  children,
}: {
  kind?: "info" | "error" | "success";
  children: ReactNode;
}) {
  return (
    <div
      className={`ops-notice ops-notice-${kind}`}
      role={kind === "error" ? "alert" : "status"}
    >
      {kind === "error" ? (
        <X size={15} />
      ) : kind === "success" ? (
        <Check size={15} />
      ) : (
        <Sparkles size={15} />
      )}
      {children}
    </div>
  );
}
function BackLink({
  children = "Back to operations",
  onClick,
}: {
  children?: ReactNode;
  onClick?: () => void;
}) {
  const navigate = useNavigate();
  return (
    <button className="ops-back" onClick={onClick || (() => navigate("/app"))}>
      <ArrowLeft size={15} />
      {children}
    </button>
  );
}
function EmptyOrTable({
  emptyTitle,
  emptyDescription,
  action,
  children,
  isEmpty,
}: {
  emptyTitle: string;
  emptyDescription: string;
  action?: ReactNode;
  children: ReactNode;
  isEmpty: boolean;
}) {
  return isEmpty ? (
    <EmptyState
      title={emptyTitle}
      description={emptyDescription}
      action={action}
    />
  ) : (
    <div
      className="table-wrap"
      tabIndex={0}
      role="region"
      aria-label="Scrollable data table"
    >
      {children}
    </div>
  );
}
function OpsMetric({
  label: metricLabel,
  value,
  helper,
  moneyValue = false,
}: {
  label: string;
  value: ReactNode;
  helper?: string;
  moneyValue?: boolean;
}) {
  return (
    <div className="metric-card ops-metric">
      <span>{metricLabel}</span>
      <strong className={moneyValue ? "money" : ""}>{value}</strong>
      {helper && <small>{helper}</small>}
    </div>
  );
}

function Customers() {
  const { data: workspace, isLoading, isError, refetch } = useWorkspace();
  const actions = useActions();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    area: "",
    language: "en",
  });
  if (isLoading) return <Loading variant="table" label="Loading customers" />;
  if (isError || !workspace) return <ErrorState retry={refetch} />;
  const q = query.trim().toLowerCase();
  const customers = workspace.customers.filter(customer =>
    [customer.name, customer.phone, customer.email, customer.area]
      .join(" ")
      .toLowerCase()
      .includes(q)
  );
  const pageRows = customers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const set = (key: keyof typeof form, value: string) =>
    setForm(current => ({ ...current, [key]: value }));
  const addCustomer = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || !form.phone.trim()) return;
    setSaving(true);
    try {
      await actions("/customers", "POST", form, "Customer added");
      setOpen(false);
      setForm({ name: "", phone: "", email: "", area: "", language: "en" });
    } catch {
      /* toast is handled by useActions */
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <PageHeader
        eyebrow="Operations / customers"
        title="Customers"
        description="Keep every conversation and estimate attached to the right person."
      >
        <Button variant="primary" onClick={() => setOpen(true)}>
          <Plus size={16} />
          Add customer
        </Button>
      </PageHeader>
      <div className="stat-grid">
        <OpsMetric
          label="Total customers"
          value={workspace.customers.length.toLocaleString("en-IN")}
          helper="Across all sources"
        />
        <OpsMetric
          label="Opted out"
          value={workspace.customers.filter(c => c.optedOut).length}
          helper="Never message these customers"
        />
        <OpsMetric
          label="Active service"
          value={workspace.customers.filter(c => c.lastServiceAt).length}
          helper="Have a recent service record"
        />
      </div>
      <Panel
        title="Customer directory"
        subtitle={`${customers.length.toLocaleString("en-IN")} matching records`}
        action={
          <div className="toolbar">
            <SearchInput
              value={query}
              onChange={v => {
                setQuery(v);
                setPage(1);
              }}
              placeholder="Search name, phone, area…"
            />
            <Button
              variant="ghost"
              onClick={() =>
                exportCsv(
                  "kaayaka-customers.csv",
                  customers.map(c => ({
                    name: c.name,
                    phone: c.phone,
                    email: c.email,
                    area: c.area,
                    language: c.language,
                    optedOut: c.optedOut,
                  }))
                )
              }
            >
              <Download size={15} />
              Export
            </Button>
          </div>
        }
      >
        <EmptyOrTable
          isEmpty={!customers.length}
          emptyTitle={
            query
              ? "No customers match that search"
              : "Your customer directory is ready"
          }
          emptyDescription={
            query
              ? "Try a name, phone number, or area."
              : "Add a customer or import estimates to start building your directory."
          }
          action={
            <Button
              variant="primary"
              onClick={() => (query ? setQuery("") : setOpen(true))}
            >
              {query ? "Clear search" : "Add customer"}
            </Button>
          }
        >
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Area</th>
                <th>Language</th>
                <th>Source</th>
                <th>Last service</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pageRows.map(customer => (
                <tr
                  key={customer.id}
                  onClick={() => navigate(`/app/customers/${customer.id}`)}
                  className="ops-click-row"
                >
                  <td>
                    <div className="person-cell">
                      <Avatar name={customer.name} />
                      <div>
                        <strong>{customer.name}</strong>
                        <small>
                          {customer.phone}
                          {customer.email ? ` · ${customer.email}` : ""}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>{customer.area || "—"}</td>
                  <td>
                    <Badge tone="neutral">
                      {customer.language.toUpperCase()}
                    </Badge>
                  </td>
                  <td>{label(customer.source)}</td>
                  <td>{safeDate(customer.lastServiceAt)}</td>
                  <td>
                    {customer.optedOut ? (
                      <Badge tone="red">Opted out</Badge>
                    ) : (
                      <Badge tone="green">Reachable</Badge>
                    )}
                  </td>
                  <td>
                    <ArrowRight size={15} className="row-arrow" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </EmptyOrTable>
        {!!customers.length && (
          <Pagination
            page={page}
            total={customers.length}
            pageSize={PAGE_SIZE}
            onChange={setPage}
          />
        )}
      </Panel>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add customer"
        description="Only collect what your team needs to follow up well."
      >
        <form className="form-grid ops-form" onSubmit={addCustomer}>
          <Field label="Full name *">
            <input
              autoFocus
              value={form.name}
              onChange={e => set("name", e.target.value)}
              placeholder="e.g. Nandini Rao"
              required
            />
          </Field>
          <Field
            label="Phone number *"
            hint="Used to match imports and send approved follow-ups."
          >
            <input
              type="tel"
              value={form.phone}
              onChange={e => set("phone", e.target.value)}
              placeholder="+91 90000 10001"
              required
            />
          </Field>
          <Field label="Email (optional)">
            <input
              type="email"
              value={form.email}
              onChange={e => set("email", e.target.value)}
              placeholder="nandini@example.demo"
            />
          </Field>
          <Field label="Area (optional)">
            <input
              value={form.area}
              onChange={e => set("area", e.target.value)}
              placeholder="Indiranagar"
            />
          </Field>
          <SelectField
            label="Preferred language"
            value={form.language}
            onChange={v => set("language", v)}
            options={["en", "kn", "hi"]}
          />
          <div className="modal-actions">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Add customer
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

function CustomerDetail({ id }: { id?: string }) {
  const { data: workspace, isLoading, isError, refetch } = useWorkspace();
  const actions = useActions();
  const navigate = useNavigate();
  const [consentBusy, setConsentBusy] = useState(false);
  const [consentError, setConsentError] = useState("");
  const customer = workspace?.customers.find(c => c.id === id);
  if (isLoading)
    return <Loading variant="detail" label="Loading customer details" />;
  if (isError || !workspace) return <ErrorState retry={refetch} />;
  if (!customer)
    return (
      <EmptyState
        title="Customer not found"
        description="This customer may have moved or no longer belongs to this workspace."
        action={
          <Button onClick={() => navigate("/app/customers")}>
            Back to customers
          </Button>
        }
      />
    );
  const estimates = workspace.estimates.filter(
    e => e.customerId === customer.id
  );
  const visits = workspace.visits.filter(v => v.customerId === customer.id);
  const toggleConsent = async () => {
    if (consentBusy) return;
    setConsentBusy(true);
    setConsentError("");
    try {
      await actions(
        `/customers/${customer.id}`,
        "PATCH",
        { optedOut: !customer.optedOut },
        customer.optedOut
          ? "Customer can receive follow-ups again"
          : "Customer opted out"
      );
    } catch (error) {
      setConsentError(`Could not update consent: ${safeError(error)}`);
    } finally {
      setConsentBusy(false);
    }
  };
  return (
    <>
      <BackLink onClick={() => navigate("/app/customers")}>Customers</BackLink>
      <PageHeader
        eyebrow="Customer profile"
        title={customer.name}
        description={`${customer.phone}${customer.area ? ` · ${customer.area}` : ""}`}
      >
        <Button
          variant={customer.optedOut ? "primary" : "secondary"}
          onClick={toggleConsent}
          loading={consentBusy}
          disabled={consentBusy}
        >
          {customer.optedOut ? "Allow follow-ups" : "Opt out follow-ups"}
        </Button>
      </PageHeader>
      {consentError && (
        <p className="inline-action-error" role="alert">
          {consentError}
        </p>
      )}
      <div className="ops-detail-grid">
        <Panel title="Contact details">
          <div className="ops-profile">
            <Avatar name={customer.name} className="ops-profile-avatar" />
            <div>
              <h3>{customer.name}</h3>
              <p>{customer.email || "No email saved"}</p>
              <div className="ops-meta">
                <Badge tone="neutral">{customer.language.toUpperCase()}</Badge>
                <span>{label(customer.source)} source</span>
                {customer.optedOut && <Badge tone="red">Opted out</Badge>}
              </div>
            </div>
          </div>
          <div className="ops-detail-list">
            <div>
              <span>Phone</span>
              <strong>{customer.phone}</strong>
            </div>
            <div>
              <span>Area</span>
              <strong>{customer.area || "Not provided"}</strong>
            </div>
            <div>
              <span>Last service</span>
              <strong>{safeDate(customer.lastServiceAt)}</strong>
            </div>
          </div>
        </Panel>
        <Panel
          title="Open estimates"
          subtitle={`${estimates.length} linked estimates`}
        >
          <div className="ops-mini-list">
            {estimates.length ? (
              estimates.map(estimate => (
                <button
                  key={estimate.id}
                  className="ops-mini-row"
                  onClick={() => navigate(`/app/estimates/${estimate.id}`)}
                >
                  <span>
                    <strong>{estimate.title}</strong>
                    <small>
                      {estimate.number} · {safeDate(estimate.createdAt)}
                    </small>
                  </span>
                  <span>
                    <b className="money">{money(estimate.amount)}</b>
                    <Status status={estimate.status} />
                  </span>
                </button>
              ))
            ) : (
              <EmptyState
                title="No estimates yet"
                description="Linked estimates will appear here."
              />
            )}
          </div>
        </Panel>
      </div>
      <Panel title="Visits and follow-up history">
        <div className="ops-timeline">
          {[
            ...visits.map(v => ({
              id: v.id,
              title: `${label(v.type)} booked`,
              detail: `${v.crewName} · ${safeDate(v.startsAt)}`,
              at: v.startsAt,
            })),
            ...workspace.activity
              .filter(a =>
                a.detail.toLowerCase().includes(customer.name.toLowerCase())
              )
              .map(a => ({
                id: a.id,
                title: a.action,
                detail: a.detail,
                at: a.createdAt,
              })),
          ]
            .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
            .slice(0, 12)
            .map(item => (
              <div className="ops-timeline-item" key={item.id}>
                <span className="ops-timeline-dot" />
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.detail}</p>
                </div>
                <time>{formatRelative(item.at)}</time>
              </div>
            ))}
          {!visits.length && (
            <p className="muted">
              No visits or customer-specific activity yet.
            </p>
          )}
        </div>
      </Panel>
    </>
  );
}

function Calls() {
  const { data: workspace, isLoading, isError, refetch } = useWorkspace();
  const actions = useActions();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    kind: "missed",
    estimateId: "",
    scenario: "interested",
  });
  if (isLoading) return <Loading variant="table" label="Loading calls" />;
  if (isError || !workspace) return <ErrorState retry={refetch} />;
  const q = query.toLowerCase().trim();
  const calls = workspace.calls.filter(
    call =>
      (kind === "all" || call.kind === kind) &&
      [call.customerName, call.summary, call.outcome]
        .join(" ")
        .toLowerCase()
        .includes(q)
  );
  const pageRows = calls.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const simulate = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await actions(
        "/calls/simulate",
        "POST",
        { ...form, estimateId: form.estimateId || undefined },
        form.kind === "missed"
          ? "Missed call simulated"
          : "Voice call simulated"
      );
      setOpen(false);
    } catch {
      /* handled */
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <PageHeader
        eyebrow="Operations / calls"
        title="Calls"
        description="Review missed calls, AI follow-ups, and outcomes in one place."
      >
        <Button variant="primary" onClick={() => setOpen(true)}>
          <Phone size={16} />
          Simulate a call
        </Button>
      </PageHeader>
      <div className="stat-grid">
        <OpsMetric
          label="Total calls"
          value={workspace.calls.length}
          helper="Last 180 days"
        />
        <OpsMetric
          label="Needs follow-up"
          value={
            workspace.calls.filter(c =>
              ["callback_requested", "interested"].includes(c.outcome)
            ).length
          }
          helper="Interested or requested a callback"
        />
        <OpsMetric
          label="Booked visits"
          value={
            workspace.calls.filter(c => c.outcome === "visit_booked").length
          }
          helper="From call conversations"
        />
      </div>
      <Panel
        title="Call log"
        subtitle={`${calls.length} matching calls`}
        action={
          <div className="toolbar">
            <SearchInput
              value={query}
              onChange={v => {
                setQuery(v);
                setPage(1);
              }}
              placeholder="Search caller or outcome…"
            />
            <select
              className="ops-toolbar-select"
              aria-label="Filter call type"
              value={kind}
              onChange={e => {
                setKind(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All call types</option>
              <option value="missed">Missed</option>
              <option value="ai_follow_up">AI follow-up</option>
              <option value="answered_by_staff">Answered by staff</option>
            </select>
          </div>
        }
      >
        <EmptyOrTable
          isEmpty={!calls.length}
          emptyTitle="No calls match these filters"
          emptyDescription="Try another search or simulate a call to exercise the workflow."
          action={
            <Button
              onClick={() => {
                setQuery("");
                setKind("all");
              }}
            >
              Clear filters
            </Button>
          }
        >
          <table>
            <thead>
              <tr>
                <th>Caller</th>
                <th>Type</th>
                <th>Outcome</th>
                <th>Duration</th>
                <th>When</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pageRows.map(call => (
                <tr
                  className="ops-click-row"
                  key={call.id}
                  onClick={() => navigate(`/app/calls/${call.id}`)}
                >
                  <td>
                    <div className="person-cell">
                      <Avatar name={call.customerName} />
                      <strong>{call.customerName}</strong>
                    </div>
                  </td>
                  <td>
                    <span className="ops-channel">
                      <Phone size={14} />
                      {label(call.kind)}
                    </span>
                  </td>
                  <td>
                    <Badge tone={toneForStatus(call.outcome)}>
                      {label(call.outcome)}
                    </Badge>
                  </td>
                  <td>
                    {call.duration ? `${Math.round(call.duration / 60)}m` : "—"}
                  </td>
                  <td>{formatRelative(call.createdAt)}</td>
                  <td>
                    <ArrowRight size={15} className="row-arrow" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </EmptyOrTable>
        {!!calls.length && (
          <Pagination
            page={page}
            total={calls.length}
            pageSize={PAGE_SIZE}
            onChange={setPage}
          />
        )}
      </Panel>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Simulate a call"
        description="Use a deterministic scenario to test the missed-call and voice workflows."
      >
        <form className="form-grid ops-form" onSubmit={simulate}>
          <SelectField
            label="Call type"
            value={form.kind}
            onChange={v => setForm(f => ({ ...f, kind: v }))}
            options={["missed", "voice"]}
          />
          {form.kind === "voice" && (
            <SelectField
              label="Scenario"
              value={form.scenario}
              onChange={v => setForm(f => ({ ...f, scenario: v }))}
              options={[
                "interested",
                "book_visit",
                "price_objection",
                "timing_later",
                "not_interested",
                "no_answer",
              ]}
            />
          )}
          <SelectField
            label="Estimate (optional)"
            value={form.estimateId}
            onChange={v => setForm(f => ({ ...f, estimateId: v }))}
            options={["", ...workspace.estimates.slice(0, 40).map(e => e.id)]}
          />
          <small className="ops-select-hint">
            {form.estimateId
              ? workspace.estimates.find(e => e.id === form.estimateId)?.title
              : "No estimate selected"}
          </small>
          <div className="modal-actions">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              <Play size={15} />
              Run simulation
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

function CallDetail({ id }: { id?: string }) {
  const { data: workspace, isLoading, isError, refetch } = useWorkspace();
  const navigate = useNavigate();
  const call = workspace?.calls.find(c => c.id === id);
  if (isLoading)
    return <Loading variant="detail" label="Loading call details" />;
  if (isError || !workspace) return <ErrorState retry={refetch} />;
  if (!call)
    return (
      <EmptyState
        title="Call not found"
        description="This call may no longer be in the workspace."
        action={
          <Button onClick={() => navigate("/app/calls")}>Back to calls</Button>
        }
      />
    );
  const customerId =
    call.customerId ||
    workspace.estimates.find(e => e.id === call.estimateId)?.customerId;
  return (
    <>
      <BackLink onClick={() => navigate("/app/calls")}>Calls</BackLink>
      <PageHeader
        eyebrow="Call detail"
        title={call.customerName}
        description={`${label(call.kind)} · ${safeDate(call.createdAt)}`}
      >
        <Badge tone={toneForStatus(call.outcome)}>{label(call.outcome)}</Badge>
      </PageHeader>
      <div className="ops-detail-grid">
        <Panel title="Call summary">
          <div className="ops-call-summary">
            <div className="ops-call-icon">
              <Headphones size={22} />
            </div>
            <div>
              <strong>{call.summary || "No summary recorded."}</strong>
              <p>
                {call.duration
                  ? `${Math.round(call.duration / 60)} minutes`
                  : "No duration recorded"}{" "}
                · {call.direction || "Inbound"}
              </p>
            </div>
          </div>
          <div className="ops-detail-list">
            <div>
              <span>Customer</span>
              {customerId ? (
                <button
                  className="text-link"
                  onClick={() => navigate(`/app/customers/${customerId}`)}
                >
                  {call.customerName}
                  <ArrowRight size={14} />
                </button>
              ) : (
                <strong>{call.customerName}</strong>
              )}
            </div>
            <div>
              <span>Estimate</span>
              <strong>{call.estimateId || "Not linked"}</strong>
            </div>
          </div>
        </Panel>
        <Panel title="Transcript" subtitle="Simulated channel transcript">
          <div className="ops-transcript">
            {call.turns?.length ? (
              call.turns.map((turn, index) => (
                <div
                  className={`ops-turn ops-turn-${turn.speaker}`}
                  key={`${call.id}-${index}`}
                >
                  <span>{label(turn.speaker)}</span>
                  <p>{turn.text}</p>
                </div>
              ))
            ) : (
              <EmptyState
                title="No transcript yet"
                description="A voice simulation will add the conversation turns here."
              />
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}

function SequenceCard({
  sequence,
  onOpen,
  onToggle,
  toggleBusy,
}: {
  sequence: Sequence;
  onOpen: () => void;
  onToggle: () => void;
  toggleBusy?: boolean;
}) {
  return (
    <article className="ops-sequence-card">
      <div className="ops-sequence-top">
        <div className="ops-sequence-icon">
          <Zap size={17} />
        </div>
        <div>
          <h3>{sequence.name}</h3>
          <p>{label(sequence.purpose)}</p>
        </div>
        <button
          className={`ops-switch ${sequence.active ? "on" : ""}`}
          aria-label={`${sequence.active ? "Pause" : "Activate"} ${sequence.name}`}
          aria-pressed={sequence.active}
          onClick={onToggle}
          disabled={toggleBusy}
          aria-busy={toggleBusy || undefined}
        >
          <span />
        </button>
      </div>
      <div className="ops-sequence-stats">
        <div>
          <strong>{sequence.enrolled.toLocaleString("en-IN")}</strong>
          <span>enrolled</span>
        </div>
        <div>
          <strong>{sequence.replyRate}%</strong>
          <span>reply rate</span>
        </div>
        <div>
          <strong className="money">{money(sequence.recovered, true)}</strong>
          <span>recovered</span>
        </div>
      </div>
      <div className="ops-sequence-footer">
        <span>
          <Clock3 size={14} />
          {sequence.steps.length} steps
        </span>
        <Button variant="ghost" onClick={onOpen}>
          Edit sequence
          <ArrowRight size={14} />
        </Button>
      </div>
    </article>
  );
}
function Sequences({ detailId }: { detailId?: string }) {
  const { data: workspace, isLoading, isError, refetch } = useWorkspace();
  const actions = useActions();
  const navigate = useNavigate();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("estimate_follow_up");
  const [createBusy, setCreateBusy] = useState(false);
  const [toggleBusyId, setToggleBusyId] = useState<string | null>(null);
  const [sequenceError, setSequenceError] = useState("");
  if (isLoading)
    return (
      <Loading
        variant={detailId ? "detail" : "table"}
        label={detailId ? "Loading sequence details" : "Loading sequences"}
      />
    );
  if (isError || !workspace) return <ErrorState retry={refetch} />;
  if (detailId) return <SequenceDetail id={detailId} workspace={workspace} />;
  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setSequenceError("");
    setCreateBusy(true);
    try {
      await actions(
        "/sequences",
        "POST",
        { name, purpose },
        "Sequence created"
      );
      setCreateOpen(false);
      setName("");
    } catch (error) {
      setSequenceError(`Could not create the sequence: ${safeError(error)}`);
    } finally {
      setCreateBusy(false);
    }
  };
  const toggle = async (sequence: Sequence) => {
    setSequenceError("");
    setToggleBusyId(sequence.id);
    try {
      await actions(
        `/sequences/${sequence.id}`,
        "PATCH",
        { active: !sequence.active },
        sequence.active ? "Sequence paused" : "Sequence activated"
      );
    } catch (error) {
      setSequenceError(
        `Could not update ${sequence.name}: ${safeError(error)}`
      );
    } finally {
      setToggleBusyId(null);
    }
  };
  return (
    <>
      <PageHeader
        eyebrow="Operations / sequences"
        title="Sequences"
        description="Turn proven follow-up plays into repeatable revenue recovery."
      >
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus size={16} />
          Create sequence
        </Button>
      </PageHeader>
      {sequenceError && (
        <InlineNotice kind="error">{sequenceError}</InlineNotice>
      )}
      <div className="ops-sequence-grid">
        {workspace.sequences.length ? (
          workspace.sequences.map(sequence => (
            <SequenceCard
              key={sequence.id}
              sequence={sequence}
              onOpen={() => navigate(`/app/sequences/${sequence.id}`)}
              onToggle={() => toggle(sequence)}
              toggleBusy={toggleBusyId === sequence.id}
            />
          ))
        ) : (
          <Panel>
            <EmptyState
              title="Build your first sequence"
              description="A sequence gives your team a polite, timed follow-up playbook."
              action={
                <Button onClick={() => setCreateOpen(true)}>
                  Create sequence
                </Button>
              }
            />
          </Panel>
        )}
      </div>
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create sequence"
        description="Start with a clear purpose. You can add steps next."
      >
        <form className="form-grid ops-form" onSubmit={create}>
          <Field label="Sequence name *">
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="High-value estimate follow-up"
              required
            />
          </Field>
          <SelectField
            label="Purpose"
            value={purpose}
            onChange={setPurpose}
            options={[
              "estimate_follow_up",
              "missed_call",
              "reactivation",
              "post_visit",
            ]}
          />
          <div className="modal-actions">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={createBusy}>
              Create sequence
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
function SequenceDetail({
  id,
  workspace,
}: {
  id: string;
  workspace: NonNullable<ReturnType<typeof useWorkspace>["data"]>;
}) {
  const sequence = workspace.sequences.find(item => item.id === id);
  const actions = useActions();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Sequence | null>(sequence || null);
  const [saving, setSaving] = useState(false);
  const [language, setLanguage] = useState<"en" | "kn" | "hi">("en");
  const [saveError, setSaveError] = useState("");
  useEffect(() => setDraft(sequence || null), [sequence]);
  if (!sequence || !draft)
    return (
      <EmptyState
        title="Sequence not found"
        description="This sequence may have been removed."
        action={
          <Button onClick={() => navigate("/app/sequences")}>
            Back to sequences
          </Button>
        }
      />
    );
  const updateStep = (index: number, patch: Partial<SequenceStep>) =>
    setDraft(current =>
      current
        ? {
            ...current,
            steps: current.steps.map((step, stepIndex) =>
              stepIndex === index ? { ...step, ...patch } : step
            ),
          }
        : current
    );
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaveError("");
    setSaving(true);
    try {
      await actions(
        `/sequences/${sequence.id}`,
        "PATCH",
        { name: draft.name, steps: draft.steps },
        "Sequence saved"
      );
    } catch (error) {
      setSaveError(`Could not save this sequence: ${safeError(error)}`);
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <BackLink onClick={() => navigate("/app/sequences")}>Sequences</BackLink>
      <PageHeader
        eyebrow="Sequence editor"
        title={draft.name}
        description={`${label(draft.purpose)} · ${draft.steps.length} steps`}
      >
        <Button variant="primary" loading={saving} onClick={save}>
          <Save size={15} />
          Save sequence
        </Button>
      </PageHeader>
      {saveError && <InlineNotice kind="error">{saveError}</InlineNotice>}
      <form onSubmit={save}>
        <Panel title="Sequence details">
          <div className="form-grid ops-form">
            <Field label="Name">
              <input
                value={draft.name}
                onChange={e => setDraft({ ...draft, name: e.target.value })}
              />
            </Field>
            <Field label="Purpose">
              <input value={label(draft.purpose)} readOnly />
            </Field>
          </div>
        </Panel>
        <Panel
          title="Follow-up timeline"
          subtitle="Every step can be reviewed in English, Kannada, and Hindi."
        >
          <div className="ops-language-tabs">
            <span>Template language</span>
            {(["en", "kn", "hi"] as const).map(item => (
              <button
                type="button"
                className={language === item ? "active" : ""}
                key={item}
                onClick={() => setLanguage(item)}
              >
                {item === "en" ? "English" : item === "kn" ? "ಕನ್ನಡ" : "हिन्दी"}
              </button>
            ))}
          </div>
          <div className="ops-vertical-timeline">
            {draft.steps.map((step, index) => {
              const bodyKey =
                language === "en"
                  ? "body"
                  : language === "kn"
                    ? "bodyKn"
                    : "bodyHi";
              const body = (step[bodyKey] || step.body || "") as string;
              return (
                <div className="ops-step" key={step.id || index}>
                  <div className="ops-step-marker">
                    <span>{index + 1}</span>
                    {index < draft.steps.length - 1 && <i />}
                  </div>
                  <div className="ops-step-card">
                    <div className="ops-step-header">
                      <div>
                        <strong>Step {index + 1}</strong>
                        <span className="ops-channel">
                          <ChannelIcon channel={step.channel} />
                          {label(step.channel)}
                        </span>
                      </div>
                      <Field label="Delay (hours)">
                        <input
                          type="number"
                          min="0"
                          value={step.delayHours}
                          onChange={e =>
                            updateStep(index, {
                              delayHours: toNumber(e.target.value),
                            })
                          }
                        />
                      </Field>
                    </div>
                    <Field
                      label={`${language === "en" ? "English" : language === "kn" ? "Kannada" : "Hindi"} template`}
                    >
                      <textarea
                        rows={4}
                        value={body}
                        onChange={e =>
                          updateStep(index, {
                            [bodyKey]: e.target.value,
                          } as Partial<SequenceStep>)
                        }
                      />
                    </Field>
                    <small className="ops-template-hint">
                      Keep the opt-out line at the end. Variables such as{" "}
                      {"{customer_first_name}"} and {"{estimate_link}"} are
                      supported.
                    </small>
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </form>
    </>
  );
}
function ChannelIcon({ channel }: { channel: string }) {
  return channel === "email" ? (
    <Mail size={14} />
  ) : channel === "voice" ? (
    <Phone size={14} />
  ) : channel === "sms" ? (
    <Smartphone size={14} />
  ) : (
    <MessageIcon />
  );
}
function MessageIcon() {
  return <span className="ops-channel-glyph">W</span>;
}

function Campaigns() {
  const { data: workspace, isLoading, isError, refetch } = useWorkspace();
  const actions = useActions();
  const navigate = useNavigate();
  const launchPending = useRef(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const [audience, setAudience] = useState("service_due");
  const [sequenceId, setSequenceId] = useState("");
  const [name, setName] = useState("Annual service check-in");
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState("");
  if (isLoading)
    return <Loading variant="campaigns" label="Loading campaigns" />;
  if (isError || !workspace) return <ErrorState retry={refetch} />;
  const audienceLabels: Record<string, string> = {
    service_due: "Service due check-ins",
    past_customers: "Past customers without an open estimate",
    opted_in: "Reachable customers with open estimates",
  };
  const samples = workspace.customers.filter(c => !c.optedOut).slice(0, 8);
  const activeSequences = workspace.sequences.filter(s => s.active);
  const selectedSequence = sequenceId
    ? activeSequences.find(s => s.id === sequenceId)
    : activeSequences.find(s => s.purpose === "reactivation") ||
      activeSequences[0];
  const launch = async (event: FormEvent) => {
    event.preventDefault();
    if (launchPending.current) return;
    if (!selectedSequence || !samples.length || name.trim().length < 2) {
      setLaunchError(
        "Add reachable customers, choose an active sequence and enter a campaign name before launching."
      );
      return;
    }
    launchPending.current = true;
    setLaunchError("");
    setLaunching(true);
    try {
      await actions(
        "/campaigns",
        "POST",
        { name: name.trim(), audience, sequenceId: selectedSequence.id },
        "Campaign launched"
      );
    } catch (error) {
      setLaunchError(safeError(error));
    } finally {
      launchPending.current = false;
      setLaunching(false);
    }
  };
  return (
    <div className="ops-campaign-page">
      <PageHeader
        eyebrow="Operations / campaigns"
        title="Campaigns"
        description="Bring past customers back at the right moment, without guessing who to contact."
      >
        <Badge tone="green">
          <ShieldCheck size={14} aria-hidden="true" />
          Opt-out aware
        </Badge>
      </PageHeader>
      <div className="ops-campaign-layout">
        <Panel
          title="Build a campaign"
          subtitle="Choose who to reach and the follow-up that fits."
        >
          <form
            className="ops-form ops-campaign-form panel-body"
            onSubmit={launch}
          >
            <Field
              label="Campaign name"
              hint="Use a clear name your team will recognise."
            >
              <input
                ref={nameInput}
                value={name}
                onChange={e => setName(e.target.value)}
                required
                minLength={2}
                maxLength={180}
                disabled={launching}
              />
            </Field>
            <fieldset className="ops-radio-list" disabled={launching}>
              <legend>Audience</legend>
              {Object.entries(audienceLabels).map(([key, text]) => (
                <label key={key}>
                  <input
                    type="radio"
                    name="audience"
                    value={key}
                    checked={audience === key}
                    onChange={e => setAudience(e.target.value)}
                  />
                  <span className="ops-audience-choice">
                    <strong>{text}</strong>
                    <small>
                      {key === "service_due"
                        ? "Customers with service records due for a check-in."
                        : key === "past_customers"
                          ? "Won customers with no open estimate."
                          : "Open estimates from customers who have not opted out."}
                    </small>
                  </span>
                </label>
              ))}
            </fieldset>
            <Field
              label="Follow-up sequence"
              hint="Only active sequences can be launched."
            >
              <select
                value={selectedSequence?.id || ""}
                onChange={e => setSequenceId(e.target.value)}
                disabled={launching || !activeSequences.length}
              >
                {!selectedSequence && (
                  <option value="">Choose an active sequence</option>
                )}
                {activeSequences.map(sequence => (
                  <option key={sequence.id} value={sequence.id}>
                    {sequence.name}
                  </option>
                ))}
              </select>
            </Field>
            {!activeSequences.length && (
              <div className="ops-notice ops-notice-info">
                <span>Activate a follow-up sequence before launching.</span>
                <Button
                  onClick={() => navigate("/app/sequences")}
                  type="button"
                >
                  Manage sequences
                </Button>
              </div>
            )}
            {launchError && (
              <div className="ops-notice ops-notice-error" role="alert">
                {launchError}
              </div>
            )}
            <div className="ops-form-footer">
              <span>
                Opted-out customers are excluded. Eligibility is checked on
                launch.
              </span>
              <Button
                type="submit"
                variant="primary"
                loading={launching}
                disabled={
                  !selectedSequence || !samples.length || name.trim().length < 2
                }
              >
                <Play size={16} aria-hidden="true" />
                Launch campaign
              </Button>
            </div>
          </form>
        </Panel>
        <Panel
          title="Audience preview"
          subtitle="Review customer details before launching."
          className="ops-campaign-preview"
        >
          <div className="panel-body">
            {samples.length > 0 && (
              <div className="ops-campaign-preview-summary">
                <strong>{samples.length} customer samples</strong>
                <span>Opted-out records excluded</span>
              </div>
            )}
            {samples.length > 0 && (
              <ul
                className="ops-audience-list"
                tabIndex={0}
                aria-label="Reachable customer samples"
              >
                {samples.map(customer => (
                  <li className="ops-audience-row" key={customer.id}>
                    <Avatar name={customer.name} />
                    <div>
                      <strong>{customer.name}</strong>
                      <small>
                        {customer.area || "Area not provided"} ·{" "}
                        {customer.language.toUpperCase()}
                      </small>
                    </div>
                    <Badge tone="green">Reachable</Badge>
                  </li>
                ))}
              </ul>
            )}
            {samples.length > 0 && (
              <p className="ops-campaign-preview-note">
                This is a reachability sample, not the final audience count.
                Campaign eligibility is checked again on launch.
              </p>
            )}
            {!samples.length && (
              <EmptyState
                title="No reachable customers"
                description="Import or add customers before launching a campaign."
                action={
                  <Button onClick={() => navigate("/app/customers")}>
                    View customers
                  </Button>
                }
              />
            )}
          </div>
        </Panel>
      </div>
      <Panel
        title="Campaign results"
        subtitle="Launched campaigns stay visible here so your team can learn what works."
      >
        <div className="ops-results-grid panel-body">
          {workspace.campaigns.length ? (
            workspace.campaigns.map((campaign: Campaign) => (
              <article className="ops-result-card" key={campaign.id}>
                <div>
                  <Badge tone={toneForStatus(campaign.status)}>
                    {label(campaign.status)}
                  </Badge>
                  <h3>{campaign.name}</h3>
                  <p>
                    {audienceLabels[campaign.audience] ||
                      label(campaign.audience)}
                  </p>
                </div>
                <dl className="ops-result-metrics">
                  <div>
                    <dt>Sent</dt>
                    <dd>{campaign.sent.toLocaleString("en-IN")}</dd>
                  </div>
                  <div>
                    <dt>Replies</dt>
                    <dd>{campaign.replies.toLocaleString("en-IN")}</dd>
                  </div>
                  <div>
                    <dt>Visits</dt>
                    <dd>{campaign.visits.toLocaleString("en-IN")}</dd>
                  </div>
                  <div>
                    <dt>Recovered</dt>
                    <dd className="money" title={money(campaign.recovered)}>
                      {money(campaign.recovered, true)}
                    </dd>
                  </div>
                </dl>
              </article>
            ))
          ) : (
            <div className="ops-campaign-results-empty">
              <EmptyState
                title="No campaigns yet"
                description="Your launch results will appear here."
                action={
                  <Button onClick={() => nameInput.current?.focus()}>
                    Build a campaign
                  </Button>
                }
              />
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}

function ImportDetail({ id }: { id?: string }) {
  const { data: workspace, isLoading, isError, refetch } = useWorkspace();
  const navigate = useNavigate();
  const item = workspace?.imports.find(importRecord => importRecord.id === id);
  if (isLoading)
    return <Loading variant="detail" label="Loading import details" />;
  if (isError || !workspace) return <ErrorState retry={refetch} />;
  if (!item)
    return (
      <EmptyState
        title="Import not found"
        description="This import may have been removed or no longer belongs to this workspace."
        action={
          <Button onClick={() => navigate("/app/imports")}>
            Back to imports
          </Button>
        }
      />
    );
  return (
    <>
      <BackLink onClick={() => navigate("/app/imports")}>Imports</BackLink>
      <PageHeader
        eyebrow="Import detail"
        title={item.filename}
        description={`Run from ${safeDate(item.createdAt)}`}
      >
        <Badge tone={toneForStatus(item.status)}>{label(item.status)}</Badge>
      </PageHeader>
      <div className="ops-detail-grid">
        <Panel
          title="Import summary"
          subtitle="Persisted workspace record, read-only."
        >
          <div className="ops-detail-list">
            <div className="ops-numeric-row">
              <span>Total rows</span>
              <strong>{item.total.toLocaleString("en-IN")}</strong>
            </div>
            <div className="ops-numeric-row">
              <span>Created</span>
              <strong>{item.created.toLocaleString("en-IN")}</strong>
            </div>
            <div className="ops-numeric-row">
              <span>Skipped</span>
              <strong>{item.skipped.toLocaleString("en-IN")}</strong>
            </div>
            <div className="ops-numeric-row">
              <span>Errors</span>
              <strong>{item.errors.toLocaleString("en-IN")}</strong>
            </div>
          </div>
        </Panel>
        <Panel title="Run status">
          <div className="ops-profile">
            <FileText size={22} />
            <div>
              <strong>{label(item.status)}</strong>
              <p>{safeDate(item.createdAt)}</p>
            </div>
          </div>
        </Panel>
      </div>
    </>
  );
}

function Imports() {
  const { data: workspace, isLoading, isError, refetch } = useWorkspace();
  const actions = useActions();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [parsed, setParsed] = useState<ParsedImport | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [duplicateMode, setDuplicateMode] = useState("skip");
  const [enroll, setEnroll] = useState("");
  const [saving, setSaving] = useState(false);
  const [importError, setImportError] = useState("");
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [parsing, setParsing] = useState(false);
  const [connectorBusyKey, setConnectorBusyKey] = useState<string | null>(null);
  const [connectorError, setConnectorError] = useState("");
  const [outcome, setOutcome] = useState<{
    created: number;
    updated: number;
    skipped: number;
    errorCount: number;
    errors: { row: number; message: string }[];
    errorsCsv: string;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  if (isLoading) return <Loading variant="table" label="Loading imports" />;
  if (isError || !workspace) return <ErrorState retry={refetch} />;
  const connectors = workspace.connectors || [];
  const mappedRows =
    parsed?.rows.map(row => ({
      customerName: row[mapping.customerName] || "",
      phone: row[mapping.phone] || "",
      title: row[mapping.title] || "",
      amount: row[mapping.amount] || "",
      area: row[mapping.area] || "",
    })) || [];
  const previewIssues = (row: (typeof mappedRows)[number]) => {
    const issues: string[] = [];
    const amount = Number(row.amount.replace(/[,₹]/g, ""));
    if (!row.customerName.trim()) issues.push("customer name");
    if (!/^(?:\+?91)?[6-9]\d{9}$/.test(row.phone.replace(/[\s()-]/g, "")))
      issues.push("Indian phone");
    if (!Number.isFinite(amount) || amount <= 0) issues.push("positive amount");
    return issues;
  };
  const validPreview = (row: (typeof mappedRows)[number]) =>
    previewIssues(row).length === 0;
  const good = mappedRows.filter(validPreview);
  const bad = mappedRows.filter(row => !validPreview(row));
  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || parsing) return;
    setImportError("");
    setParseErrors([]);
    if (file.size > 5 * 1024 * 1024) {
      setImportError("This file is larger than 5 MB. Choose a smaller CSV.");
      return;
    }
    setParsing(true);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      preview: 10001,
      complete: result => {
        const fields = result.meta.fields || [];
        if (result.data.length > 10000) {
          setImportError(
            "This file has more than 10,000 rows. Split it into smaller CSV files."
          );
          setParsing(false);
          return;
        }
        const parserMessages = result.errors.map(
          error =>
            `Row ${error.row == null ? "?" : error.row + 2}: ${error.message}`
        );
        setParseErrors(parserMessages);
        if (parserMessages.length) {
          setImportError(
            `CSV parsed with ${parserMessages.length} issue${parserMessages.length === 1 ? "" : "s"}. Review the details before mapping.`
          );
        }
        const find = (terms: string[]) =>
          fields.find(field =>
            terms.some(term => field.toLowerCase().includes(term))
          ) || "";
        setParsed({ filename: file.name, fields, rows: result.data });
        setMapping({
          customerName: find(["name", "customer", "client"]),
          phone: find(["phone", "mobile", "number"]),
          title: find(["title", "job", "estimate", "service"]),
          amount: find(["amount", "total", "value", "price"]),
          area: find(["area", "city", "location"]),
        });
        setStep(2);
        setParsing(false);
      },
      error: error => {
        setImportError(
          error.message ||
            "We could not read this CSV. Check the file and try again."
        );
        setParsing(false);
      },
    });
  };
  const submitImport = async () => {
    if (!parsed || !mapping.customerName || !mapping.phone) return;
    setSaving(true);
    setImportError("");
    try {
      const imported = await actions(
        "/imports",
        "POST",
        {
          filename: parsed.filename,
          csv: Papa.unparse(parsed.rows),
          mapping,
          duplicateMode,
          enroll: enroll || undefined,
        },
        "Import completed"
      );
      setOutcome(imported as typeof outcome);
      setStep(1);
      setParsed(null);
      if (inputRef.current) inputRef.current.value = "";
    } catch (error) {
      setImportError(safeError(error));
    } finally {
      setSaving(false);
    }
  };
  const connectorAction = async (
    connector: Connector,
    action: "connect" | "disconnect" | "sync"
  ) => {
    const busyKey = `${connector.key}:${action}`;
    setConnectorBusyKey(busyKey);
    setConnectorError("");
    try {
      await actions(
        `/connectors/${connector.key}`,
        "POST",
        { action },
        action === "sync"
          ? "Sync started"
          : action === "connect"
            ? `${connector.name || label(connector.key)} connected`
            : "Connector disconnected"
      );
    } catch (error) {
      setConnectorError(
        `Could not ${action} ${connector.name || label(connector.key)}: ${safeError(error)}`
      );
    } finally {
      setConnectorBusyKey(null);
    }
  };
  return (
    <>
      <PageHeader
        eyebrow="Operations / imports"
        title="Imports"
        description="Bring estimates in from a CSV or a connected system, with validation before write."
      >
        <Button
          variant="ghost"
          onClick={() =>
            exportCsv("kaayaka-sample-estimates.csv", [
              {
                customer_name: "Nandini Rao",
                phone: "+91 90000 10001",
                title: "Split AC installation",
                amount: "78000",
                area: "Indiranagar",
              },
            ])
          }
        >
          <Download size={15} />
          Download sample CSV
        </Button>
      </PageHeader>
      <Panel
        title="CSV import"
        subtitle="Up to 5 MB and 10,000 rows. Your file stays local until you confirm import."
      >
        <div className="ops-import-steps">
          {["Choose file", "Map columns", "Review", "Import"].map(
            (title, index) => (
              <div
                className={
                  step === index + 1 ? "active" : step > index + 1 ? "done" : ""
                }
                key={title}
              >
                <span>
                  {step > index + 1 ? <Check size={14} /> : index + 1}
                </span>
                <small>{title}</small>
              </div>
            )
          )}
        </div>
        {importError && <InlineNotice kind="error">{importError}</InlineNotice>}
        {parsing && (
          <div
            className="ops-import-stage"
            role="status"
            aria-live="polite"
            aria-busy="true"
          >
            <strong>
              Processing {inputRef.current?.files?.[0]?.name || "CSV"}…
            </strong>
            <span>Checking rows and column headers before mapping.</span>
          </div>
        )}
        {parseErrors.length > 0 && (
          <div className="ops-import-stage" role="alert">
            <strong>Parser details</strong>
            <ul>
              {parseErrors.slice(0, 20).map((message, index) => (
                <li key={`${message}-${index}`}>{message}</li>
              ))}
            </ul>
          </div>
        )}
        {outcome && (
          <div className="ops-import-stage" role="status">
            <h3>Import completed</h3>
            <p>
              {outcome.created} estimates created · {outcome.updated} updated ·{" "}
              {outcome.skipped} skipped · {outcome.errorCount} invalid rows
            </p>
            {outcome.errors.length > 0 && (
              <>
                <ul>
                  {outcome.errors.slice(0, 20).map((error, index) => (
                    <li key={index}>
                      Row {error.row}: {error.message}
                    </li>
                  ))}
                </ul>
                <Button
                  onClick={() => {
                    const blob = new Blob(["\ufeff" + outcome.errorsCsv], {
                      type: "text/csv;charset=utf-8",
                    });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = "kaayaka-import-errors.csv";
                    link.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  }}
                >
                  <Download size={15} />
                  Download row errors
                </Button>
              </>
            )}
            <Button variant="ghost" onClick={() => setOutcome(null)}>
              Dismiss results
            </Button>
          </div>
        )}
        {step === 1 && (
          <div
            className="ops-dropzone"
            aria-disabled={parsing}
            onClick={() => !parsing && inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={e => {
              if (!parsing && (e.key === "Enter" || e.key === " "))
                inputRef.current?.click();
            }}
          >
            <Upload size={23} />
            <strong>Choose a CSV file</strong>
            <p>
              We’ll suggest mappings and show a 20-row preview before importing.
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              hidden
              disabled={parsing}
              onChange={onFile}
            />
          </div>
        )}
        {step === 2 && parsed && (
          <div className="ops-import-stage">
            <div className="ops-stage-heading">
              <div>
                <strong>{parsed.filename}</strong>
                <span>
                  {parsed.rows.length.toLocaleString("en-IN")} rows ·{" "}
                  {parsed.fields.length} columns
                </span>
              </div>
              <Button variant="ghost" onClick={() => setStep(1)}>
                Choose another
              </Button>
            </div>
            <div className="ops-mapping-grid">
              {[
                ["customerName", "Customer name *"],
                ["phone", "Phone *"],
                ["title", "Estimate title"],
                ["amount", "Amount"],
                ["area", "Area"],
              ].map(([key, title]) => (
                <SelectField
                  key={key}
                  label={title}
                  value={mapping[key] || ""}
                  onChange={value =>
                    setMapping(current => ({ ...current, [key]: value }))
                  }
                  options={["", ...parsed.fields]}
                />
              ))}
            </div>
            <div className="ops-stage-actions">
              <Button
                variant="primary"
                disabled={!mapping.customerName || !mapping.phone}
                onClick={() => setStep(3)}
              >
                Review rows
                <ArrowRight size={15} />
              </Button>
            </div>
          </div>
        )}
        {step === 3 && parsed && (
          <div className="ops-import-stage">
            <div className="ops-preview-summary">
              <OpsMetric label="Rows to create/update" value={good.length} />
              <OpsMetric label="Rows with errors" value={bad.length} />
              <OpsMetric
                label="Duplicate policy"
                value={label(duplicateMode)}
              />
            </div>
            <div className="ops-preview-table">
              <table>
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Customer</th>
                    <th>Phone</th>
                    <th>Title</th>
                    <th>Amount</th>
                    <th>Validation</th>
                  </tr>
                </thead>
                <tbody>
                  {mappedRows.slice(0, 20).map((row, index) => (
                    <tr key={index}>
                      <td>{index + 2}</td>
                      <td>{row.customerName || "—"}</td>
                      <td>{row.phone || "—"}</td>
                      <td>{row.title || "—"}</td>
                      <td>{row.amount || "—"}</td>
                      <td>
                        {validPreview(row) ? (
                          <Badge tone="green">Ready</Badge>
                        ) : (
                          <Badge tone="red">
                            Needs {previewIssues(row).join(", ")}
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="ops-import-options">
              <fieldset className="ops-radio-list">
                <legend>When a phone already exists</legend>
                {["skip", "update", "create"].map(option => (
                  <label key={option}>
                    <input
                      type="radio"
                      name="duplicate"
                      value={option}
                      checked={duplicateMode === option}
                      onChange={e => setDuplicateMode(e.target.value)}
                    />
                    <span>{label(option)}</span>
                  </label>
                ))}
              </fieldset>
              <SelectField
                label="Enroll open estimates (optional)"
                value={enroll}
                onChange={setEnroll}
                options={[
                  "",
                  ...workspace.sequences
                    .filter(s => s.purpose === "estimate_follow_up")
                    .map(s => s.id),
                ]}
              />
              <small className="ops-select-hint">
                {enroll
                  ? workspace.sequences.find(s => s.id === enroll)?.name
                  : "Do not enroll automatically"}
              </small>
            </div>
            <div className="ops-stage-actions">
              <Button variant="ghost" onClick={() => setStep(2)}>
                Back
              </Button>
              <Button variant="primary" onClick={() => setStep(4)}>
                Confirm import
                <ArrowRight size={15} />
              </Button>
            </div>
          </div>
        )}
        {step === 4 && parsed && (
          <div className="ops-import-success">
            <div className="ops-success-mark">
              <Check size={24} />
            </div>
            <h3>Ready to import {good.length.toLocaleString("en-IN")} rows</h3>
            <p>
              {bad.length
                ? `${bad.length} rows need a valid customer name, Indian mobile number and positive estimate amount.`
                : "All rows passed the initial checks. The server checks duplicates and every value before saving."}
            </p>
            <Button variant="primary" loading={saving} onClick={submitImport}>
              Import estimates
            </Button>
            <Button variant="ghost" onClick={() => setStep(3)}>
              Review again
            </Button>
          </div>
        )}
      </Panel>
      <Panel
        title="Import history"
        subtitle="Past runs and row-level outcomes."
      >
        <EmptyOrTable
          isEmpty={!workspace.imports.length}
          emptyTitle="No imports yet"
          emptyDescription="Your CSV and connector runs will be listed here after the first import."
          action={
            <Button onClick={() => inputRef.current?.click()}>
              Choose a CSV
            </Button>
          }
        >
          <table>
            <thead>
              <tr>
                <th>File</th>
                <th>Status</th>
                <th className="ops-numeric">Total rows</th>
                <th className="ops-numeric">Created</th>
                <th className="ops-numeric">Skipped</th>
                <th className="ops-numeric">Errors</th>
                <th>Run date</th>
              </tr>
            </thead>
            <tbody>
              {workspace.imports.map((item: ImportRecord) => (
                <tr
                  key={item.id}
                  className="ops-click-row"
                  onClick={() => navigate(`/app/imports/${item.id}`)}
                >
                  <td>
                    <div className="person-cell">
                      <FileText size={17} />
                      <strong>{item.filename}</strong>
                    </div>
                  </td>
                  <td>
                    <Badge tone={toneForStatus(item.status)}>
                      {label(item.status)}
                    </Badge>
                  </td>
                  <td className="ops-numeric">
                    {item.total.toLocaleString("en-IN")}
                  </td>
                  <td className="ops-numeric">{item.created}</td>
                  <td className="ops-numeric">{item.skipped}</td>
                  <td className="ops-numeric">{item.errors}</td>
                  <td>{safeDate(item.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </EmptyOrTable>
      </Panel>
      <Connectors
        connectors={connectors}
        onAction={connectorAction}
        pendingKey={connectorBusyKey}
        error={connectorError}
      />
    </>
  );
}
function Connectors({
  connectors,
  onAction,
  pendingKey,
  error,
}: {
  connectors: Connector[];
  onAction: (
    connector: Connector,
    action: "connect" | "disconnect" | "sync"
  ) => void | Promise<void>;
  pendingKey?: string | null;
  error?: string;
}) {
  const defaults = ["google_sheets", "zoho_crm", "tally", "jobber"];
  const byKey = new Map(connectors.map(c => [c.key, c]));
  return (
    <Panel
      title="Connectors"
      subtitle="Simulated connectors keep the demo safe while showing the real workflow."
    >
      {error && <InlineNotice kind="error">{error}</InlineNotice>}
      <div className="ops-connector-grid">
        {defaults.map(key => {
          const connector = byKey.get(key) || {
            key,
            name: label(key),
            status: "disconnected",
          };
          const connected = connector.status === "connected_simulated";
          return (
            <div className="ops-connector-card" key={key}>
              <div className="ops-connector-logo">
                <Link2 size={18} />
              </div>
              <div>
                <h3>{connector.name || label(key)}</h3>
                <p>
                  {connected
                    ? `Last sync ${formatRelative(connector.lastSyncAt)}`
                    : "Not connected"}
                </p>
              </div>
              <Badge tone={connected ? "green" : "neutral"}>
                {connected ? "Connected" : "Disconnected"}
              </Badge>
              <div className="ops-connector-actions">
                {connected ? (
                  <>
                    <Button
                      variant="ghost"
                      onClick={() => void onAction(connector, "sync")}
                      loading={pendingKey === `${connector.key}:sync`}
                      disabled={Boolean(pendingKey)}
                    >
                      <RefreshCw size={14} />
                      Sync
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => void onAction(connector, "disconnect")}
                      loading={pendingKey === `${connector.key}:disconnect`}
                      disabled={Boolean(pendingKey)}
                    >
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() => void onAction(connector, "connect")}
                    loading={pendingKey === `${connector.key}:connect`}
                    disabled={Boolean(pendingKey)}
                  >
                    Connect
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function ActivityView() {
  const {
    data: workspace,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useWorkspace();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  if (isLoading) return <Loading variant="activity" label="Loading activity" />;
  if (isError || !workspace) return <ErrorState retry={refetch} />;
  const q = query.toLowerCase().trim();
  const activity = workspace.activity
    .filter(
      item =>
        (filter === "all" || item.action.toLowerCase().includes(filter)) &&
        [item.action, item.detail, item.actor]
          .join(" ")
          .toLowerCase()
          .includes(q)
    )
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  return (
    <>
      <PageHeader
        eyebrow="Operations / activity"
        title="Activity"
        description="A chronological record of the work happening across this workspace."
      >
        <Button
          variant="ghost"
          loading={isFetching}
          disabled={isFetching}
          onClick={() => void refetch()}
        >
          <RefreshCw size={15} />
          Refresh
        </Button>
      </PageHeader>
      <Panel
        title="Workspace timeline"
        subtitle={`${activity.length} events`}
        action={
          <div className="toolbar">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search activity…"
            />
            <select
              className="ops-toolbar-select"
              aria-label="Filter activity type"
              value={filter}
              onChange={e => setFilter(e.target.value)}
            >
              <option value="all">All activity</option>
              <option value="import">Imports</option>
              <option value="campaign">Campaigns</option>
              <option value="sequence">Sequences</option>
              <option value="call">Calls</option>
            </select>
          </div>
        }
      >
        <div className="ops-activity-feed">
          {activity.length ? (
            activity.slice(0, 100).map((item: Activity) => (
              <div className="ops-activity-item" key={item.id}>
                <div className="ops-activity-icon">
                  <Sparkles size={15} />
                </div>
                <div>
                  <strong>{item.action}</strong>
                  <p>{item.detail}</p>
                  <small>
                    {item.actor} · {formatRelative(item.createdAt)}
                  </small>
                </div>
              </div>
            ))
          ) : (
            <EmptyState
              title={
                query
                  ? "No activity matches that search"
                  : "Your activity feed is quiet"
              }
              description={
                query
                  ? "Try a different term or clear the filters."
                  : "Customer, import, and sequence events will appear here as your team works."
              }
              action={
                query ? (
                  <Button
                    onClick={() => {
                      setQuery("");
                      setFilter("all");
                    }}
                  >
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          )}
        </div>
      </Panel>
    </>
  );
}

function Settings({ section: requestedSection }: { section: string }) {
  const { data: workspace, isLoading, isError, refetch } = useWorkspace();
  const auth = useAuth();
  const actions = useActions();
  const navigate = useNavigate();
  const validSection = SETTINGS_TABS.includes(requestedSection);
  const section = validSection ? requestedSection : "business";
  const [form, setForm] = useState<FormValues>({});
  const [saving, setSaving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetConfirmation, setResetConfirmation] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [resetError, setResetError] = useState("");
  const [connectorBusyKey, setConnectorBusyKey] = useState<string | null>(null);
  const [connectorError, setConnectorError] = useState("");
  useEffect(() => {
    if (!validSection) return;
    const values = workspace?.settings?.[section] || {};
    setForm({ ...values } as FormValues);
  }, [navigate, validSection, workspace, section]);
  if (!validSection) return <Navigate to="/app/settings/business" replace />;
  if (isLoading) return <Loading variant="settings" label="Loading settings" />;
  if (isError || !workspace) return <ErrorState retry={refetch} />;
  const set = (key: string, value: string | boolean | number) =>
    setForm(current => ({ ...current, [key]: value }));
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaveError("");
    setSaving(true);
    try {
      await actions(`/settings/${section}`, "PATCH", form, "Settings saved");
    } catch (error) {
      setSaveError(
        `Could not save ${label(section)} settings: ${safeError(error)}`
      );
    } finally {
      setSaving(false);
    }
  };
  const connectorAction = async (
    connector: Connector,
    action: "connect" | "disconnect" | "sync"
  ) => {
    const busyKey = `${connector.key}:${action}`;
    setConnectorBusyKey(busyKey);
    setConnectorError("");
    try {
      await actions(
        `/connectors/${connector.key}`,
        "POST",
        { action },
        "Connector updated"
      );
    } catch (error) {
      setConnectorError(
        `Could not ${action} ${connector.name || label(connector.key)}: ${safeError(error)}`
      );
    } finally {
      setConnectorBusyKey(null);
    }
  };
  const exportAll = () => {
    exportCsv(
      "kaayaka-estimates.csv",
      workspace.estimates.map(e => ({
        number: e.number,
        customer: e.customerName,
        title: e.title,
        amount: e.amount,
        status: e.status,
        createdAt: e.createdAt,
      }))
    );
  };
  const reset = async () => {
    setResetError("");
    setResetBusy(true);
    try {
      await actions(
        "/settings/reset-demo",
        "POST",
        { confirmation: resetConfirmation },
        "Demo workspace restored"
      );
      setResetOpen(false);
      setResetConfirmation("");
    } catch (error) {
      setResetError(`Could not reset this workspace: ${safeError(error)}`);
    } finally {
      setResetBusy(false);
    }
  };
  return (
    <>
      <PageHeader
        eyebrow="Workspace / settings"
        title="Settings"
        description="Keep business context, sending rules, and workspace access easy to review."
      >
        <Badge tone="neutral">
          {auth.data?.org?.name || "Current workspace"}
        </Badge>
      </PageHeader>
      <div className="ops-settings-layout">
        <nav className="ops-settings-nav" aria-label="Settings sections">
          {SETTINGS_TABS.map(tab => (
            <button
              className={section === tab ? "active" : ""}
              key={tab}
              onClick={() => navigate(`/app/settings/${tab}`)}
            >
              {label(tab)}
              <ArrowRight size={14} />
            </button>
          ))}
        </nav>
        <div className="ops-settings-content">
          {section === "connectors" ? (
            <Connectors
              connectors={workspace.connectors || []}
              onAction={connectorAction}
              pendingKey={connectorBusyKey}
              error={connectorError}
            />
          ) : section === "team" ? (
            <TeamSettings team={workspace.team} actions={actions} />
          ) : section === "data" ? (
            <DataSettings
              workspace={workspace}
              onExport={exportAll}
              onReset={() => setResetOpen(true)}
            />
          ) : section === "account" ? (
            <AccountSettings auth={auth.data} actions={actions} />
          ) : (
            <Panel
              title={label(section)}
              subtitle={
                section === "sending"
                  ? "Automated outreach follows these rules for every sequence."
                  : "Changes apply to this workspace only."
              }
            >
              <form className="ops-form" onSubmit={save}>
                {saveError && (
                  <InlineNotice kind="error">{saveError}</InlineNotice>
                )}
                {section === "business" && (
                  <>
                    <Field label="Business name">
                      <input
                        value={String(form.name || auth.data?.org?.name || "")}
                        onChange={e => set("name", e.target.value)}
                      />
                    </Field>
                    <Field
                      label="Sender name"
                      hint="Shown in customer-facing messages."
                    >
                      <input
                        value={String(form.senderName || "")}
                        onChange={e => set("senderName", e.target.value)}
                        placeholder="Arun from CoolBreeze"
                      />
                    </Field>
                    <Field label="Timezone">
                      <input
                        value={String(form.timezone || "Asia/Kolkata")}
                        onChange={e => set("timezone", e.target.value)}
                      />
                    </Field>
                    <Field label="Business type">
                      <input
                        value={label(
                          String(form.type || auth.data?.org?.type || "hvac")
                        )}
                        readOnly
                      />
                    </Field>
                  </>
                )}
                {section === "sending" && (
                  <>
                    <div className="form-grid">
                      <Field label="Window starts">
                        <input
                          type="time"
                          value={String(form.windowStart || "09:00")}
                          onChange={e => set("windowStart", e.target.value)}
                        />
                      </Field>
                      <Field label="Window ends">
                        <input
                          type="time"
                          value={String(form.windowEnd || "20:00")}
                          onChange={e => set("windowEnd", e.target.value)}
                        />
                      </Field>
                    </div>
                    <Field label="Maximum touches per customer each week">
                      <input
                        type="number"
                        min="1"
                        max="20"
                        value={toNumber(form.maxTouchesPerCustomerPerWeek, 3)}
                        onChange={e =>
                          set(
                            "maxTouchesPerCustomerPerWeek",
                            toNumber(e.target.value)
                          )
                        }
                      />
                    </Field>
                    <Field label="Minimum hours between touches">
                      <input
                        type="number"
                        min="1"
                        max="168"
                        value={toNumber(form.minHoursBetweenTouches, 20)}
                        onChange={e =>
                          set(
                            "minHoursBetweenTouches",
                            toNumber(e.target.value)
                          )
                        }
                      />
                    </Field>
                    <label className="ops-check">
                      <input
                        type="checkbox"
                        checked={Boolean(form.sundayAllowed)}
                        onChange={e => set("sundayAllowed", e.target.checked)}
                      />
                      <span>Allow automated sends on Sundays</span>
                    </label>
                  </>
                )}
                {section === "attribution" && (
                  <>
                    <Field label="Attribution window (days)">
                      <input
                        type="number"
                        min="1"
                        max="180"
                        value={toNumber(form.windowDays, 30)}
                        onChange={e =>
                          set("windowDays", toNumber(e.target.value))
                        }
                      />
                    </Field>
                    <label className="ops-check">
                      <input
                        type="checkbox"
                        checked={form.requireReplyOrView !== false}
                        onChange={e =>
                          set("requireReplyOrView", e.target.checked)
                        }
                      />
                      <span>
                        Require a reply, view, or call after the first touch
                      </span>
                    </label>
                    <label className="ops-check">
                      <input
                        type="checkbox"
                        checked={form.countReactivation !== false}
                        onChange={e =>
                          set("countReactivation", e.target.checked)
                        }
                      />
                      <span>
                        Count reactivation campaigns in recovered revenue
                      </span>
                    </label>
                  </>
                )}
                {
                  <div className="modal-actions">
                    <Button type="submit" variant="primary" loading={saving}>
                      <Save size={15} />
                      Save changes
                    </Button>
                  </div>
                }
              </form>
            </Panel>
          )}
        </div>
      </div>
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset demo workspace?"
        description="This replaces demo records in this workspace. Other workspaces are not affected."
      >
        <div className="ops-confirm">
          <InlineNotice kind="error">
            Reset is destructive and cannot be undone.
          </InlineNotice>
          {resetError && <InlineNotice kind="error">{resetError}</InlineNotice>}
          <Field label="Type RESET to confirm">
            <input
              value={resetConfirmation}
              onChange={event => setResetConfirmation(event.target.value)}
              autoComplete="off"
            />
          </Field>
          <div className="modal-actions">
            <Button
              variant="ghost"
              disabled={resetBusy}
              onClick={() => setResetOpen(false)}
            >
              Keep data
            </Button>
            <Button
              variant="danger"
              loading={resetBusy}
              disabled={resetConfirmation !== "RESET"}
              onClick={reset}
            >
              Reset demo data
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
function TeamSettings({
  team,
  actions,
}: {
  team: TeamMember[];
  actions: ReturnType<typeof useActions>;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", role: "sales_rep" });
  const [inviteLink, setInviteLink] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const invite = async (event: FormEvent) => {
    event.preventDefault();
    setInviteError("");
    setInviteBusy(true);
    try {
      const result = (await actions(
        "/team/invite",
        "POST",
        form,
        "Invitation created"
      )) as { link?: string; demoLink?: string };
      setInviteLink(
        result?.demoLink || result?.link || "Demo invitation created"
      );
    } catch (error) {
      setInviteError(`Could not create the invitation: ${safeError(error)}`);
    } finally {
      setInviteBusy(false);
    }
  };
  return (
    <Panel
      title="Team"
      subtitle="Invite teammates with the least access they need."
      action={
        <Button variant="primary" onClick={() => setOpen(true)}>
          <UserPlus size={15} />
          Invite teammate
        </Button>
      }
    >
      <div className="ops-team-list">
        {team.length ? (
          team.map(member => (
            <div className="ops-team-row" key={member.id}>
              <Avatar name={member.name} />
              <div>
                <strong>{member.name}</strong>
                <small>{member.email}</small>
              </div>
              <Badge tone={member.status === "active" ? "green" : "neutral"}>
                {label(member.role)}
              </Badge>
            </div>
          ))
        ) : (
          <EmptyState
            title="No teammates yet"
            description="Invite your first teammate to share follow-up work."
          />
        )}
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Invite teammate"
        description="They’ll receive access to this workspace in demo mode."
      >
        <form className="form-grid ops-form" onSubmit={invite}>
          <Field label="Name">
            <input
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              required
            />
          </Field>
          <Field label="Email">
            <input
              type="email"
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              required
            />
          </Field>
          <SelectField
            label="Role"
            value={form.role}
            onChange={role => setForm(f => ({ ...f, role }))}
            options={["sales_rep", "sales_manager", "dispatcher"]}
          />
          {inviteError && (
            <InlineNotice kind="error">{inviteError}</InlineNotice>
          )}
          {inviteLink && (
            <InlineNotice kind="success">
              Demo mode: this link would be emailed.{" "}
              <a className="text-link" href={inviteLink}>
                Open invitation
              </a>
            </InlineNotice>
          )}
          <div className="modal-actions">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Close
            </Button>
            <Button type="submit" variant="primary" loading={inviteBusy}>
              Create invitation
            </Button>
          </div>
        </form>
      </Modal>
    </Panel>
  );
}
function DataSettings({
  workspace,
  onExport,
  onReset,
}: {
  workspace: NonNullable<ReturnType<typeof useWorkspace>["data"]>;
  onExport: () => void;
  onReset: () => void;
}) {
  return (
    <Panel
      title="Data"
      subtitle="Export a safe CSV copy or reset only this demo workspace."
    >
      <div className="ops-data-actions">
        <div>
          <Download size={19} />
          <div>
            <strong>Export estimates</strong>
            <p>UTF-8 CSV with formula-safe values.</p>
          </div>
          <Button variant="secondary" onClick={onExport}>
            Export CSV
          </Button>
        </div>
        <div className="danger-zone">
          <ShieldCheck size={19} />
          <div>
            <strong>Reset demo data</strong>
            <p>
              Replace {workspace.customers.length.toLocaleString("en-IN")}{" "}
              customers and linked records with seeded demo data.
            </p>
          </div>
          <Button variant="danger" onClick={onReset}>
            Reset demo
          </Button>
        </div>
      </div>
    </Panel>
  );
}
function AccountSettings({
  auth,
  actions,
}: {
  auth: ReturnType<typeof useAuth>["data"];
  actions: ReturnType<typeof useActions>;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const signOutOthers = async () => {
    setError("");
    setSaving(true);
    try {
      await actions(
        "/auth/sessions/others",
        "POST",
        {},
        "Other sessions signed out"
      );
    } catch (actionError) {
      setError(`Could not sign out other sessions: ${safeError(actionError)}`);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Panel
      title="Account"
      subtitle="Your sign-in and active workspace identity."
    >
      <div className="ops-account-card">
        <Avatar name={auth?.user.name || "User"} />
        <div>
          <h3>{auth?.user.name || "Signed-in user"}</h3>
          <p>
            {auth?.user.email || "No email available"} ·{" "}
            {label(auth?.user.role || "member")}
          </p>
        </div>
      </div>
      {error && <InlineNotice kind="error">{error}</InlineNotice>}
      <div className="ops-detail-list">
        <div>
          <span>Workspace</span>
          <strong>{auth?.org.name || "Current workspace"}</strong>
        </div>
        <div>
          <span>Access</span>
          <strong>{auth?.org.role ? label(auth.org.role) : "Member"}</strong>
        </div>
      </div>
      <div className="modal-actions">
        <Button variant="secondary" onClick={signOutOthers} loading={saving}>
          Sign out other sessions
        </Button>
      </div>
    </Panel>
  );
}

type AdminOrganization = {
  id: string;
  name: string;
  slug: string;
  type: string;
  timezone: string;
  senderName?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt?: string;
  userCount: number;
  estimateCount: number;
};
type AdminMember = {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  status: string;
  joinedAt: string;
  isPlatformAdmin: boolean;
  lastLoginAt?: string;
};
type AdminUser = {
  id: string;
  name: string;
  email: string;
  isPlatformAdmin: boolean;
  lastLoginAt?: string;
  createdAt: string;
  organizationCount: number;
};
type AdminJobRun = {
  id: string;
  organizationName?: string;
  job: string;
  status: string;
  startedAt: string;
  finishedAt?: string;
  items: number;
  sent: number;
  delayed: number;
  stopped: number;
  hasError: boolean;
};
type AdminOutboxRecord = {
  id: string;
  organizationName?: string;
  estimateId?: string;
  channel: string;
  status: string;
  createdAt: string;
  sendAt?: string;
};
type AdminHealth = {
  database: { status: string; checkedAt: string; latencyMs: number };
  scheduler: { status: string; lastRunAt?: string };
};
type AdminResponse = {
  view: "overview" | "organizations" | "organization" | "users" | "system";
  summary?: {
    organizationCount: number;
    userCount: number;
    demoOrganizationCount: number;
  };
  organizations?: AdminOrganization[];
  organization?: AdminOrganization;
  members?: AdminMember[];
  users?: AdminUser[];
  health?: AdminHealth;
  jobRuns?: AdminJobRun[];
  outbox?: AdminOutboxRecord[];
};

function AdminTable({
  label: tableLabel,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div
      className="table-wrap"
      tabIndex={0}
      role="region"
      aria-label={`${tableLabel} table`}
    >
      <table>
        <caption className="sr-only">{tableLabel}</caption>
        {children}
      </table>
    </div>
  );
}

function AdminOrganizationTable({
  organizations,
}: {
  organizations: AdminOrganization[];
}) {
  const navigate = useNavigate();
  if (!organizations.length)
    return (
      <EmptyState
        title="No organisations yet"
        description="Organisations will appear here when they are created."
      />
    );
  return (
    <AdminTable label="Platform organisations">
      <thead>
        <tr>
          <th>Organisation</th>
          <th>Type</th>
          <th className="ops-numeric">Members</th>
          <th className="ops-numeric">Estimates</th>
          <th>Workspace</th>
          <th>Created</th>
        </tr>
      </thead>
      <tbody>
        {organizations.map(organization => (
          <tr key={organization.id}>
            <td>
              <div className="person-cell">
                <Avatar name={organization.name} />
                <div>
                  <button
                    className="text-link"
                    onClick={() =>
                      navigate(`/admin/organizations/${organization.id}`)
                    }
                  >
                    {organization.name}
                    <ArrowRight size={14} />
                  </button>
                  <small>{organization.slug}</small>
                </div>
              </div>
            </td>
            <td>{label(organization.type)}</td>
            <td className="ops-numeric">
              {organization.userCount.toLocaleString("en-IN")}
            </td>
            <td className="ops-numeric">
              {organization.estimateCount.toLocaleString("en-IN")}
            </td>
            <td>
              <Badge tone={organization.isDemo ? "blue" : "neutral"}>
                {organization.isDemo ? "Demo" : "Customer"}
              </Badge>
            </td>
            <td>{safeDate(organization.createdAt)}</td>
          </tr>
        ))}
      </tbody>
    </AdminTable>
  );
}

function Admin() {
  const location = useLocation();
  const navigate = useNavigate();
  const [data, setData] = useState<AdminResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const path = location.pathname.replace(/\/+$/, "") || "/admin";
  const organizationId = path.match(/^\/admin\/organizations\/([^/]+)$/)?.[1];
  const validRoute =
    path === "/admin" ||
    path === "/admin/organizations" ||
    path === "/admin/users" ||
    path === "/admin/system" ||
    Boolean(organizationId);
  const endpoint = organizationId
    ? `/admin/organizations/${encodeURIComponent(organizationId)}`
    : path;
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api<AdminResponse>(endpoint));
    } catch (e) {
      setError(safeError(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    if (!validRoute) {
      navigate("/admin", { replace: true });
      return;
    }
    void load();
  }, [endpoint, validRoute]);

  const title =
    path === "/admin"
      ? "Admin overview"
      : path === "/admin/organizations"
        ? "Organisations"
        : organizationId
          ? data?.organization?.name || "Organisation detail"
          : path === "/admin/users"
            ? "Users"
            : "System health";
  const description =
    path === "/admin"
      ? "A read-only view of the organisations and platform activity you operate."
      : organizationId
        ? "Organisation profile and memberships only; no business impersonation."
        : path === "/admin/system"
          ? "Database health, recent scheduled work, and simulated delivery activity."
          : "Review platform records with safe identity fields and clear ownership.";
  return (
    <>
      <PageHeader
        eyebrow="Platform / admin"
        title={title}
        description={description}
      >
        <Button variant="ghost" onClick={() => void load()} loading={loading}>
          <RefreshCw size={15} />
          Refresh
        </Button>
      </PageHeader>
      <nav className="tabs ops-tabs" aria-label="Platform admin sections">
        <NavLink
          to="/admin"
          end
          className={({ isActive }) => (isActive ? "active" : "")}
        >
          Overview
        </NavLink>
        <NavLink
          to="/admin/organizations"
          className={({ isActive }) => (isActive ? "active" : "")}
        >
          Organisations
        </NavLink>
        <NavLink
          to="/admin/users"
          className={({ isActive }) => (isActive ? "active" : "")}
        >
          Users
        </NavLink>
        <NavLink
          to="/admin/system"
          className={({ isActive }) => (isActive ? "active" : "")}
        >
          System health
        </NavLink>
      </nav>
      {error && (
        <InlineNotice kind="error">
          {error}{" "}
          <Button variant="ghost" onClick={() => void load()}>
            Try again
          </Button>
        </InlineNotice>
      )}
      {loading ? (
        <Loading />
      ) : data?.view === "overview" ? (
        <>
          <div className="stat-grid">
            <OpsMetric
              label="Organisations"
              value={data.summary?.organizationCount ?? 0}
              helper="All platform workspaces"
            />
            <OpsMetric
              label="Users"
              value={data.summary?.userCount ?? 0}
              helper="Accounts across the platform"
            />
            <OpsMetric
              label="Demo workspaces"
              value={data.summary?.demoOrganizationCount ?? 0}
              helper="Safe fictional data"
            />
          </div>
          <Panel
            title="Organisation directory"
            subtitle="Open an organisation to review its profile and members."
          >
            <AdminOrganizationTable organizations={data.organizations || []} />
          </Panel>
        </>
      ) : data?.view === "organizations" ? (
        <Panel
          title="All organisations"
          subtitle="Up to 100 most recently created workspaces."
        >
          <AdminOrganizationTable organizations={data.organizations || []} />
        </Panel>
      ) : data?.view === "organization" && data.organization ? (
        <>
          <Button
            variant="ghost"
            onClick={() => navigate("/admin/organizations")}
          >
            <ArrowLeft size={15} />
            Back to organisations
          </Button>
          <div className="ops-detail-grid">
            <Panel
              title="Organisation profile"
              subtitle="Read-only platform metadata."
            >
              <div className="ops-profile">
                <Avatar
                  name={data.organization.name}
                  className="ops-profile-avatar"
                />
                <div>
                  <h3>{data.organization.name}</h3>
                  <p>{data.organization.slug}</p>
                  <div className="ops-meta">
                    <Badge tone="neutral">
                      {label(data.organization.type)}
                    </Badge>
                    {data.organization.isDemo && (
                      <Badge tone="blue">Demo workspace</Badge>
                    )}
                  </div>
                </div>
              </div>
              <div className="ops-detail-list">
                <div>
                  <span>Timezone</span>
                  <strong>{data.organization.timezone}</strong>
                </div>
                <div>
                  <span>Sender name</span>
                  <strong>{data.organization.senderName || "Not set"}</strong>
                </div>
                <div className="ops-numeric-row">
                  <span>Members</span>
                  <strong>{data.organization.userCount}</strong>
                </div>
                <div className="ops-numeric-row">
                  <span>Estimates</span>
                  <strong>{data.organization.estimateCount}</strong>
                </div>
                <div>
                  <span>Created</span>
                  <strong>{safeDate(data.organization.createdAt)}</strong>
                </div>
              </div>
            </Panel>
            <Panel
              title="Members"
              subtitle={`${data.members?.length || 0} memberships shown, capped at 100.`}
            >
              {data.members?.length ? (
                <AdminTable label={`${data.organization.name} members`}>
                  <thead>
                    <tr>
                      <th>Person</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Last sign-in</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.members.map(member => (
                      <tr key={member.id}>
                        <td>
                          <div className="person-cell">
                            <Avatar name={member.name} />
                            <div>
                              <strong>{member.name}</strong>
                              <small>{member.email}</small>
                            </div>
                          </div>
                        </td>
                        <td>{label(member.role)}</td>
                        <td>
                          <Badge
                            tone={
                              member.status === "active" ? "green" : "neutral"
                            }
                          >
                            {label(member.status)}
                          </Badge>
                        </td>
                        <td>{safeDate(member.lastLoginAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </AdminTable>
              ) : (
                <EmptyState
                  title="No members"
                  description="This organisation has no membership records."
                />
              )}
            </Panel>
          </div>
        </>
      ) : data?.view === "users" ? (
        <Panel
          title="Platform users"
          subtitle="Safe identity fields only; credentials and tokens are never returned."
        >
          {data.users?.length ? (
            <AdminTable label="Platform users">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Access</th>
                  <th className="ops-numeric">Organisations</th>
                  <th>Last sign-in</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {data.users.map(user => (
                  <tr key={user.id}>
                    <td>
                      <div className="person-cell">
                        <Avatar name={user.name} />
                        <div>
                          <strong>{user.name}</strong>
                          <small>{user.email}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Badge tone={user.isPlatformAdmin ? "blue" : "neutral"}>
                        {user.isPlatformAdmin ? "Platform admin" : "Member"}
                      </Badge>
                    </td>
                    <td className="ops-numeric">{user.organizationCount}</td>
                    <td>{safeDate(user.lastLoginAt)}</td>
                    <td>{safeDate(user.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </AdminTable>
          ) : (
            <EmptyState
              title="No users yet"
              description="User accounts will appear here when created."
            />
          )}
        </Panel>
      ) : data?.view === "system" ? (
        <>
          <div className="stat-grid">
            <OpsMetric
              label="Database"
              value={label(data.health?.database.status || "unknown")}
              helper={`${data.health?.database.latencyMs ?? 0} ms check`}
            />
            <OpsMetric
              label="Scheduler"
              value={label(data.health?.scheduler.status || "unknown")}
              helper={
                data.health?.scheduler.lastRunAt
                  ? `Last run ${formatRelative(data.health.scheduler.lastRunAt)}`
                  : "No run observed"
              }
            />
            <OpsMetric
              label="Recent records"
              value={(data.jobRuns?.length || 0) + (data.outbox?.length || 0)}
              helper="Job runs and outbox messages"
            />
          </div>
          <Panel
            title="Health checks"
            subtitle={`Checked ${safeDate(data.health?.database.checkedAt)}`}
          >
            <div className="ops-detail-list">
              <div>
                <span>Database</span>
                <Badge
                  tone={
                    data.health?.database.status === "healthy" ? "green" : "red"
                  }
                >
                  {label(data.health?.database.status || "unknown")}
                </Badge>
              </div>
              <div>
                <span>Scheduler activity</span>
                <Badge
                  tone={
                    data.health?.scheduler.status === "healthy"
                      ? "green"
                      : "neutral"
                  }
                >
                  {label(data.health?.scheduler.status || "unknown")}
                </Badge>
              </div>
            </div>
          </Panel>
          <Panel
            title="Recent job runs"
            subtitle="Structured outcomes only; internal error details are withheld."
          >
            {data.jobRuns?.length ? (
              <AdminTable label="Recent scheduled job runs">
                <thead>
                  <tr>
                    <th>Job</th>
                    <th>Organisation</th>
                    <th>Status</th>
                    <th>Started</th>
                    <th className="ops-numeric">Items</th>
                    <th>Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {data.jobRuns.map(run => (
                    <tr key={run.id}>
                      <td>{label(run.job)}</td>
                      <td>{run.organizationName || "Platform"}</td>
                      <td>
                        <Badge
                          tone={
                            run.status === "completed"
                              ? "green"
                              : run.status === "failed"
                                ? "red"
                                : "orange"
                          }
                        >
                          {label(run.status)}
                        </Badge>
                      </td>
                      <td>{safeDate(run.startedAt)}</td>
                      <td className="ops-numeric">
                        {run.items.toLocaleString("en-IN")}
                      </td>
                      <td>
                        {run.hasError
                          ? "Needs attention"
                          : `${run.sent} sent · ${run.delayed} delayed · ${run.stopped} stopped`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            ) : (
              <EmptyState
                title="No job runs yet"
                description="Scheduled job activity will appear here."
              />
            )}
          </Panel>
          <Panel
            title="Recent outbox activity"
            subtitle="Simulated delivery records without message bodies or tokens."
          >
            {data.outbox?.length ? (
              <AdminTable label="Recent simulated outbox activity">
                <thead>
                  <tr>
                    <th>Organisation</th>
                    <th>Channel</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Scheduled</th>
                  </tr>
                </thead>
                <tbody>
                  {data.outbox.map(record => (
                    <tr key={record.id}>
                      <td>{record.organizationName || "—"}</td>
                      <td>{label(record.channel)}</td>
                      <td>
                        <Badge tone={toneForStatus(record.status)}>
                          {label(record.status)}
                        </Badge>
                      </td>
                      <td>{safeDate(record.createdAt)}</td>
                      <td>{safeDate(record.sendAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            ) : (
              <EmptyState
                title="No outbox activity yet"
                description="Simulated channel delivery records will appear here."
              />
            )}
          </Panel>
        </>
      ) : (
        <EmptyState
          title="Admin view unavailable"
          description="This route did not return a recognised admin view."
          action={<Button onClick={() => void load()}>Refresh</Button>}
        />
      )}
    </>
  );
}

function Onboarding() {
  const { data: workspace, isLoading, isError, refetch } = useWorkspace();
  const actions = useActions();
  const navigate = useNavigate();
  const auth = useAuth();
  const [saving, setSaving] = useState(false);
  const [business, setBusiness] = useState({
    name: "",
    senderName: "",
    timezone: "Asia/Kolkata",
  });
  const [error, setError] = useState("");
  if (isLoading)
    return <Loading variant="settings" label="Loading onboarding" />;
  if (isError || !workspace) return <ErrorState retry={refetch} />;
  const type = auth.data?.org.type || "hvac";
  const steps = [
    { label: "Business profile", done: Boolean(auth.data?.org.name) },
    { label: "Sending window", done: Boolean(workspace.settings?.sending) },
    { label: "Import estimates", done: workspace.imports.length > 0 },
    {
      label: "Activate a sequence",
      done: workspace.sequences.some(s => s.active),
    },
  ];
  const completed = steps.filter(s => s.done).length;
  const saveBusiness = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await actions(
        "/settings/business",
        "PATCH",
        {
          ...business,
          name: business.name || auth.data?.org.name || "",
          senderName: business.senderName || auth.data?.user.name || "Team",
        },
        "Business profile saved"
      );
      navigate("/app");
    } catch (actionError) {
      setError(
        `Could not save the business profile: ${safeError(actionError)}`
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <PageHeader
        eyebrow="Workspace setup"
        title={`Make ${label(type)} follow-up feel effortless`}
        description="A short checklist gets your team to the first recovered estimate. You can finish the rest later."
      >
        <Badge tone="blue">
          {completed} of {steps.length} complete
        </Badge>
      </PageHeader>
      {error && <InlineNotice kind="error">{error}</InlineNotice>}
      <div className="ops-onboarding-grid">
        <Panel
          title="Setup checklist"
          subtitle="Each step is skippable and can be revisited from Settings."
        >
          <div className="ops-checklist">
            {steps.map((step, index) => (
              <div
                className={
                  step.done ? "done" : index === completed ? "current" : ""
                }
                key={step.label}
              >
                <span>{step.done ? <Check size={15} /> : index + 1}</span>
                <div>
                  <strong>{step.label}</strong>
                  <small>
                    {step.done
                      ? "Complete"
                      : index === 0
                        ? "Tell us who customers should hear from."
                        : index === 1
                          ? "Keep messages inside your preferred hours."
                          : index === 2
                            ? "Bring in your open estimates."
                            : "Turn on a polite first follow-up."}
                  </small>
                </div>
              </div>
            ))}
          </div>
          <div className="ops-stage-actions">
            <Button
              variant="primary"
              loading={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  const jobs: Record<string, [string, number]> = {
                    hvac: ["Split AC installation", 78000],
                    solar: ["Rooftop solar survey", 185000],
                    interiors: ["Wardrobe design", 375000],
                    plumbing_electrical: ["Site electrical inspection", 18500],
                  };
                  const [title, amount] = jobs[type] || jobs.hvac;
                  await actions(
                    "/imports",
                    "POST",
                    {
                      filename: "onboarding-sample.csv",
                      csv: Papa.unparse([
                        {
                          customer_name: "Nandini Rao — sample",
                          phone: "+919000010001",
                          title,
                          amount,
                          area: "Central",
                        },
                        {
                          customer_name: "ದೀಪಾ — sample",
                          phone: "+919000010002",
                          title,
                          amount: amount + 5000,
                          area: "East",
                        },
                      ]),
                      duplicateMode: "skip",
                      enroll:
                        workspace.sequences.find(s => s.active)?.id || false,
                    },
                    "Sample estimates imported"
                  );
                  navigate("/app");
                } catch {
                  /* action displays the server error */
                } finally {
                  setSaving(false);
                }
              }}
            >
              Import sample estimates
            </Button>
            <Button onClick={() => navigate("/app/imports")}>
              Use my CSV instead
            </Button>
          </div>
        </Panel>
        <Panel
          title="Start with your business"
          subtitle="These details personalize templates and sender identity."
        >
          <form className="ops-form" onSubmit={saveBusiness}>
            <Field label="Business name">
              <input
                value={business.name || auth.data?.org.name || ""}
                onChange={e =>
                  setBusiness(b => ({ ...b, name: e.target.value }))
                }
              />
            </Field>
            <Field label="Sender name" hint="Example: Arun from CoolBreeze">
              <input
                value={business.senderName}
                onChange={e =>
                  setBusiness(b => ({ ...b, senderName: e.target.value }))
                }
                placeholder="Your name from Business"
              />
            </Field>
            <Field label="Timezone">
              <input
                value={business.timezone}
                onChange={e =>
                  setBusiness(b => ({ ...b, timezone: e.target.value }))
                }
              />
            </Field>
            <div className="modal-actions">
              <Button
                type="button"
                variant="ghost"
                onClick={() => navigate("/app")}
              >
                Skip for now
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                Save and open workspace
              </Button>
            </div>
          </form>
        </Panel>
      </div>
    </>
  );
}

export default function Operations({ section }: { section: string }) {
  const params = useParams<{ id?: string; section?: string }>();
  const location = useLocation();
  const resolvedSection =
    section ||
    params.section ||
    (location.pathname.includes("/customers") ? "customers" : "customers");
  if (resolvedSection === "customers")
    return (
      <div className="ops-page">
        {params.id ? <CustomerDetail id={params.id} /> : <Customers />}
      </div>
    );
  if (resolvedSection === "calls")
    return (
      <div className="ops-page">
        {params.id ? <CallDetail id={params.id} /> : <Calls />}
      </div>
    );
  if (resolvedSection === "sequences")
    return (
      <div className="ops-page">
        <Sequences detailId={params.id} />
      </div>
    );
  if (resolvedSection === "campaigns")
    return (
      <div className="ops-page">
        <Campaigns />
      </div>
    );
  if (resolvedSection === "imports")
    return (
      <div className="ops-page">
        {params.id ? <ImportDetail id={params.id} /> : <Imports />}
      </div>
    );
  if (resolvedSection === "activity")
    return (
      <div className="ops-page">
        <ActivityView />
      </div>
    );
  if (resolvedSection === "settings")
    return (
      <div className="ops-page">
        <Settings section={params.section || "business"} />
      </div>
    );
  if (resolvedSection === "admin")
    return (
      <div className="ops-page">
        <Admin />
      </div>
    );
  if (resolvedSection === "onboarding")
    return (
      <div className="ops-page">
        <Onboarding />
      </div>
    );
  return (
    <div className="ops-page">
      <EmptyState
        title="Operational view not found"
        description="Choose a workspace view from the navigation."
        action={
          <Button onClick={() => window.location.assign("/app")}>
            Open workspace
          </Button>
        }
      />
    </div>
  );
}
