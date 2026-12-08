import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  DragOverlay,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  Plus,
  Upload,
  LayoutGrid,
  List,
  ArrowUpDown,
  Download,
  Flame,
  Clock3,
  MessageSquare,
  GripVertical,
  ArrowUpRight,
  ArrowLeft,
  ExternalLink,
  Link2,
  Send,
  CalendarDays,
  Check,
  X,
  Play,
  Pause,
  Sparkles,
  Phone,
  MapPin,
  User,
  FileText,
  Workflow,
  ShieldCheck,
  ArrowRight,
  Globe,
} from "lucide-react";
import {
  useWorkspace,
  useActions,
  useAuth,
  api,
  money,
  date,
  label,
  exportCsv,
  type Estimate,
} from "@/lib/api";
import {
  Button,
  PageHeader,
  Panel,
  Avatar,
  Badge,
  Status,
  Modal,
  SearchInput,
  EmptyState,
  Pagination,
  Loading,
} from "@/components/primitives";
import { toast } from "sonner";

const statuses = [
  "open",
  "following_up",
  "replied",
  "visit_booked",
  "won",
  "lost",
];
export default function Estimates() {
  const { data: d } = useWorkspace();
  const { data: auth } = useAuth();
  const action = useActions();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = params.get("view") || "board";
  const q = params.get("q") || "";
  const status = params.get("status") || "all";
  const temperature = params.get("temperature") || "all";
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<"date" | "amount" | "name">("date");
  const [selected, setSelected] = useState<string[]>([]);
  const [newOpen, setNewOpen] = useState(params.get("new") === "1");
  const [confirm, setConfirm] = useState<{
    estimate: Estimate;
    status: string;
  } | null>(null);
  const [dragged, setDragged] = useState<Estimate | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 7 } }),
    useSensor(KeyboardSensor)
  );
  const filter = (key: string, value: string) => {
    setPage(1);
    setParams(prev => {
      const p = new URLSearchParams(prev);
      if (value === "all" || !value) p.delete(key);
      else p.set(key, value);
      return p;
    });
  };
  useEffect(() => {
    if (params.get("new") === "1") setNewOpen(true);
  }, [params]);
  if (!d) return <Loading />;
  const all = d.estimates;
  const list = all
    .filter(
      e =>
        (status === "all" || e.status === status) &&
        (temperature === "all" || e.temperature === temperature) &&
        (e.customerName + " " + e.title + " " + e.number)
          .toLowerCase()
          .includes(q.toLowerCase())
    )
    .sort((a, b) =>
      sort === "amount"
        ? b.amount - a.amount
        : sort === "name"
          ? a.customerName.localeCompare(b.customerName)
          : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  const open = all.filter(e => !["won", "lost", "expired"].includes(e.status));
  const canEdit = !["dispatcher", "platform_admin"].includes(
    auth?.user.role || ""
  );
  const changeStatus = async (e: Estimate, to: string) => {
    if (!canEdit) return;
    if (to === e.status) return;
    if (["won", "lost"].includes(to)) {
      setConfirm({ estimate: e, status: to });
      return;
    }
    try {
      await action(
        `/estimates/${e.id}`,
        "PATCH",
        { status: to },
        `Estimate moved to ${label(to).toLowerCase()}`
      );
    } catch {}
  };
  const onDragEnd = (event: DragEndEvent) => {
    setDragged(null);
    if (event.over) {
      const e = all.find(e => e.id === event.active.id);
      if (e) void changeStatus(e, String(event.over.id));
    }
  };
  return (
    <>
      <PageHeader
        title="Your next jobs are already here"
        description="One pipeline. Every estimate. Nothing left to slip through."
      >
        <Button onClick={() => navigate("/app/imports?new=1")}>
          <Upload size={14} />
          Import estimates
        </Button>
        {canEdit && (
          <Button variant="primary" onClick={() => setNewOpen(true)}>
            <Plus size={15} />
            New estimate
          </Button>
        )}
      </PageHeader>
      <div className="pipeline-summary">
        <span>
          <i className="live-dot" />
          <strong className="money">
            {money(
              open.reduce((s, e) => s + e.amount, 0),
              true
            )}
          </strong>{" "}
          in open pipeline
        </span>
        <span className="summary-divider" />
        <span>
          <strong>{open.length}</strong> estimates to work on
        </span>
        <span className="summary-divider" />
        <span>
          <Flame size={12} className="accent-text" />
          <strong>
            {open.filter(e => e.temperature === "hot").length}
          </strong>{" "}
          hot opportunities
        </span>
      </div>
      <div className="toolbar estimates-toolbar">
        <SearchInput
          value={q}
          onChange={v => filter("q", v)}
          placeholder="Search estimates or customers…"
        />
        <select
          aria-label="Filter status"
          value={status}
          onChange={e => filter("status", e.target.value)}
        >
          <option value="all">All statuses</option>
          {statuses.map(s => (
            <option value={s} key={s}>
              {label(s)}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter temperature"
          value={temperature}
          onChange={e => filter("temperature", e.target.value)}
        >
          <option value="all">Temperature</option>
          <option value="hot">Hot</option>
          <option value="warm">Warm</option>
          <option value="cold">Cold</option>
        </select>
        <select
          aria-label="Sort estimates"
          value={sort}
          onChange={e => setSort(e.target.value as typeof sort)}
        >
          <option value="date">Newest first</option>
          <option value="amount">Highest value</option>
          <option value="name">Customer A–Z</option>
        </select>
        <span className="toolbar-spacer" />
        <Button
          variant="ghost"
          onClick={() =>
            exportCsv(
              "estimates.csv",
              list.map(e => ({
                Number: e.number,
                Customer: e.customerName,
                Title: e.title,
                Amount: e.amount,
                Status: label(e.status),
                Owner: e.ownerName,
              }))
            )
          }
          aria-label="Export estimates"
        >
          <Download size={15} />
        </Button>
        <div className="view-toggle">
          <button
            aria-label="Board view"
            aria-pressed={view === "board"}
            className={view === "board" ? "active" : ""}
            onClick={() => filter("view", "board")}
          >
            <LayoutGrid size={15} />
            <span>Board</span>
          </button>
          <button
            aria-label="Table view"
            aria-pressed={view === "table"}
            className={view === "table" ? "active" : ""}
            onClick={() => filter("view", "table")}
          >
            <List size={16} />
            <span>Table</span>
          </button>
        </div>
      </div>
      {selected.length > 0 && (
        <div className="bulk-toolbar">
          <strong>{selected.length} selected</strong>
          <Button
            onClick={() => {
              void Promise.all(
                selected.map(id =>
                  action(`/estimates/${id}/action`, "POST", {
                    action: "start_follow_up",
                  })
                )
              )
                .then(() => {
                  toast.success("Follow-up started for selected estimates");
                  setSelected([]);
                })
                .catch(() => {});
            }}
          >
            <Play size={13} />
            Start follow-up
          </Button>
          <Button variant="ghost" onClick={() => setSelected([])}>
            Clear selection
          </Button>
        </div>
      )}
      {list.length === 0 ? (
        <Panel>
          <EmptyState
            title="No estimates match these filters"
            description="Try another search, clear your filters or create an estimate."
            action={
              <Button onClick={() => setParams({})}>Clear filters</Button>
            }
          />
        </Panel>
      ) : view === "board" ? (
        <>
          <DndContext
            sensors={sensors}
            onDragStart={event =>
              setDragged(all.find(e => e.id === event.active.id) || null)
            }
            onDragEnd={onDragEnd}
          >
            <div className="pipeline-board">
              {(status === "all" ? statuses : [status]).map(s => (
                <PipelineColumn
                  key={s}
                  status={s}
                  estimates={list.filter(e => e.status === s)}
                  canEdit={canEdit}
                  onNew={() => setNewOpen(true)}
                  onStatus={changeStatus}
                />
              ))}
            </div>
            <DragOverlay>
              {dragged && (
                <div className="estimate-card dragged">
                  <strong>{dragged.customerName}</strong>
                  <p>{dragged.title}</p>
                  <h3 className="money">{money(dragged.amount)}</h3>
                </div>
              )}
            </DragOverlay>
          </DndContext>
          <p className="board-hint">
            <GripVertical size={12} />
            Drag the handle to move an estimate. You can also use the status
            menu on each card.
          </p>
        </>
      ) : (
        <Panel>
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Scrollable data table"
          >
            <table>
              <thead>
                <tr>
                  <th>
                    <label className="table-check">
                      <input
                        aria-label="Select all visible estimates"
                        type="checkbox"
                        checked={
                          list.length > 0 &&
                          list
                            .slice((page - 1) * 12, page * 12)
                            .every(e => selected.includes(e.id))
                        }
                        onChange={e =>
                          setSelected(
                            e.target.checked
                              ? list
                                  .slice((page - 1) * 12, page * 12)
                                  .map(e => e.id)
                              : []
                          )
                        }
                      />
                    </label>
                  </th>
                  <th>
                    <button onClick={() => setSort("name")}>
                      Customer
                      <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th>Estimate</th>
                  <th className="text-right">
                    <button onClick={() => setSort("amount")}>
                      Amount
                      <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th>Status</th>
                  <th>Owner</th>
                  <th>Last activity</th>
                  <th>
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.slice((page - 1) * 12, page * 12).map(e => (
                  <tr key={e.id}>
                    <td>
                      <label className="table-check">
                        <input
                          type="checkbox"
                          aria-label={`Select ${e.number}`}
                          checked={selected.includes(e.id)}
                          onChange={event =>
                            setSelected(prev =>
                              event.target.checked
                                ? [...prev, e.id]
                                : prev.filter(id => id !== e.id)
                            )
                          }
                        />
                      </label>
                    </td>
                    <td>
                      <Link
                        to={`/app/estimates/${e.id}`}
                        className="customer-cell"
                      >
                        <Avatar name={e.customerName} />
                        <span>
                          <strong>{e.customerName}</strong>
                          <small>{e.area}</small>
                        </span>
                      </Link>
                    </td>
                    <td>
                      <Link to={`/app/estimates/${e.id}`}>
                        <strong>{e.title}</strong>
                        <div className="table-subtext">{e.number}</div>
                      </Link>
                    </td>
                    <td className="money text-right">
                      <strong>{money(e.amount)}</strong>
                    </td>
                    <td>
                      <Status status={e.status} />
                    </td>
                    <td>{e.ownerName}</td>
                    <td className="muted">
                      {date(e.lastReplyAt || e.lastTouchAt || e.createdAt)}
                    </td>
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
          <Pagination page={page} total={list.length} onChange={setPage} />
        </Panel>
      )}
      <NewEstimateDialog
        open={newOpen}
        onClose={() => {
          setNewOpen(false);
          filter("new", "");
        }}
      />
      <StatusDialog value={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
function PipelineColumn({
  status,
  estimates,
  canEdit,
  onNew,
  onStatus,
}: {
  status: string;
  estimates: Estimate[];
  canEdit: boolean;
  onNew: () => void;
  onStatus: (e: Estimate, s: string) => Promise<void>;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      className={`pipeline-column ${isOver ? "drag-over" : ""} column-${status}`}
    >
      <div className="column-header">
        <div>
          <i />
          <h2>{label(status)}</h2>
          <span>{estimates.length}</span>
          {canEdit && (
            <button
              onClick={onNew}
              aria-label={`New ${label(status)} estimate`}
            >
              <Plus size={15} />
            </button>
          )}
        </div>
        <strong className="money">
          {money(
            estimates.reduce((s, e) => s + e.amount, 0),
            true
          )}
        </strong>
      </div>
      <div className="column-cards">
        {estimates.slice(0, 18).map(e => (
          <EstimateCard
            key={e.id}
            estimate={e}
            canEdit={canEdit}
            onStatus={s => void onStatus(e, s)}
          />
        ))}
        {!estimates.length && (
          <div className="column-empty">
            <LayersIcon />
            <span>No estimates here yet</span>
          </div>
        )}
        {estimates.length > 18 && (
          <Link
            className="column-more"
            to={`/app/estimates?view=table&status=${status}`}
          >
            View all {estimates.length} estimates
            <ArrowRight size={12} />
          </Link>
        )}
      </div>
    </section>
  );
}
function LayersIcon() {
  return <FileText size={20} />;
}
function EstimateCard({
  estimate: e,
  canEdit,
  onStatus,
}: {
  estimate: Estimate;
  canEdit: boolean;
  onStatus: (s: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: e.id, disabled: !canEdit });
  const age = Math.max(
    0,
    Math.floor((Date.now() - new Date(e.createdAt).getTime()) / 86400000)
  );
  return (
    <article
      ref={setNodeRef}
      className={`estimate-card ${isDragging ? "is-dragging" : ""}`}
      style={{ transform: CSS.Translate.toString(transform) }}
    >
      <div className="estimate-card-top">
        <span className="estimate-number" title={e.number}>
          {e.number}
        </span>
        <button
          className="drag-handle"
          {...listeners}
          {...attributes}
          aria-label={`Drag ${e.number}`}
        >
          <GripVertical size={13} />
        </button>
      </div>
      <Link className="estimate-card-link" to={`/app/estimates/${e.id}`}>
        <h3>{e.customerName}</h3>
        <p>{e.title}</p>
        <strong className="estimate-card-money money">{money(e.amount)}</strong>
      </Link>
      <div className="estimate-card-meta">
        <span>
          <MapPin size={10} />
          {e.area}
        </span>
        <Badge
          tone={
            e.temperature === "hot"
              ? "orange"
              : e.temperature === "warm"
                ? "neutral"
                : "blue"
          }
        >
          {e.temperature === "hot" && <Flame size={9} />} {label(e.temperature)}
        </Badge>
      </div>
      <div className="estimate-card-next">
        <span>
          <Clock3 size={10} />
          {e.status === "won"
            ? "Won " + date(e.wonAt)
            : e.nextStep || `${age} days in pipeline`}
        </span>
        <Avatar name={e.ownerName} />
      </div>
      {canEdit && (
        <select
          className="card-status-control"
          aria-label={`Move ${e.number} to status`}
          value={e.status}
          onChange={event => onStatus(event.target.value)}
        >
          {statuses.map(s => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
      )}
    </article>
  );
}
const newSchema = z.object({
  customerName: z.string().min(2, "Enter the customer’s name."),
  phone: z.string().min(10, "Enter a valid mobile number."),
  title: z.string().min(3, "Describe the quoted work."),
  amount: z.coerce.number().int().positive("Enter an amount above ₹0."),
  area: z.string().min(2, "Enter the site area."),
  jobType: z.string(),
});
export function NewEstimateDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const action = useActions();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<z.input<typeof newSchema>, unknown, z.output<typeof newSchema>>({
    resolver: zodResolver(newSchema),
    defaultValues: { jobType: "AC installation" },
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="A new estimate. A new opportunity."
      description="Add the details below. You can start a follow-up as soon as it’s saved."
    >
      <form
        onSubmit={handleSubmit(async data => {
          setBusy(true);
          try {
            const result = (await action(
              "/estimates",
              "POST",
              data,
              "Estimate created"
            )) as { id?: string; estimate?: Estimate };
            reset();
            onClose();
            navigate(
              `/app/estimates/${result.id || result.estimate?.id || ""}`
            );
          } catch {
          } finally {
            setBusy(false);
          }
        })}
      >
        <div className="form-grid">
          {(
            [
              {
                key: "customerName",
                label: "Customer name",
                placeholder: "e.g. Priya Rao",
              },
              {
                key: "phone",
                label: "Mobile number",
                placeholder: "+91 90000 10001",
              },
              {
                key: "title",
                label: "What’s the work?",
                placeholder: "e.g. 2 split AC installations",
              },
              {
                key: "amount",
                label: "Estimate amount (₹)",
                placeholder: "45000",
              },
              {
                key: "area",
                label: "Site area",
                placeholder: "e.g. Indiranagar",
              },
              {
                key: "jobType",
                label: "Job type",
                placeholder: "AC installation",
              },
            ] as const
          ).map(f => (
            <div className="field" key={f.key}>
              <label htmlFor={`estimate-${f.key}`}>{f.label}</label>
              <input
                id={`estimate-${f.key}`}
                {...register(f.key)}
                placeholder={f.placeholder}
                type={
                  f.key === "amount"
                    ? "number"
                    : f.key === "phone"
                      ? "tel"
                      : "text"
                }
              />
              {errors[f.key] && (
                <span className="field-error">{errors[f.key]?.message}</span>
              )}
            </div>
          ))}
        </div>
        <div className="modal-actions">
          <Button type="button" onClick={onClose}>
            Keep for later
          </Button>
          <Button type="submit" variant="primary" loading={busy}>
            Create estimate
            <ArrowRight size={14} />
          </Button>
        </div>
      </form>
    </Modal>
  );
}
export function StatusDialog({
  value,
  onClose,
}: {
  value: { estimate: Estimate; status: string } | null;
  onClose: () => void;
}) {
  const action = useActions();
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("price");
  const [amount, setAmount] = useState("");
  useEffect(() => {
    if (value) setAmount(String(value.estimate.amount));
  }, [value]);
  return (
    <Modal
      open={!!value}
      onClose={onClose}
      title={
        value?.status === "won"
          ? "Good work. Let’s record the win."
          : "Close this estimate as lost?"
      }
      description={
        value?.status === "won"
          ? "We’ll check the follow-up history and explain whether this counts as recovered revenue."
          : "Follow-ups will stop. Your conversation and estimate history will stay safely in the workspace."
      }
    >
      <form
        onSubmit={async e => {
          e.preventDefault();
          if (!value) return;
          setBusy(true);
          try {
            await action(
              `/estimates/${value.estimate.id}`,
              "PATCH",
              {
                status: value.status,
                ...(value.status === "won"
                  ? { amount: Number(amount) }
                  : { lostReason: reason }),
              },
              value.status === "won"
                ? "Win recorded. Attribution updated."
                : "Estimate marked as lost"
            );
            onClose();
          } catch {
          } finally {
            setBusy(false);
          }
        }}
      >
        {value?.status === "won" ? (
          <div className="field">
            <label htmlFor="won-amount">Won amount (₹)</label>
            <input
              id="won-amount"
              type="number"
              min="1"
              required
              value={amount}
              onChange={e => setAmount(e.target.value)}
            />
          </div>
        ) : (
          <div className="field">
            <label htmlFor="lost-reason">What happened?</label>
            <select
              id="lost-reason"
              value={reason}
              onChange={e => setReason(e.target.value)}
            >
              {["price", "timing", "competitor", "no_response", "other"].map(
                r => (
                  <option key={r} value={r}>
                    {label(r)}
                  </option>
                )
              )}
            </select>
          </div>
        )}
        <div className="modal-actions">
          <Button type="button" onClick={onClose}>
            Keep estimate open
          </Button>
          <Button
            variant={value?.status === "won" ? "primary" : "danger"}
            type="submit"
            loading={busy}
          >
            {value?.status === "won" ? "Mark as won" : "Mark as lost"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
const presets: Record<string, { name: string; body: string }[]> = {
  en: [
    { name: "Book a visit", body: "Yes, come on Saturday morning" },
    { name: "Price question", body: "Can you do it for ₹45,000?" },
    { name: "Revise quote", body: "Please send a revised quote for 2 ACs" },
    { name: "Interested", body: "Yes interested, please tell me more" },
    { name: "Later", body: "Let us do it next month" },
    { name: "Decision maker", body: "My husband will decide" },
    { name: "Competitor", body: "I got a cheaper quote" },
    { name: "Warranty", body: "What warranty is included?" },
    { name: "Wrong number", body: "Sorry, wrong number" },
    { name: "Talk to a person", body: "Please call me" },
    { name: "Opt out", body: "STOP" },
    { name: "Unknown", body: "I have something different in mind" },
  ],
  kn: [
    { name: "ಭೇಟಿ ಬುಕ್ ಮಾಡಿ", body: "ಶನಿವಾರ ಬೆಳಿಗ್ಗೆ ಬನ್ನಿ" },
    { name: "ಬೆಲೆ", body: "ಜಾಸ್ತಿ ಆಯ್ತು, 45000 ಮಾಡಬಹುದೇ?" },
    { name: "ಹೊಸ ಕೋಟ್", body: "ಹೊಸ ಕೋಟ್ ಕಳಿಸಿ" },
    { name: "ಆಸಕ್ತಿ", body: "ಹೌದು ಬೇಕು" },
    { name: "ನಂತರ", body: "ಮುಂದಿನ ತಿಂಗಳು" },
    { name: "ನಿಲ್ಲಿಸಿ", body: "ಬೇಡ" },
  ],
  hi: [
    { name: "विज़िट बुक करें", body: "शनिवार को आ जाओ" },
    { name: "कीमत", body: "थोड़ा कम करो, 45000 कर सकते हैं?" },
    { name: "नया कोटेशन", body: "नया कोटेशन भेजो" },
    { name: "इच्छुक", body: "हाँ करवाना है" },
    { name: "बाद में", body: "अगले महीने" },
    { name: "बंद करें", body: "बंद करो" },
  ],
};
export function SimulateReplyDialog({
  open,
  onClose,
  estimateId,
  conversationId,
}: {
  open: boolean;
  onClose: () => void;
  estimateId?: string;
  conversationId?: string;
}) {
  const action = useActions();
  const [language, setLanguage] = useState("en");
  const [body, setBody] = useState("Yes, come on Saturday morning");
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Be the customer for a moment"
      description="This is a simulation. Try a reply and watch the classification, timeline and next action update."
    >
      <div className="language-tabs">
        {[
          ["en", "English"],
          ["kn", "ಕನ್ನಡ"],
          ["hi", "हिंदी"],
        ].map(([code, name]) => (
          <button
            key={code}
            className={language === code ? "active" : ""}
            onClick={() => {
              setLanguage(code);
              setBody(presets[code][0].body);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="preset-grid">
        {presets[language].map(p => (
          <button
            key={p.name}
            className={body === p.body ? "active" : ""}
            onClick={() => setBody(p.body)}
          >
            {p.name}
          </button>
        ))}
      </div>
      <form
        onSubmit={async e => {
          e.preventDefault();
          setBusy(true);
          try {
            await action(
              conversationId
                ? `/inbox/${conversationId}/simulate`
                : `/estimates/${estimateId}/action`,
              "POST",
              conversationId ? { body } : { action: "simulate_reply", body },
              "Customer reply received. The next action is ready."
            );
            onClose();
          } catch {
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="field">
          <label htmlFor="simulated-reply">Customer’s reply</label>
          <textarea
            id="simulated-reply"
            value={body}
            onChange={e => setBody(e.target.value)}
            required
          />
        </div>
        <div className="simulation-note">
          <ShieldCheck size={14} />
          No real messages. No real phone calls.
        </div>
        <div className="modal-actions">
          <Button type="button" onClick={onClose}>
            Close simulator
          </Button>
          <Button type="submit" variant="primary" loading={busy}>
            <Send size={14} />
            Send simulated reply
          </Button>
        </div>
      </form>
    </Modal>
  );
}
export function BookVisitDialog({
  open,
  onClose,
  estimate,
}: {
  open: boolean;
  onClose: () => void;
  estimate: Estimate;
}) {
  const action = useActions();
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const slots = useQuery({
    queryKey: ["slots", estimate.id, open],
    queryFn: () =>
      api<{ slots: { startsAt: string; crewId: string; crewName: string }[] }>(
        `/visit-slots?estimateId=${estimate.id}`
      ),
    enabled: open,
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Make time for the next step"
      description={`Available visit slots for ${estimate.customerName}. Travel time and crew availability are included.`}
    >
      {slots.isLoading ? (
        <Loading variant="slots" label="Finding available visit slots" />
      ) : slots.isError ? (
        <EmptyState
          title="Couldn’t load available slots"
          description="Please try again to find a time that works."
          action={
            <Button onClick={() => void slots.refetch()}>Try again</Button>
          }
        />
      ) : (
        <>
          <div className="slot-list">
            {slots.data?.slots.map(s => (
              <button
                key={s.startsAt + s.crewId}
                className={selected === s.startsAt + s.crewId ? "selected" : ""}
                onClick={() => setSelected(s.startsAt + s.crewId)}
              >
                <CalendarDays size={18} />
                <span>
                  <strong>
                    {date(s.startsAt, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </strong>
                  <small>{s.crewName} · 60 minute visit</small>
                </span>
                {selected === s.startsAt + s.crewId && <Check size={17} />}
              </button>
            ))}
          </div>
          {!slots.data?.slots.length && (
            <EmptyState
              title="No available slots"
              description="Check crew working hours in Schedule and try again."
            />
          )}
          <div className="modal-actions">
            <Button onClick={onClose}>Keep for later</Button>
            <Button
              variant="primary"
              disabled={!selected}
              loading={busy}
              onClick={async () => {
                const slot = slots.data?.slots.find(
                  s => s.startsAt + s.crewId === selected
                );
                if (!slot) return;
                setBusy(true);
                try {
                  await action(
                    `/estimates/${estimate.id}/action`,
                    "POST",
                    {
                      action: "book_visit",
                      startsAt: slot.startsAt,
                      crewId: slot.crewId,
                    },
                    "Visit booked. The schedule is updated."
                  );
                  onClose();
                } catch {
                  void slots.refetch();
                } finally {
                  setBusy(false);
                }
              }}
            >
              Book visit
              <ArrowRight size={14} />
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
export function EstimateDetail() {
  const { id } = useParams();
  const { data: d } = useWorkspace();
  const { data: auth } = useAuth();
  const action = useActions();
  const navigate = useNavigate();
  const [simulate, setSimulate] = useState(false);
  const [book, setBook] = useState(false);
  const [confirm, setConfirm] = useState<{
    estimate: Estimate;
    status: string;
  } | null>(null);
  const [note, setNote] = useState("");
  const [tab, setTab] = useState("timeline");
  const [linkBusy, setLinkBusy] = useState(false);
  const [override, setOverride] = useState<{
    attributed: boolean;
    note: string;
  } | null>(null);
  const [overrideBusy, setOverrideBusy] = useState(false);
  if (!d) return <Loading />;
  const e = d.estimates.find(e => e.id === id);
  if (!e)
    return (
      <EmptyState
        title="This estimate isn’t in your workspace"
        description="It may have been removed or you may not have access to it."
        action={
          <Link className="btn btn-secondary" to="/app/estimates">
            Back to estimates
          </Link>
        }
      />
    );
  const conversation = d.conversations.find(c => c.estimateId === e.id);
  const visits = d.visits.filter(v => v.estimateId === e.id);
  const canEdit = auth?.user.role !== "dispatcher";
  const events = [...(e.events || [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  return (
    <>
      <Link className="back-link" to="/app/estimates">
        <ArrowLeft size={14} />
        All estimates
      </Link>
      <div className="detail-title">
        <div>
          <div className="eyebrow">
            {e.number}
            <Status status={e.status} />
            <Badge tone={e.temperature === "hot" ? "orange" : "neutral"}>
              {e.temperature === "hot" && <Flame size={10} />}{" "}
              {label(e.temperature)}
            </Badge>
          </div>
          <h1>{e.title}</h1>
          <p>
            <Link to={`/app/customers/${e.customerId}`}>{e.customerName}</Link>
            <span>·</span>
            <MapPin size={12} />
            {e.area}
            <span>·</span>Created {date(e.createdAt)}
          </p>
        </div>
        <div>
          <strong className="detail-money money">{money(e.amount)}</strong>
          <small>Estimate total · INR</small>
        </div>
      </div>
      <div className="detail-actions">
        {canEdit && (
          <>
            <Button
              variant="primary"
              onClick={() => {
                void action(
                  `/estimates/${e.id}/action`,
                  "POST",
                  { action: "start_follow_up" },
                  "Follow-up sequence started"
                ).catch(() => {});
              }}
            >
              <Play size={14} />
              Start follow-up
            </Button>
            <Button onClick={() => setBook(true)}>
              <CalendarDays size={14} />
              Book a visit
            </Button>
            <Button onClick={() => setConfirm({ estimate: e, status: "won" })}>
              <Check size={14} />
              Mark as won
            </Button>
          </>
        )}
        {!canEdit && (
          <Button onClick={() => setBook(true)}>
            <CalendarDays size={14} />
            Book a visit
          </Button>
        )}
        {canEdit && (
          <>
            <Button
              loading={linkBusy}
              onClick={async () => {
                setLinkBusy(true);
                try {
                  const link = await api<{ path: string }>(
                    `/estimates/${e.id}/public-link`,
                    "POST",
                    {}
                  );
                  const url = window.location.origin + link.path;
                  try {
                    await navigator.clipboard.writeText(url);
                    toast.success("Public estimate link copied");
                  } catch {
                    toast.info(url);
                  }
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : "Could not create a public link"
                  );
                } finally {
                  setLinkBusy(false);
                }
              }}
            >
              <Link2 size={14} />
              Copy public link
            </Button>
            <Button
              disabled={linkBusy}
              onClick={async () => {
                const preview = window.open("about:blank", "_blank");
                if (preview) preview.opener = null;
                setLinkBusy(true);
                try {
                  const link = await api<{ path: string }>(
                    `/estimates/${e.id}/public-link`,
                    "POST",
                    {}
                  );
                  if (preview) preview.location.href = link.path;
                  else window.location.assign(link.path);
                } catch (error) {
                  preview?.close();
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : "Could not create a public link"
                  );
                } finally {
                  setLinkBusy(false);
                }
              }}
            >
              <ExternalLink size={14} />
              Preview estimate
            </Button>
          </>
        )}
      </div>
      {e.status === "won" && (
        <div
          className={`attribution-banner ${e.attributed ? "is-recovered" : ""}`}
        >
          <ShieldCheck size={22} />
          <div>
            <strong>
              {e.attributed
                ? "This is work you won back."
                : "This win is not attributed to follow-up."}
            </strong>
            <p>
              {e.attributionReason ||
                "Attribution is based on the recorded touches, engagement and win window."}
            </p>
          </div>
          <strong className="money">{money(e.amount)}</strong>
          {["owner", "sales_manager"].includes(auth?.user.role || "") && (
            <Button
              onClick={() =>
                setOverride({ attributed: !e.attributed, note: "" })
              }
            >
              Review attribution
            </Button>
          )}
        </div>
      )}
      <div className="estimate-detail-grid">
        <div>
          <Panel>
            <div className="detail-tabs tabs">
              {["timeline", "line items"].map(t => (
                <button
                  key={t}
                  className={tab === t ? "active" : ""}
                  onClick={() => setTab(t)}
                >
                  {label(t)}
                  {t === "timeline" && <Badge>{events.length}</Badge>}
                </button>
              ))}
            </div>
            {tab === "timeline" ? (
              <div className="estimate-timeline">
                {events.length ? (
                  events.map((event, i) => (
                    <div className="timeline-event" key={event.id || i}>
                      <span className={`timeline-symbol symbol-${event.type}`}>
                        {event.type.includes("visit") ? (
                          <CalendarDays size={14} />
                        ) : event.type.includes("reply") ? (
                          <MessageSquare size={14} />
                        ) : event.type.includes("won") ||
                          event.type === "accepted" ? (
                          <Check size={14} />
                        ) : event.type.includes("touch") ? (
                          <Send size={14} />
                        ) : event.type.includes("view") ? (
                          <Globe size={14} />
                        ) : (
                          <FileText size={14} />
                        )}
                      </span>
                      <div>
                        <div className="timeline-event-head">
                          <strong>{label(event.type)}</strong>
                          <time>
                            {date(event.createdAt, {
                              day: "numeric",
                              month: "short",
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </time>
                        </div>
                        <p>{event.body}</p>
                        <small>
                          {event.actor === "ai" ? (
                            <Sparkles size={10} />
                          ) : (
                            <User size={10} />
                          )}{" "}
                          {label(event.actor || "System")}
                        </small>
                      </div>
                    </div>
                  ))
                ) : (
                  <EmptyState
                    title="Every step, in one place"
                    description="Start a follow-up or add a note to begin this estimate’s story."
                  />
                )}
                {canEdit && (
                  <form
                    className="timeline-note"
                    onSubmit={async event => {
                      event.preventDefault();
                      try {
                        await action(
                          `/estimates/${e.id}`,
                          "PATCH",
                          { note },
                          "Note added"
                        );
                        setNote("");
                      } catch {}
                    }}
                  >
                    <label htmlFor="estimate-note">Add an internal note</label>
                    <textarea
                      id="estimate-note"
                      placeholder="A detail your team should know…"
                      value={note}
                      onChange={ev => setNote(ev.target.value)}
                      required
                    />
                    <Button type="submit" disabled={!note.trim()}>
                      <Plus size={13} />
                      Add note
                    </Button>
                  </form>
                )}
              </div>
            ) : (
              <div
                className="line-items"
                tabIndex={0}
                role="region"
                aria-label="Estimate line items"
              >
                <table>
                  <thead>
                    <tr>
                      <th>Description</th>
                      <th className="text-right">Qty</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!e.items?.length && (
                      <tr>
                        <td colSpan={3}>
                          <p className="muted">
                            No line items recorded. The agreed estimate total is
                            shown below.
                          </p>
                        </td>
                      </tr>
                    )}
                    {e.items?.map((item, i) => (
                      <tr key={i}>
                        <td>{item.description}</td>
                        <td className="text-right">{item.quantity}</td>
                        <td className="money text-right">
                          {money(item.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={2}>
                        <strong>Estimate total</strong>
                      </td>
                      <td className="money text-right">
                        <strong>{money(e.amount)}</strong>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </Panel>
        </div>
        <aside className="detail-sidebar">
          <Panel title="The person behind the estimate">
            <div className="detail-customer">
              <Avatar name={e.customerName} />
              <div>
                <strong>{e.customerName}</strong>
                <span>
                  Prefers{" "}
                  {e.language === "kn"
                    ? "ಕನ್ನಡ"
                    : e.language === "hi"
                      ? "हिंदी"
                      : "English"}
                </span>
              </div>
              <Link
                to={`/app/customers/${e.customerId}`}
                aria-label="Open customer profile"
              >
                <ArrowUpRight size={15} />
              </Link>
            </div>
            <div className="customer-info">
              <span>
                <Phone size={13} />
                {e.phone}
              </span>
              <span>
                <MapPin size={13} />
                {e.area}, Karnataka
              </span>
              <span>
                <User size={13} />
                Assigned to {e.ownerName}
              </span>
            </div>
            {conversation && (
              <Link
                className="btn btn-secondary detail-full-button"
                to={`/app/inbox/${conversation.id}`}
              >
                <MessageSquare size={14} />
                Open conversation
                <ArrowUpRight size={13} />
              </Link>
            )}
          </Panel>
          <Panel
            title="Your follow-up co-pilot"
            action={
              <Badge tone={e.status === "following_up" ? "green" : "neutral"}>
                {e.status === "following_up" ? "Active" : "Paused"}
              </Badge>
            }
          >
            <div className="sequence-mini">
              <div>
                <Workflow size={17} />
                <span>
                  <strong>Estimate follow-up</strong>
                  <small>
                    {e.nextStep || "Respectful, multi-channel follow-up"}
                  </small>
                </span>
              </div>
              <p>
                <Clock3 size={12} />
                Sends 9 am–8 pm · Max 3 touches a week
              </p>
              {canEdit && !["won", "lost", "expired"].includes(e.status) && (
                <div className="sequence-mini-actions">
                  <Button
                    onClick={() => {
                      void action(
                        `/estimates/${e.id}/action`,
                        "POST",
                        {
                          action:
                            e.status === "following_up"
                              ? "pause"
                              : "start_follow_up",
                        },
                        e.status === "following_up"
                          ? "Follow-up paused"
                          : "Follow-up started"
                      ).catch(() => {});
                    }}
                  >
                    {e.status === "following_up" ? (
                      <Pause size={13} />
                    ) : (
                      <Play size={13} />
                    )}{" "}
                    {e.status === "following_up" ? "Pause" : "Resume"}
                  </Button>
                  <Button
                    onClick={() => {
                      void action(
                        `/estimates/${e.id}/action`,
                        "POST",
                        { action: "send_now" },
                        "Follow-up checked against sending rules"
                      ).catch(() => {});
                    }}
                  >
                    <Send size={13} />
                    Send now
                  </Button>
                </div>
              )}
            </div>
          </Panel>
          {visits.length > 0 && (
            <Panel title="The next step is booked">
              <div className="detail-visits">
                {visits.map(v => (
                  <div key={v.id}>
                    <CalendarDays size={17} />
                    <span>
                      <strong>
                        {date(v.startsAt, {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </strong>
                      <small>
                        {v.crewName} · {label(v.type)}
                      </small>
                    </span>
                    <Status status={v.status} />
                  </div>
                ))}
              </div>
            </Panel>
          )}
          {canEdit && (
            <div className="demo-simulator-card">
              <span>
                <Sparkles size={17} />
                <Badge>Demo tools</Badge>
              </span>
              <h3>What will the customer say?</h3>
              <p>
                Try a reply in English, Kannada or Hindi. See how your co-pilot
                handles it.
              </p>
              <Button onClick={() => setSimulate(true)}>
                Simulate customer reply
                <ArrowRight size={14} />
              </Button>
            </div>
          )}
          {canEdit && !["won", "lost"].includes(e.status) && (
            <Button
              variant="ghost"
              onClick={() => setConfirm({ estimate: e, status: "lost" })}
            >
              <X size={13} />
              Mark as lost
            </Button>
          )}
        </aside>
      </div>
      <SimulateReplyDialog
        open={simulate}
        onClose={() => setSimulate(false)}
        estimateId={e.id}
      />
      <BookVisitDialog
        open={book}
        onClose={() => setBook(false)}
        estimate={e}
      />
      <StatusDialog value={confirm} onClose={() => setConfirm(null)} />
      <Modal
        open={Boolean(override)}
        onClose={() => setOverride(null)}
        title="Review revenue attribution"
        description="Owner and manager overrides are recorded with an audit note. They update the recovered-revenue totals."
      >
        {override && (
          <form
            onSubmit={async event => {
              event.preventDefault();
              setOverrideBusy(true);
              try {
                await action(
                  `/estimates/${e.id}/attribution-override`,
                  "PATCH",
                  override,
                  "Attribution updated and audited"
                );
                setOverride(null);
              } catch {
                /* action shows error */
              } finally {
                setOverrideBusy(false);
              }
            }}
          >
            <label className="check-label">
              <input
                type="checkbox"
                checked={override.attributed}
                onChange={event =>
                  setOverride({ ...override, attributed: event.target.checked })
                }
              />
              Count as recovered revenue
            </label>
            <div className="field">
              <label htmlFor="attribution-note">Reason for override</label>
              <textarea
                id="attribution-note"
                value={override.note}
                minLength={10}
                maxLength={2000}
                required
                onChange={event =>
                  setOverride({ ...override, note: event.target.value })
                }
              />
              <small>
                Explain the evidence for this decision in at least 10
                characters.
              </small>
            </div>
            <div className="modal-actions">
              <Button type="button" onClick={() => setOverride(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={overrideBusy}
                disabled={override.note.trim().length < 10}
              >
                Save audited override
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
