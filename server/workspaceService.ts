import { sql } from "./db";
type Row = Record<string, any>;
const j = (s: any, f: any = {}) => {
  try {
    return s ? JSON.parse(String(s)) : f;
  } catch {
    return f;
  }
};
const iso = (v: any) => (v ? new Date(v).toISOString() : undefined);
export async function getWorkspace(
  orgId: string,
  userId: string,
  role: string
) {
  const rep = role === "sales_rep",
    dispatcher = role === "dispatcher",
    manage = ["owner", "sales_manager"].includes(role);
  const own = (alias = "e") => (rep ? ` AND ${alias}.owner_id=?` : "");
  const p = (...before: any[]) => (rep ? [...before, userId] : before);
  const visitRelated = dispatcher
    ? " AND EXISTS(SELECT 1 FROM kr_visits v WHERE v.org_id=c.org_id AND v.estimate_id=c.estimate_id)"
    : "";
  const [
    es,
    cs,
    convs,
    msgs,
    vs,
    ss,
    calls,
    imports,
    campaigns,
    activity,
    notes,
    crew,
    team,
    connectors,
    settings,
    tasks,
  ] = await Promise.all([
    sql<Row[]>(
      `SELECT e.*,c.name customer_name,c.phone,c.language,u.name owner_name FROM kr_estimates e JOIN kr_customers c ON c.id=e.customer_id AND c.org_id=e.org_id LEFT JOIN kr_users u ON u.id=e.owner_id WHERE e.org_id=?${own()} ORDER BY e.created_at DESC LIMIT 10000`,
      p(orgId)
    ),
    sql<Row[]>(
      `SELECT c.* FROM kr_customers c WHERE c.org_id=?${rep ? " AND EXISTS(SELECT 1 FROM kr_estimates e WHERE e.org_id=c.org_id AND e.customer_id=c.id AND e.owner_id=?)" : ""}${dispatcher ? " AND EXISTS(SELECT 1 FROM kr_visits v WHERE v.org_id=c.org_id AND v.customer_id=c.id)" : ""} ORDER BY c.created_at DESC LIMIT 10000`,
      p(orgId)
    ),
    sql<Row[]>(
      `SELECT c.*,cu.name customer_name FROM kr_conversations c JOIN kr_customers cu ON cu.id=c.customer_id AND cu.org_id=c.org_id LEFT JOIN kr_estimates e ON e.id=c.estimate_id AND e.org_id=c.org_id WHERE c.org_id=?${own()}${visitRelated} ORDER BY c.updated_at DESC`,
      p(orgId)
    ),
    sql<Row[]>(
      `SELECT m.* FROM kr_messages m JOIN kr_conversations c ON c.id=m.conversation_id AND c.org_id=m.org_id LEFT JOIN kr_estimates e ON e.id=c.estimate_id AND e.org_id=c.org_id WHERE m.org_id=?${own()}${visitRelated} ORDER BY m.created_at DESC LIMIT 4000`,
      p(orgId)
    ),
    sql<Row[]>(
      `SELECT v.*,c.name customer_name,cr.name crew_name,c.area FROM kr_visits v JOIN kr_customers c ON c.id=v.customer_id AND c.org_id=v.org_id JOIN kr_estimates e ON e.id=v.estimate_id AND e.org_id=v.org_id LEFT JOIN kr_crew cr ON cr.id=v.crew_id AND cr.org_id=v.org_id WHERE v.org_id=?${own()} ORDER BY v.starts_at`,
      p(orgId)
    ),
    manage
      ? sql<Row[]>(
          `SELECT s.*, (SELECT COUNT(*) FROM kr_enrollments n WHERE n.org_id=s.org_id AND n.sequence_id=s.id AND n.status='active') live_enrolled, (SELECT COUNT(*) FROM kr_enrollments n WHERE n.org_id=s.org_id AND n.sequence_id=s.id) live_total, (SELECT COUNT(DISTINCT n.estimate_id) FROM kr_enrollments n JOIN kr_engagements g ON g.org_id=n.org_id AND g.estimate_id=n.estimate_id WHERE n.org_id=s.org_id AND n.sequence_id=s.id AND g.type='reply') live_replies, (SELECT COALESCE(SUM(e.amount),0) FROM kr_enrollments n JOIN kr_estimates e ON e.id=n.estimate_id AND e.org_id=n.org_id WHERE n.org_id=s.org_id AND n.sequence_id=s.id AND e.status='won' AND e.attributed=1) live_recovered FROM kr_sequences s WHERE s.org_id=?`,
          [orgId]
        )
      : Promise.resolve([]),
    dispatcher
      ? Promise.resolve([])
      : sql<Row[]>(
          `SELECT ca.*,e.customer_id FROM kr_calls ca LEFT JOIN kr_estimates e ON e.id=ca.estimate_id AND e.org_id=ca.org_id WHERE ca.org_id=?${own()} ORDER BY ca.created_at DESC`,
          p(orgId)
        ),
    manage
      ? sql<Row[]>(
          "SELECT * FROM kr_imports WHERE org_id=? ORDER BY created_at DESC",
          [orgId]
        )
      : Promise.resolve([]),
    manage
      ? sql<Row[]>(
          `SELECT
             c.id,c.name,c.audience,c.status,c.created_at,
             (
               SELECT COUNT(DISTINCT t.id)
               FROM kr_campaign_estimates ce
               JOIN kr_touches t
                 ON t.org_id=ce.org_id AND t.estimate_id=ce.estimate_id
               WHERE ce.org_id=c.org_id
                 AND ce.campaign_id=c.id
                 AND t.sent_at>=c.created_at
             ) sent,
             (
               SELECT COUNT(DISTINCT ce.estimate_id)
               FROM kr_campaign_estimates ce
               WHERE ce.org_id=c.org_id
                 AND ce.campaign_id=c.id
                 AND (
                   EXISTS (
                     SELECT 1
                     FROM kr_engagements g
                     WHERE g.org_id=ce.org_id
                       AND g.estimate_id=ce.estimate_id
                       AND g.type IN ('reply','reply_received')
                       AND g.occurred_at>=c.created_at
                   )
                   OR EXISTS (
                     SELECT 1
                     FROM kr_conversations cv
                     JOIN kr_messages m
                       ON m.org_id=cv.org_id AND m.conversation_id=cv.id
                     WHERE cv.org_id=ce.org_id
                       AND cv.estimate_id=ce.estimate_id
                       AND m.direction='inbound'
                       AND m.created_at>=c.created_at
                   )
                 )
             ) replies,
             (
               SELECT COUNT(DISTINCT v.id)
               FROM kr_campaign_estimates ce
               JOIN kr_visits v
                 ON v.org_id=ce.org_id AND v.estimate_id=ce.estimate_id
               WHERE ce.org_id=c.org_id
                 AND ce.campaign_id=c.id
                 AND v.created_at>=c.created_at
                 AND v.status<>'cancelled'
             ) visits,
             (
               SELECT COALESCE(SUM(a.amount),0)
               FROM kr_campaign_estimates ce
               JOIN kr_attributions a
                 ON a.org_id=ce.org_id AND a.estimate_id=ce.estimate_id
               WHERE ce.org_id=c.org_id
                 AND ce.campaign_id=c.id
                 AND a.decided_at>=c.created_at
                 AND a.attributed=1
             ) recovered
           FROM kr_campaigns c
           WHERE c.org_id=?
           ORDER BY c.created_at DESC`,
          [orgId]
        )
      : Promise.resolve([]),
    manage
      ? sql<Row[]>(
          "SELECT * FROM kr_activity WHERE org_id=? ORDER BY created_at DESC LIMIT 400",
          [orgId]
        )
      : Promise.resolve([]),
    sql<Row[]>(
      "SELECT * FROM kr_notifications WHERE org_id=? AND (user_id IS NULL OR user_id=?) ORDER BY created_at DESC LIMIT 100",
      [orgId, userId]
    ),
    sql<Row[]>("SELECT * FROM kr_crew WHERE org_id=? AND active=1", [orgId]),
    manage
      ? sql<Row[]>(
          "SELECT DISTINCT u.id,u.name,u.email,m.role FROM kr_memberships m JOIN kr_users u ON u.id=m.user_id WHERE m.org_id=?",
          [orgId]
        )
      : Promise.resolve([]),
    manage
      ? sql<Row[]>("SELECT * FROM kr_connectors WHERE org_id=?", [orgId])
      : Promise.resolve([]),
    sql<Row[]>("SELECT section,value FROM kr_settings WHERE org_id=?", [orgId]),
    sql<Row[]>(
      `SELECT t.* FROM kr_tasks t WHERE t.org_id=?${rep ? " AND t.assigned_user_id=?" : ""} ORDER BY t.created_at DESC LIMIT 100`,
      p(orgId)
    ),
  ]);
  const estimates = es.map(e => ({
    id: e.id,
    number: e.number,
    customerId: e.customer_id,
    customerName: e.customer_name,
    title: e.title,
    jobType: e.job_type,
    amount: Number(e.amount),
    status: e.status,
    temperature: e.temperature,
    ownerId: e.owner_id,
    ownerName: e.owner_name,
    createdAt: iso(e.created_at),
    sentAt: iso(e.sent_at),
    lastTouchAt: iso(e.last_touch_at),
    lastReplyAt: iso(e.last_reply_at),
    wonAt: iso(e.won_at),
    validUntil: iso(e.valid_until),
    area: e.area,
    phone: e.phone,
    language: e.language,
    items: j(e.items, []),
    events: j(e.events, []),
    attributed: e.attributed === null ? undefined : Boolean(e.attributed),
    attributionReason: e.attribution_reason,
    nextStep: e.next_step,
  }));
  const conversations = convs.map(c => ({
    id: c.id,
    customerId: c.customer_id,
    customerName: c.customer_name,
    estimateId: c.estimate_id,
    channel: c.channel,
    status: c.status,
    unreadCount: c.unread_count,
    lastMessage: c.last_message,
    updatedAt: iso(c.updated_at),
    aiPaused: Boolean(c.ai_paused),
    classification: j(c.classification),
  }));
  const visits = vs.map(v => ({
    id: v.id,
    estimateId: v.estimate_id,
    customerId: v.customer_id,
    customerName: v.customer_name,
    title: v.type,
    crewId: v.crew_id,
    crewName: v.crew_name,
    startsAt: iso(v.starts_at),
    endsAt: iso(v.ends_at),
    status: v.status,
    area: v.area,
    type: v.type,
    bookedBy: v.booked_by,
  }));
  return {
    estimates,
    customers: cs.map(c => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      area: c.area,
      language: c.language,
      source: c.source,
      optedOut: Boolean(c.opted_out),
      lastServiceAt: iso(c.last_service_at),
    })),
    conversations,
    messages: msgs.map(m => ({
      id: m.id,
      conversationId: m.conversation_id,
      direction: m.direction,
      body: m.body,
      author: m.author,
      createdAt: iso(m.created_at),
      intent: m.intent,
      confidence: m.confidence,
    })),
    visits,
    crew: crew.map(c => ({ id: c.id, name: c.name, skills: j(c.skills, []) })),
    sequences: ss.map(s => ({
      id: s.id,
      name: s.name,
      purpose: s.purpose,
      active: Boolean(s.active),
      enrolled: Number(s.live_enrolled),
      replyRate: Number(s.live_total)
        ? Math.round((Number(s.live_replies) * 100) / Number(s.live_total))
        : 0,
      recovered: Number(s.live_recovered),
      steps: j(s.steps, []),
    })),
    calls: calls.map(c => ({
      id: c.id,
      customerName: c.customer_name,
      customerId: c.customer_id,
      estimateId: c.estimate_id,
      kind: c.kind,
      direction: c.direction,
      outcome: c.outcome,
      duration: c.duration,
      createdAt: iso(c.created_at),
      summary: c.summary,
      turns: j(c.turns, []),
    })),
    imports: imports.map(i => ({
      id: i.id,
      filename: i.filename,
      status: i.status,
      total: i.total,
      created: i.created,
      skipped: i.skipped,
      errors: i.errors,
      createdAt: iso(i.created_at),
    })),
    campaigns: campaigns.map(c => ({
      id: c.id,
      name: c.name,
      audience: c.audience,
      status: c.status,
      sent: c.sent,
      replies: c.replies,
      visits: c.visits,
      recovered: c.recovered,
    })),
    activity: activity.map(a => ({
      id: a.id,
      action: a.action,
      detail: a.detail,
      createdAt: iso(a.created_at),
      actor: a.actor,
    })),
    notifications: notes.map(n => ({
      id: n.id,
      title: n.title,
      body: n.body,
      readAt: iso(n.read_at),
      createdAt: iso(n.created_at),
    })),
    team,
    connectors: connectors.map(c => ({
      id: c.id,
      key: c.connector_key,
      status: c.status,
      lastSyncAt: iso(c.last_sync_at),
    })),
    settings: Object.fromEntries(settings.map(s => [s.section, j(s.value)])),
    tasks: tasks.map(t => ({
      id: t.id,
      title: t.title,
      detail: t.detail,
      status: t.status,
      estimateId: t.estimate_id,
      dueAt: iso(t.due_at),
    })),
    metrics: {
      recoveredRevenue: estimates
        .filter(e => e.status === "won" && e.attributed)
        .reduce((n, e) => n + e.amount, 0),
      openPipeline: estimates
        .filter(e =>
          ["open", "following_up", "replied", "visit_booked"].includes(e.status)
        )
        .reduce((n, e) => n + e.amount, 0),
      totalEstimates: estimates.length,
      won: estimates.filter(e => e.status === "won").length,
      repliesWaiting: conversations.filter(c => c.status === "needs_human")
        .length,
      visitsThisWeek: visits.filter(
        v =>
          new Date(v.startsAt ?? 0).getTime() >= Date.now() &&
          new Date(v.startsAt ?? 0).getTime() <= Date.now() + 7 * 86400000
      ).length,
    },
  };
}
