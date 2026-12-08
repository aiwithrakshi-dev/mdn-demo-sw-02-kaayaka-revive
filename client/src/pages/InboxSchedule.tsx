import { useState, useEffect, useRef } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  MessageSquare,
  Sparkles,
  Send,
  ArrowUpRight,
  CheckCheck,
  Phone,
  MapPin,
  User,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  List,
  LayoutGrid,
  Clock3,
  X,
  Check,
  ShieldCheck,
  ArrowLeft,
  StickyNote,
  Languages,
} from "lucide-react";
import {
  useWorkspace,
  useActions,
  useAuth,
  money,
  date,
  label,
  type Visit,
} from "@/lib/api";
import {
  PageHeader,
  Panel,
  Button,
  Badge,
  Status,
  Avatar,
  Modal,
  SearchInput,
  EmptyState,
  Loading,
  ErrorState,
  IconButton,
} from "@/components/primitives";
import { SimulateReplyDialog, BookVisitDialog } from "./Estimates";

type ActionError = {
  key: string;
  message: string;
  retry: () => Promise<void>;
};

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "This action could not be completed. Please try again.";
}

function InlineActionError({ error }: { error: ActionError }) {
  return (
    <p className="inline-action-error" role="alert">
      <span>{error.message}</span>
      <button type="button" onClick={() => void error.retry()}>
        Try again
      </button>
    </p>
  );
}

export function InboxPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: d, isPending, refetch } = useWorkspace();
  const { data: auth } = useAuth();
  const action = useActions();
  const [params, setParams] = useSearchParams();
  const filter = params.get("filter") || "all";
  const [q, setQ] = useState("");
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  const [simulate, setSimulate] = useState(false);
  const [book, setBook] = useState(false);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<ActionError | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const previousConversationId = useRef(id);
  useEffect(() => {
    const element = scroll.current;
    if (!element) return;
    const conversationChanged = previousConversationId.current !== id;
    previousConversationId.current = id;
    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollTo({
      top: element.scrollHeight,
      behavior: reducedMotion || conversationChanged ? "auto" : "smooth",
    });
  }, [id, d?.messages.length]);
  if (isPending && !d) {
    return <Loading variant="inbox" label="Loading inbox conversations" />;
  }
  if (!d) {
    return <ErrorState retry={() => void refetch()} />;
  }
  const conversations = d.conversations
    .filter(
      c =>
        (filter === "all" ||
          (filter === "needs_human" && c.status === "needs_human") ||
          (filter === "unread" && c.unreadCount > 0) ||
          (filter === "resolved" && c.status === "resolved") ||
          (filter === "open" && c.status === "open")) &&
        c.customerName.toLowerCase().includes(q.toLowerCase())
    )
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  const conversation =
    d.conversations.find(c => c.id === id) ||
    (!id ? conversations[0] : undefined);
  const messages = d.messages
    .filter(m => m.conversationId === conversation?.id)
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  const estimate = d.estimates.find(e => e.id === conversation?.estimateId);
  const customer = d.customers.find(c => c.id === conversation?.customerId);
  const customerArea = customer?.area || estimate?.area;
  const customerPhone = customer?.phone || estimate?.phone;
  const needsHuman = d.conversations.filter(
    c => c.status === "needs_human"
  ).length;
  const changeConversation = (cid: string) => {
    navigate(
      `/app/inbox/${cid}${params.toString() ? "?" + params.toString() : ""}`
    );
    setBody("");
    setActionError(null);
  };
  const runAction = async (
    key: string,
    request: () => Promise<unknown>,
    retry: () => Promise<void>
  ) => {
    setPendingAction(key);
    setActionError(null);
    try {
      await request();
      return true;
    } catch (error) {
      setActionError({ key, message: errorMessage(error), retry });
      return false;
    } finally {
      setPendingAction(current => (current === key ? null : current));
    }
  };
  const toggleConversationStatus = async () => {
    if (!conversation) return;
    const key = `conversation-status:${conversation.id}`;
    const resolved = conversation.status === "resolved";
    await runAction(
      key,
      () =>
        action(
          `/inbox/${conversation.id}`,
          "PATCH",
          { status: resolved ? "open" : "resolved" },
          resolved ? "Conversation reopened" : "Conversation resolved"
        ),
      toggleConversationStatus
    );
  };
  const toggleAi = async () => {
    if (!conversation) return;
    const key = `conversation-ai:${conversation.id}`;
    const paused = conversation.aiPaused;
    await runAction(
      key,
      () =>
        action(
          `/inbox/${conversation.id}`,
          "PATCH",
          { aiPaused: !paused },
          paused ? "AI co-pilot resumed" : "You’ve taken over the conversation"
        ),
      toggleAi
    );
  };
  const submitReply = async () => {
    if (!conversation || !body.trim()) return;
    const messageBody = body;
    const messageIsInternal = internal;
    const sent = await runAction(
      `send-reply:${conversation.id}`,
      () =>
        action(
          `/inbox/${conversation.id}/messages`,
          "POST",
          { body: messageBody, internal: messageIsInternal },
          messageIsInternal
            ? "Internal note added"
            : "Message sent through the simulated channel"
        ),
      submitReply
    );
    if (sent) setBody("");
  };
  return (
    <>
      <PageHeader
        title="Every conversation. One place."
        description="Let AI handle the routine. Step in where a person makes the difference."
      >
        <Badge tone="green">
          <span className="live-dot" />
          AI co-pilot is on
        </Badge>
        <Button onClick={() => setSimulate(true)} disabled={!conversation}>
          <Sparkles size={14} />
          Simulate a reply
        </Button>
      </PageHeader>
      <div className="inbox-filterbar">
        <div className="inbox-tabs">
          {[
            ["all", "All conversations"],
            ["needs_human", "Needs a human"],
            ["unread", "Unread"],
            ["open", "Open"],
            ["resolved", "Resolved"],
          ].map(([key, name]) => (
            <button
              key={key}
              className={filter === key ? "active" : ""}
              onClick={() => setParams(key === "all" ? {} : { filter: key })}
            >
              {name}
              {key === "needs_human" && <span>{needsHuman}</span>}
            </button>
          ))}
        </div>
        <span>
          <MessageSquare size={13} />
          WhatsApp, SMS, email & web
        </span>
      </div>
      <div
        className={`inbox-workspace ${id ? "has-conversation" : ""} ${mobileDetail ? "show-detail" : ""}`}
      >
        <aside className="conversation-list">
          <div className="conversation-search">
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="Find a conversation…"
            />
          </div>
          <div className="conversation-items">
            {conversations.slice(0, 100).map(c => (
              <button
                className={`conversation-item ${conversation?.id === c.id ? "selected" : ""}`}
                key={c.id}
                onClick={() => changeConversation(c.id)}
              >
                <Avatar name={c.customerName} />
                <span>
                  <span className="conversation-item-title">
                    <strong>{c.customerName}</strong>
                    <time>{date(c.updatedAt)}</time>
                  </span>
                  <span className="conversation-preview">{c.lastMessage}</span>
                  <span className="conversation-item-tags">
                    <small>
                      <MessageSquare size={9} />
                      {label(c.channel)}
                    </small>
                    {c.status === "needs_human" && (
                      <Badge tone="orange">Needs a human</Badge>
                    )}
                    {c.unreadCount > 0 && (
                      <b className="unread-badge">{c.unreadCount}</b>
                    )}
                  </span>
                </span>
              </button>
            ))}
            {!conversations.length && (
              <EmptyState
                title="All quiet here"
                description="Try another filter or search."
              />
            )}
          </div>
        </aside>
        {conversation ? (
          <>
            <section className="conversation-thread">
              <header className="thread-header">
                <IconButton
                  label="Back to conversations"
                  onClick={() => navigate("/app/inbox")}
                >
                  <ArrowLeft size={17} />
                </IconButton>
                <Avatar name={conversation.customerName} />
                <div>
                  <strong>{conversation.customerName}</strong>
                  <small>
                    <span className="live-dot" />
                    {label(conversation.channel)} conversation
                  </small>
                </div>
                <IconButton
                  label="View customer details"
                  onClick={() => setMobileDetail(v => !v)}
                >
                  <User size={17} />
                </IconButton>
                <Button
                  variant="ghost"
                  onClick={() => void toggleConversationStatus()}
                  loading={
                    pendingAction === `conversation-status:${conversation.id}`
                  }
                >
                  {conversation.status === "resolved" ? (
                    <MessageSquare size={14} />
                  ) : (
                    <Check size={14} />
                  )}{" "}
                  {conversation.status === "resolved" ? "Reopen" : "Resolve"}
                </Button>
              </header>
              {actionError?.key ===
                `conversation-status:${conversation.id}` && (
                <InlineActionError error={actionError} />
              )}
              <div
                className={`ai-thread-banner ${conversation.aiPaused ? "paused" : ""}`}
              >
                <span>
                  <Sparkles size={13} />
                  {conversation.aiPaused
                    ? "You’re in control. AI is paused."
                    : "AI co-pilot is helping with this conversation."}
                </span>
                <button
                  type="button"
                  disabled={
                    pendingAction === `conversation-ai:${conversation.id}`
                  }
                  onClick={() => void toggleAi()}
                >
                  {conversation.aiPaused ? "Resume AI" : "Take over"}
                  <ArrowRightMini />
                </button>
              </div>
              {actionError?.key === `conversation-ai:${conversation.id}` && (
                <InlineActionError error={actionError} />
              )}
              <div className="thread-messages" ref={scroll}>
                <div className="thread-date">
                  <span>Conversation history</span>
                </div>
                {estimate && (
                  <Link
                    className="thread-estimate"
                    to={`/app/estimates/${estimate.id}`}
                  >
                    <FileIcon />
                    <span>
                      <strong>{estimate.title}</strong>
                      <small>{estimate.number}</small>
                    </span>
                    <b className="money">{money(estimate.amount)}</b>
                    <ArrowUpRight size={14} />
                  </Link>
                )}
                {messages.map(m => (
                  <div
                    className={`message-row ${m.direction === "inbound" ? "inbound" : m.direction === "internal" ? "internal" : "outbound"}`}
                    key={m.id}
                  >
                    {m.direction === "inbound" && (
                      <Avatar name={conversation.customerName} />
                    )}
                    <div>
                      <div className="message-author">
                        {m.direction === "inbound" ? (
                          conversation.customerName
                        ) : m.author === "ai" ? (
                          <>
                            <Sparkles size={10} />
                            AI co-pilot
                          </>
                        ) : m.direction === "internal" ? (
                          "Internal note"
                        ) : (
                          auth?.user.name || "Your team"
                        )}
                      </div>
                      <div className="message-bubble">
                        <p>{m.body}</p>
                        <span className="message-time">
                          {date(m.createdAt, {
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                          {m.direction === "outbound" && (
                            <CheckCheck size={11} />
                          )}
                        </span>
                      </div>
                      {m.intent && m.direction === "inbound" && (
                        <div className="classification">
                          <Sparkles size={10} />
                          {label(m.intent)}
                          {m.confidence && (
                            <span>
                              ·{" "}
                              {Math.round(
                                m.confidence > 1
                                  ? m.confidence
                                  : m.confidence * 100
                              )}
                              % confidence
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {messages.length === 0 && (
                  <EmptyState
                    title="Start the conversation"
                    description="Send a helpful message or simulate a customer’s first reply."
                  />
                )}
              </div>
              <form
                className="reply-composer"
                onSubmit={e => {
                  e.preventDefault();
                  void submitReply();
                }}
              >
                <div className="composer-tabs">
                  <button
                    type="button"
                    className={!internal ? "active" : ""}
                    onClick={() => setInternal(false)}
                  >
                    <MessageSquare size={12} />
                    Reply
                  </button>
                  <button
                    type="button"
                    className={internal ? "active" : ""}
                    onClick={() => setInternal(true)}
                  >
                    <StickyNote size={12} />
                    Internal note
                  </button>
                  <span>
                    <Languages size={12} />
                    {customer?.language === "kn"
                      ? "ಕನ್ನಡ"
                      : customer?.language === "hi"
                        ? "हिंदी"
                        : "English"}
                  </span>
                </div>
                {actionError?.key === `send-reply:${conversation.id}` && (
                  <InlineActionError error={actionError} />
                )}
                {customer?.optedOut && !internal ? (
                  <p className="opted-out-warning">
                    <ShieldCheck size={15} />
                    This customer opted out. Outbound messages are blocked.
                  </p>
                ) : (
                  <textarea
                    aria-label={internal ? "Internal note" : "Your reply"}
                    placeholder={
                      internal
                        ? "A note for your team. The customer won’t see it."
                        : "Write a helpful reply…"
                    }
                    value={body}
                    onChange={e => setBody(e.target.value)}
                    required
                  />
                )}
                <div className="composer-bottom">
                  <span>
                    {internal
                      ? "Only your team can see this."
                      : "Simulated delivery · no real messages sent"}
                  </span>
                  <Button
                    variant="primary"
                    type="submit"
                    disabled={
                      !body.trim() || (!!customer?.optedOut && !internal)
                    }
                    loading={pendingAction === `send-reply:${conversation.id}`}
                  >
                    <Send size={13} />
                    {internal ? "Add note" : "Send reply"}
                  </Button>
                </div>
              </form>
            </section>
            <aside className="conversation-context">
              <button
                className="context-back"
                onClick={() => setMobileDetail(false)}
              >
                <ArrowLeft size={14} />
                Back to conversation
              </button>
              <div className="context-customer">
                <Avatar name={conversation.customerName} />
                <h3>{conversation.customerName}</h3>
                <span>
                  {customerArea
                    ? `${customerArea}, Karnataka`
                    : "Area not available"}
                </span>
                {customer?.id ? (
                  <Link
                    to={`/app/customers/${customer.id}`}
                    className="text-link"
                  >
                    View customer profile
                    <ArrowUpRight size={12} />
                  </Link>
                ) : (
                  <span className="context-profile-fallback">
                    Customer profile unavailable
                  </span>
                )}
              </div>
              <div className="context-section">
                <h4>Contact details</h4>
                <p>
                  <Phone size={12} />
                  {customerPhone || "No phone on file"}
                </p>
                <p>
                  <Languages size={12} />
                  {customer?.language === "kn"
                    ? "Kannada"
                    : customer?.language === "hi"
                      ? "Hindi"
                      : customer?.language
                        ? "English"
                        : "Language not set"}
                </p>
                <p>
                  <User size={12} />
                  {estimate?.ownerName || "Your team"}
                </p>
              </div>
              {estimate && (
                <div className="context-section">
                  <h4>Linked estimate</h4>
                  <Link
                    className="context-quote"
                    to={`/app/estimates/${estimate.id}`}
                  >
                    <small>
                      {estimate.number}
                      <ArrowUpRight size={12} />
                    </small>
                    <strong>{estimate.title}</strong>
                    <b className="money">{money(estimate.amount)}</b>
                    <Status status={estimate.status} />
                  </Link>
                  <Button onClick={() => setBook(true)}>
                    <CalendarDays size={12} />
                    Book a visit
                  </Button>
                </div>
              )}
              <div className="context-section">
                <h4>Conversation status</h4>
                <Status status={conversation.status} />
                <p className="context-safe">
                  <ShieldCheck size={12} />
                  Sending windows and opt-outs are respected.
                </p>
              </div>
              <div className="context-demo">
                <Sparkles size={15} />
                <p>
                  Try being the customer. Watch your co-pilot find the next
                  step.
                </p>
                <Button onClick={() => setSimulate(true)}>
                  Simulate a reply
                </Button>
              </div>
            </aside>
          </>
        ) : (
          <div className="inbox-no-selection">
            <EmptyState
              title="Pick up a conversation"
              description="Choose a customer on the left to see their messages and estimate."
            />
          </div>
        )}
      </div>
      {conversation && (
        <SimulateReplyDialog
          open={simulate}
          onClose={() => setSimulate(false)}
          conversationId={conversation.id}
        />
      )}{" "}
      {estimate && (
        <BookVisitDialog
          open={book}
          onClose={() => setBook(false)}
          estimate={estimate}
        />
      )}
    </>
  );
}
function FileIcon() {
  return (
    <span className="file-icon">
      <MessageSquare size={17} />
    </span>
  );
}
function ArrowRightMini() {
  return <ArrowUpRight size={11} />;
}

const addDays = (date: Date, days: number) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};
const isoDay = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
export function SchedulePage() {
  const { data: d, isPending, refetch } = useWorkspace();
  const action = useActions();
  const [start, setStart] = useState(() => {
    const today = new Date();
    today.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    return today;
  });
  const [view, setView] = useState("week");
  const [active, setActive] = useState<Visit | null>(null);
  const [book, setBook] = useState(false);
  const [estimateId, setEstimateId] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newCrew, setNewCrew] = useState("");
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<ActionError | null>(null);
  if (isPending && !d) {
    return <Loading variant="schedule" label="Loading schedule and visits" />;
  }
  if (!d) {
    return <ErrorState retry={() => void refetch()} />;
  }
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const displayed = d.visits.filter(v => {
    const day = isoDay(new Date(v.startsAt));
    return (
      day >= isoDay(start) &&
      day <= isoDay(addDays(start, 6)) &&
      v.status !== "cancelled"
    );
  });
  const estimate = d.estimates.find(e => e.id === estimateId);
  const openVisit = (v: Visit) => {
    setActive(v);
    const local = new Date(new Date(v.startsAt).getTime() + 330 * 60000);
    setNewDate(local.toISOString().slice(0, 16));
    setNewCrew(v.crewId);
    setActionError(null);
  };
  const runScheduleAction = async (
    key: string,
    request: () => Promise<unknown>,
    retry: () => Promise<void>
  ) => {
    setPendingAction(key);
    setActionError(null);
    try {
      await request();
      return true;
    } catch (error) {
      setActionError({ key, message: errorMessage(error), retry });
      return false;
    } finally {
      setPendingAction(current => (current === key ? null : current));
    }
  };
  const moveVisit = async (id: string, day: Date) => {
    const visit = d.visits.find(v => v.id === id);
    if (!visit) return;
    const old = new Date(visit.startsAt);
    const moved = new Date(day);
    moved.setHours(old.getHours(), old.getMinutes(), 0, 0);
    const key = `move-visit:${id}`;
    await runScheduleAction(
      key,
      () =>
        action(
          `/visits/${id}`,
          "PATCH",
          { startsAt: moved.toISOString() },
          "Visit moved. Crew availability checked."
        ),
      () => moveVisit(id, day)
    );
  };
  const saveVisit = async () => {
    if (!active) return;
    const visitId = active.id;
    const saved = await runScheduleAction(
      `save-visit:${visitId}`,
      () =>
        action(
          `/visits/${visitId}`,
          "PATCH",
          {
            startsAt: new Date(newDate + "+05:30").toISOString(),
            crewId: newCrew,
          },
          "Visit updated. Availability checked."
        ),
      saveVisit
    );
    if (saved) setActive(null);
  };
  const updateVisitStatus = async (status: "completed" | "cancelled") => {
    if (!active) return;
    const visitId = active.id;
    const key = `${status}-visit:${visitId}`;
    const updated = await runScheduleAction(
      key,
      () =>
        action(
          `/visits/${visitId}`,
          "PATCH",
          { status },
          status === "completed" ? "Visit marked completed" : "Visit cancelled"
        ),
      () => updateVisitStatus(status)
    );
    if (updated) setActive(null);
  };
  return (
    <>
      <PageHeader
        title="Good work starts with showing up"
        description="Your crew, your customers and the next step — all on the same page."
      >
        <Button variant="primary" onClick={() => setBook(true)}>
          <Plus size={15} />
          Book a visit
        </Button>
      </PageHeader>
      <div className="schedule-stats">
        <span>
          <span className="live-dot" />
          <strong>{displayed.length}</strong> visits this week
        </span>
        <span>
          <Sparkles size={13} />
          <strong>
            {displayed.filter(v => v.bookedBy !== "user").length}
          </strong>{" "}
          booked by AI or customers
        </span>
        <span>
          <UsersIcon />
          <strong>{d.crew.length}</strong> crew members
        </span>
      </div>
      <div className="schedule-toolbar">
        <div>
          <Button onClick={() => setStart(new Date())}>Today</Button>
          <IconButton
            label="Previous week"
            onClick={() => setStart(addDays(start, -7))}
          >
            <ChevronLeft size={16} />
          </IconButton>
          <IconButton
            label="Next week"
            onClick={() => setStart(addDays(start, 7))}
          >
            <ChevronRight size={16} />
          </IconButton>
          <h2>
            {date(start.toISOString())} –{" "}
            {date(addDays(start, 6).toISOString(), {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </h2>
        </div>
        <div className="view-toggle">
          <button
            className={view === "week" ? "active" : ""}
            onClick={() => setView("week")}
          >
            <LayoutGrid size={14} />
            Week
          </button>
          <button
            className={view === "list" ? "active" : ""}
            onClick={() => setView("list")}
          >
            <List size={14} />
            List
          </button>
        </div>
      </div>
      {actionError?.key.startsWith("move-visit:") && (
        <InlineActionError error={actionError} />
      )}
      <Panel>
        {view === "week" ? (
          <div className="schedule-calendar">
            <div className="calendar-grid calendar-header">
              <div>Crew member</div>
              {days.map(day => (
                <div
                  key={day.toISOString()}
                  className={
                    isoDay(day) === isoDay(new Date()) ? "is-today" : ""
                  }
                >
                  <span>
                    {day.toLocaleDateString("en-IN", { weekday: "short" })}
                  </span>
                  <b>{day.getDate()}</b>
                </div>
              ))}
            </div>
            {d.crew.map(crew => (
              <div className="calendar-grid crew-calendar-row" key={crew.id}>
                <div className="crew-name">
                  <Avatar name={crew.name || crew.fullName || "Crew"} />
                  <strong
                    className="crew-name-label"
                    title={crew.name || crew.fullName || "Crew"}
                  >
                    {crew.name || crew.fullName || "Crew"}
                  </strong>
                  <small
                    className="crew-skills"
                    title={(
                      crew.skills ||
                      crew.skillTags || ["Site visits"]
                    ).join(", ")}
                  >
                    {(crew.skills || crew.skillTags || ["Site visits"]).join(
                      ", "
                    )}
                  </small>
                </div>
                {days.map(day => (
                  <div
                    className="calendar-cell"
                    key={day.toISOString()}
                    onDragOver={e => e.preventDefault()}
                    onDrop={e => {
                      e.preventDefault();
                      void moveVisit(e.dataTransfer.getData("visit-id"), day);
                    }}
                  >
                    {displayed
                      .filter(
                        v =>
                          v.crewId === crew.id &&
                          isoDay(new Date(v.startsAt)) === isoDay(day)
                      )
                      .map(v => (
                        <button
                          key={v.id}
                          className={`visit-card visit-${v.type} ${v.status === "completed" ? "completed" : ""}`}
                          onClick={() => openVisit(v)}
                          disabled={pendingAction === `move-visit:${v.id}`}
                          aria-busy={pendingAction === `move-visit:${v.id}`}
                          draggable={pendingAction !== `move-visit:${v.id}`}
                          onDragStart={event =>
                            event.dataTransfer.setData("visit-id", v.id)
                          }
                        >
                          <span>
                            <Clock3 size={9} />
                            {new Date(v.startsAt).toLocaleTimeString("en-IN", {
                              hour: "numeric",
                              minute: "2-digit",
                              timeZone: "Asia/Kolkata",
                            })}
                            {v.bookedBy !== "user" && <Sparkles size={10} />}
                          </span>
                          <strong
                            className="visit-card-customer"
                            title={v.customerName || "Customer not available"}
                          >
                            {v.customerName || "Customer not available"}
                          </strong>
                          <small
                            className="visit-card-type"
                            title={label(v.type)}
                          >
                            {label(v.type)}
                          </small>
                          <p
                            className="visit-card-area"
                            title={v.area || "Area not available"}
                          >
                            <MapPin size={9} />
                            {v.area || "Area not available"}
                          </p>
                        </button>
                      ))}
                    <button
                      className="empty-slot"
                      aria-label={`Book visit for ${crew.name || crew.fullName} on ${date(day.toISOString())}`}
                      onClick={() => setBook(true)}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <VisitList visits={displayed} onOpen={openVisit} />
        )}
        <div className="calendar-mobile-list">
          <VisitList visits={displayed} onOpen={openVisit} />
        </div>
      </Panel>
      <div className="schedule-legend">
        <span>
          <i />
          Inspection / survey
        </span>
        <span>
          <i />
          Installation
        </span>
        <span>
          <i />
          Service
        </span>
        <span>
          <Sparkles size={12} />
          Booked by AI or customer
        </span>
        <span className="muted">45-minute travel buffers are protected.</span>
      </div>
      <Modal
        open={book}
        onClose={() => {
          setBook(false);
          setEstimateId("");
        }}
        title="Let’s find a time that works"
        description="Select the estimate, then choose an available slot for a qualified crew member."
      >
        <div className="field">
          <label htmlFor="booking-estimate">Estimate</label>
          <select
            id="booking-estimate"
            value={estimateId}
            onChange={e => setEstimateId(e.target.value)}
          >
            <option value="">Choose a customer and estimate</option>
            {d.estimates
              .filter(e => !["won", "lost", "expired"].includes(e.status))
              .slice(0, 100)
              .map(e => (
                <option value={e.id} key={e.id}>
                  {e.customerName} · {e.title}
                </option>
              ))}
          </select>
        </div>
        <div className="modal-actions">
          <Button onClick={() => setBook(false)}>Keep for later</Button>
          <Button
            variant="primary"
            disabled={!estimate}
            onClick={() => setBook(false)}
          >
            Find available slots
            <ArrowUpRight size={14} />
          </Button>
        </div>
      </Modal>
      {estimate && !book && (
        <BookVisitDialog
          open={!!estimateId}
          onClose={() => setEstimateId("")}
          estimate={estimate}
        />
      )}
      <Modal
        open={!!active}
        onClose={() => setActive(null)}
        title={
          active
            ? `${label(active.type)} with ${active.customerName || "Customer"}`
            : "Visit details"
        }
        description={
          active
            ? `${active.area || "Area not available"} · ${active.title || "Visit details"}`
            : undefined
        }
      >
        {active && (
          <>
            <div className="visit-details-status">
              <Status status={active.status} />
              <Badge tone="blue">Booked by {label(active.bookedBy)}</Badge>
            </div>
            <form
              onSubmit={e => {
                e.preventDefault();
                void saveVisit();
              }}
            >
              {actionError?.key === `save-visit:${active.id}` && (
                <InlineActionError error={actionError} />
              )}
              <div className="field">
                <label htmlFor="visit-time">Visit date and time (India)</label>
                <input
                  id="visit-time"
                  type="datetime-local"
                  required
                  value={newDate}
                  onChange={e => setNewDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="visit-crew">Crew member</label>
                <select
                  id="visit-crew"
                  value={newCrew}
                  onChange={e => setNewCrew(e.target.value)}
                >
                  {d.crew.map(c => (
                    <option value={c.id} key={c.id}>
                      {c.name || c.fullName || "Crew member"}
                    </option>
                  ))}
                </select>
              </div>
              {active.estimateId ? (
                <Link
                  className="text-link"
                  to={`/app/estimates/${active.estimateId}`}
                >
                  View linked estimate
                  <ArrowUpRight size={13} />
                </Link>
              ) : (
                <span className="context-profile-fallback">
                  No linked estimate
                </span>
              )}
              <div className="visit-status-actions">
                <Button
                  type="button"
                  onClick={() => void updateVisitStatus("completed")}
                  loading={pendingAction === `completed-visit:${active.id}`}
                >
                  <Check size={13} />
                  Mark completed
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => void updateVisitStatus("cancelled")}
                  loading={pendingAction === `cancelled-visit:${active.id}`}
                >
                  <X size={13} />
                  Cancel visit
                </Button>
              </div>
              {(actionError?.key === `completed-visit:${active.id}` ||
                actionError?.key === `cancelled-visit:${active.id}`) && (
                <InlineActionError error={actionError} />
              )}
              <div className="modal-actions">
                <Button type="button" onClick={() => setActive(null)}>
                  Close details
                </Button>
                <Button
                  variant="primary"
                  type="submit"
                  loading={pendingAction === `save-visit:${active.id}`}
                >
                  Save changes
                </Button>
              </div>
            </form>
          </>
        )}
      </Modal>
    </>
  );
}
function UsersIcon() {
  return <User size={13} />;
}
function VisitList({
  visits,
  onOpen,
}: {
  visits: Visit[];
  onOpen: (v: Visit) => void;
}) {
  return visits.length ? (
    <div className="schedule-list">
      {[...visits]
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .map(v => (
          <button key={v.id} onClick={() => onOpen(v)}>
            <span className="list-visit-date">
              <strong>{new Date(v.startsAt).getDate()}</strong>
              <small>{date(v.startsAt, { month: "short" })}</small>
            </span>
            <span className="list-visit-summary">
              <strong
                className="list-visit-customer"
                title={v.customerName || "Customer not available"}
              >
                {v.customerName || "Customer not available"}
              </strong>
              <small
                className="list-visit-meta"
                title={`${label(v.type)} · ${v.area || "Area not available"}`}
              >
                {label(v.type)} · {v.area || "Area not available"}
              </small>
            </span>
            <span className="list-visit-time">
              <strong>
                {new Date(v.startsAt).toLocaleTimeString("en-IN", {
                  hour: "numeric",
                  minute: "2-digit",
                  timeZone: "Asia/Kolkata",
                })}
              </strong>
              <small title={v.crewName || "Crew not assigned"}>
                {v.crewName || "Crew not assigned"}
              </small>
            </span>
            <span className="list-visit-status" title={label(v.status)}>
              <Status status={v.status} />
            </span>
            <ChevronRight size={15} />
          </button>
        ))}
    </div>
  ) : (
    <EmptyState
      title="A little breathing room this week"
      description="Book a visit from an estimate or move forward to see your upcoming work."
    />
  );
}
