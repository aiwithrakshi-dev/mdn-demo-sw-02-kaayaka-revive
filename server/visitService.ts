import { randomUUID } from "node:crypto";
import { sql, transaction } from "./db";
import {
  findVisitSlots,
  type BusinessHours,
  type CrewMember,
  type ExistingVisit,
  type TimeWindow,
  type VisitOrganization,
  type VisitSlot,
} from "@shared/recoveryEngine";

type Row = Record<string, any>;

type VisitServiceOptions = {
  orgId: string;
  estimateId?: string;
  from?: Date | string;
  to?: Date | string;
  preferredWindow?: TimeWindow;
  limit?: number;
};

type BookVisitOptions = {
  orgId: string;
  estimateId: string;
  startsAt: Date | string;
  crewId?: string;
  bookedBy?: string;
  moveVisitId?: string;
};

type SerializedVisitSlot = {
  startsAt: string;
  endsAt: string;
  crewId: string;
  crewName?: string;
};

export class VisitServiceError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "VisitServiceError";
    this.code = code;
    this.status = status;
  }
}

const DEFAULT_BUSINESS_HOURS: BusinessHours = {
  1: { start: "09:00", end: "18:00" },
  2: { start: "09:00", end: "18:00" },
  3: { start: "09:00", end: "18:00" },
  4: { start: "09:00", end: "18:00" },
  5: { start: "09:00", end: "18:00" },
  6: { start: "09:00", end: "18:00" },
};

const VISIT_SKILL_BY_BUSINESS_TYPE: Record<string, string> = {
  hvac: "inspection",
  solar: "survey",
  interiors: "measurement",
  plumbing_electrical: "sitecheck",
};

const VISIT_NAME_BY_BUSINESS_TYPE: Record<string, string> = {
  hvac: "Inspection",
  solar: "Site survey",
  interiors: "Measurement visit",
  plumbing_electrical: "Site check",
};

const VISIT_SKILL_ALIASES: Array<[string, string]> = [
  ["site check", "sitecheck"],
  ["sitecheck", "sitecheck"],
  ["site-check", "sitecheck"],
  ["inspection", "inspection"],
  ["inspect", "inspection"],
  ["survey", "survey"],
  ["measurement", "measurement"],
  ["measure", "measurement"],
  ["installation", "installation"],
  ["service", "service"],
  ["carpentry", "carpentry"],
];

const activeVisitStatuses = "('cancelled','no_show')";

function id(prefix: string): string {
  return `${prefix}_${randomUUID().replaceAll("-", "")}`;
}

function json(value: unknown, fallback: any): any {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(String(value));
  } catch {
    return fallback;
  }
}

function normalizedText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u200c\u200d]/gu, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function dateOrThrow(
  value: Date | string | undefined,
  code = "INVALID_DATE"
): Date | undefined {
  if (value === undefined) return undefined;
  const date =
    value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (Number.isNaN(date.getTime()))
    throw new VisitServiceError(code, "The visit date is invalid.");
  return date;
}

function weekdayNumber(value: unknown): number | undefined {
  if (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 6
  )
    return value;
  const key = normalizedText(value);
  if (/^[0-6]$/u.test(key)) return Number(key);
  const names: Record<string, number> = {
    sun: 0,
    sunday: 0,
    mon: 1,
    monday: 1,
    tue: 2,
    tues: 2,
    tuesday: 2,
    wed: 3,
    wednesday: 3,
    thu: 4,
    thurs: 4,
    thursday: 4,
    fri: 5,
    friday: 5,
    sat: 6,
    saturday: 6,
  };
  return names[key];
}

function timeWindow(value: unknown): TimeWindow | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const record = value as Record<string, unknown>;
  const start =
    record.start ?? record.startsAt ?? record.startTime ?? record.open;
  const end = record.end ?? record.endsAt ?? record.endTime ?? record.close;
  if (start === undefined || end === undefined) return undefined;
  return { start: String(start), end: String(end) };
}

/** Normalize common persisted weekday/hour JSON shapes into recoveryEngine's shape. */
export function normalizeBusinessHours(
  value: unknown,
  fallback: BusinessHours = DEFAULT_BUSINESS_HOURS
): BusinessHours {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const result: BusinessHours = { ...fallback };
  for (const [key, raw] of Object.entries(source)) {
    const weekday = weekdayNumber(key);
    if (weekday === undefined) continue;
    const windows = Array.isArray(raw)
      ? (raw.map(timeWindow).filter(Boolean) as TimeWindow[])
      : timeWindow(raw);
    if (windows && (Array.isArray(windows) ? windows.length > 0 : true))
      result[weekday] = windows as TimeWindow | TimeWindow[];
  }
  return result;
}

function firstNested(source: unknown, keys: string[]): unknown {
  if (!source || typeof source !== "object" || Array.isArray(source))
    return undefined;
  const record = source as Record<string, unknown>;
  for (const key of keys) if (record[key] !== undefined) return record[key];
  return undefined;
}

function scheduleValue(...sources: unknown[]): unknown {
  const keys = ["businessHours", "business_hours", "hours", "schedule"];
  for (const source of sources) {
    if (
      source &&
      typeof source === "object" &&
      !Array.isArray(source) &&
      Object.keys(source as object).some(
        key => weekdayNumber(key) !== undefined
      )
    )
      return source;
    const direct = firstNested(source, keys);
    if (direct !== undefined) return direct;
    const business = firstNested(source, ["business", "availability"]);
    const nested = firstNested(business, keys);
    if (nested !== undefined) return nested;
  }
  return undefined;
}

function holidayValues(...sources: unknown[]): Array<string | Date> {
  const holidays: Array<string | Date> = [];
  for (const source of sources) {
    if (Array.isArray(source)) {
      for (const holiday of source)
        if (typeof holiday === "string" || holiday instanceof Date)
          holidays.push(holiday);
    }
    const value = firstNested(source, [
      "holidays",
      "holidayDates",
      "closedDates",
      "closed_dates",
    ]);
    if (Array.isArray(value)) {
      for (const holiday of value) {
        if (typeof holiday === "string" || holiday instanceof Date)
          holidays.push(holiday);
        else if (holiday && typeof holiday === "object") {
          const date =
            (holiday as Record<string, unknown>).date ??
            (holiday as Record<string, unknown>).day;
          if (typeof date === "string") holidays.push(date);
        }
      }
    }
  }
  return holidays;
}

function crewParts(row: Row): { skills: string[]; hours?: BusinessHours } {
  const raw = json(row.skills, []);
  const skillList = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.skills)
      ? raw.skills
      : Array.isArray(raw?.skillTags)
        ? raw.skillTags
        : Array.isArray(raw?.tags)
          ? raw.tags
          : [];
  const hoursValue =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw.hours ??
        raw.crewHours ??
        raw.crew_hours ??
        raw.businessHours ??
        raw.business_hours ??
        raw.availability)
      : (row.hours ?? row.crew_hours ?? row.crewHours ?? row.business_hours);
  return {
    skills: skillList.map((skill: unknown) => {
      const normalized = normalizedText(skill);
      return (
        VISIT_SKILL_ALIASES.find(([alias]) => normalized === alias)?.[1] ??
        normalized
      );
    }),
    hours: hoursValue ? normalizeBusinessHours(hoursValue) : undefined,
  };
}

function targetVisitSkill(
  orgType: string | undefined,
  jobType?: string,
  visitType?: string
): string {
  const requested = normalizedText(visitType);
  const job = normalizedText(jobType);
  for (const [term, skill] of VISIT_SKILL_ALIASES) {
    if (requested === term || requested.includes(term)) return skill;
  }
  const businessSkill = VISIT_SKILL_BY_BUSINESS_TYPE[orgType ?? ""];
  if (businessSkill) return businessSkill;
  for (const [term, skill] of VISIT_SKILL_ALIASES) {
    if (job.includes(term)) return skill;
  }
  return "inspection";
}

/** Resolve the persisted display name and canonical crew skill for an estimate/org. */
export function resolveVisitType(
  orgType: string | undefined,
  jobType?: string,
  explicitType?: string
): { skill: string; name: string } {
  const skill = targetVisitSkill(orgType, jobType, explicitType);
  return {
    skill,
    name:
      VISIT_NAME_BY_BUSINESS_TYPE[orgType ?? ""] ??
      skill[0].toUpperCase() + skill.slice(1),
  };
}

function serializeVisitSlot(slot: VisitSlot): SerializedVisitSlot {
  return {
    startsAt: slot.startsAt.toISOString(),
    endsAt: slot.endsAt.toISOString(),
    crewId: slot.crewId,
    ...(slot.crewName ? { crewName: slot.crewName } : {}),
  };
}

export function serializeVisitSlots(slots: VisitSlot[]): SerializedVisitSlot[] {
  return slots.map(serializeVisitSlot);
}

function toExistingVisits(rows: Row[]): ExistingVisit[] {
  return rows.map(row => ({
    id: String(row.id ?? ""),
    crewId: String(row.crew_id),
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
  })) as Array<ExistingVisit & { id: string }>;
}

function buildOrganization(
  row: Row,
  settingsRows: Row[]
): { org: VisitOrganization; orgType: string } {
  const orgSettings = json(row.settings, {});
  const sectionSettings = settingsRows.map(setting => json(setting.value, {}));
  const rowHours = json(row.business_hours ?? row.businessHours, undefined);
  const rowHolidays = json(row.holidays ?? row.holiday_dates, undefined);
  const hours = normalizeBusinessHours(
    scheduleValue(rowHours, row, orgSettings, ...sectionSettings)
  );
  return {
    org: {
      timezone: row.timezone || "Asia/Kolkata",
      businessHours: hours,
      holidays: holidayValues(
        rowHolidays,
        row,
        orgSettings,
        ...sectionSettings
      ),
    },
    orgType: String(row.type ?? ""),
  };
}

async function loadSchedule(orgId: string): Promise<{
  row: Row;
  settingsRows: Row[];
  crews: CrewMember[];
  visits: ExistingVisit[];
  orgType: string;
  org: VisitOrganization;
}> {
  const orgRows = await sql<Row[]>(
    "SELECT * FROM kr_organizations WHERE id=? LIMIT 1",
    [orgId]
  );
  const row = orgRows[0];
  if (!row)
    throw new VisitServiceError(
      "ORGANIZATION_NOT_FOUND",
      "Organization not found.",
      404
    );
  const [settingsRows, crewRows, visitRows] = await Promise.all([
    sql<Row[]>("SELECT * FROM kr_settings WHERE org_id=?", [orgId]),
    sql<Row[]>(
      "SELECT * FROM kr_crew WHERE org_id=? AND active=1 ORDER BY id",
      [orgId]
    ),
    sql<Row[]>(
      `SELECT id,crew_id,starts_at,ends_at,status FROM kr_visits WHERE org_id=? AND status NOT IN ${activeVisitStatuses}`,
      [orgId]
    ),
  ]);
  const { org, orgType } = buildOrganization(row, settingsRows);
  return {
    row,
    settingsRows,
    org,
    orgType,
    crews: crewRows.map(crew => {
      const parts = crewParts(crew);
      return {
        id: String(crew.id),
        name: String(crew.name ?? ""),
        skills: parts.skills,
        hours: parts.hours,
      };
    }),
    visits: toExistingVisits(visitRows),
  };
}

async function estimateForOrg(orgId: string, estimateId: string): Promise<Row> {
  const rows = await sql<Row[]>(
    "SELECT e.*,o.type org_type,o.timezone,o.settings org_settings FROM kr_estimates e JOIN kr_organizations o ON o.id=e.org_id WHERE e.org_id=? AND e.id=? LIMIT 1",
    [orgId, estimateId]
  );
  if (!rows[0])
    throw new VisitServiceError(
      "ESTIMATE_NOT_FOUND",
      "Estimate not found.",
      404
    );
  return rows[0];
}

function slotAtStart(
  slots: VisitSlot[],
  startsAt: Date,
  crewId?: string
): VisitSlot | undefined {
  return slots.find(
    slot =>
      slot.startsAt.getTime() === startsAt.getTime() &&
      (!crewId || slot.crewId === crewId)
  );
}

function assertExactOfferedSlot(
  schedule: Awaited<ReturnType<typeof loadSchedule>>,
  startsAt: Date,
  visitSkill: string,
  crewId?: string,
  moveVisitId?: string
): VisitSlot {
  if (
    startsAt.getSeconds() !== 0 ||
    startsAt.getMilliseconds() !== 0 ||
    startsAt.getMinutes() % 30 !== 0
  ) {
    throw new VisitServiceError(
      "INVALID_SLOT",
      "Choose a slot on the 30-minute grid."
    );
  }
  // The service excludes the moving visit from the preflight view; the transaction still
  // excludes it again in its locked conflict query.
  const filteredVisits = moveVisitId
    ? schedule.visits.filter(
        visit => (visit as ExistingVisit & { id?: string }).id !== moveVisitId
      )
    : schedule.visits;
  const result = findVisitSlots({
    org: schedule.org,
    visitType: visitSkill,
    crew: schedule.crews,
    visits: filteredVisits,
    from: startsAt,
    to: new Date(startsAt.getTime() + 60 * 60_000),
    limit: schedule.crews.length || 1,
  });
  const slot = slotAtStart(result.slots, startsAt, crewId);
  if (!slot) {
    if (crewId && !schedule.crews.some(crew => crew.id === crewId))
      throw new VisitServiceError(
        "CREW_NOT_FOUND",
        "Crew member not found or inactive.",
        404
      );
    if (
      crewId &&
      !schedule.crews
        .find(crew => crew.id === crewId)
        ?.skills.some(skill =>
          normalizedText(skill).includes(normalizedText(visitSkill))
        )
    ) {
      throw new VisitServiceError(
        "CREW_NOT_QUALIFIED",
        "That crew member is not qualified for this visit type."
      );
    }
    throw new VisitServiceError(
      "INVALID_SLOT",
      "That time is not an available offered slot."
    );
  }
  return slot;
}

export async function getVisitSlots(
  options: VisitServiceOptions
): Promise<SerializedVisitSlot[]> {
  if (!options.orgId)
    throw new VisitServiceError(
      "ORGANIZATION_NOT_FOUND",
      "Organization not found.",
      404
    );
  const schedule = await loadSchedule(options.orgId);
  const estimate = options.estimateId
    ? await estimateForOrg(options.orgId, options.estimateId)
    : undefined;
  const visitType = resolveVisitType(
    schedule.orgType,
    estimate?.job_type
  ).skill;
  const now = new Date();
  const from = dateOrThrow(options.from) ?? now;
  const to =
    dateOrThrow(options.to) ?? new Date(now.getTime() + 21 * 86_400_000);
  const limit = Math.max(1, Math.min(50, Math.trunc(options.limit ?? 3)));
  const result = findVisitSlots({
    org: schedule.org,
    visitType,
    crew: schedule.crews,
    visits: schedule.visits,
    from,
    to,
    preferredWindow: options.preferredWindow,
    limit,
  });
  return serializeVisitSlots(result.slots);
}

export async function bookVisit(options: BookVisitOptions): Promise<string> {
  const startsAt = dateOrThrow(options.startsAt);
  if (!startsAt)
    throw new VisitServiceError(
      "INVALID_DATE",
      "A visit start time is required."
    );
  const schedule = await loadSchedule(options.orgId);
  const estimate = await estimateForOrg(options.orgId, options.estimateId);
  const moving = options.moveVisitId
    ? (
        await sql<Row[]>(
          "SELECT * FROM kr_visits WHERE org_id=? AND id=? LIMIT 1",
          [options.orgId, options.moveVisitId]
        )
      )[0]
    : undefined;
  if (options.moveVisitId && !moving)
    throw new VisitServiceError("VISIT_NOT_FOUND", "Visit not found.", 404);
  const requestedCrewId = options.crewId ?? moving?.crew_id;
  const resolvedType = resolveVisitType(
    schedule.orgType,
    estimate.job_type,
    moving?.type
  );
  const offered = assertExactOfferedSlot(
    schedule,
    startsAt,
    resolvedType.skill,
    requestedCrewId,
    options.moveVisitId
  );
  const end = offered.endsAt;
  const bookedBy = options.bookedBy || "user";

  return transaction(async connection => {
    const estimateRows = (
      await connection.execute(
        "SELECT e.*,o.type org_type,o.timezone,o.settings org_settings FROM kr_estimates e JOIN kr_organizations o ON o.id=e.org_id WHERE e.org_id=? AND e.id=? LIMIT 1 FOR UPDATE",
        [options.orgId, options.estimateId]
      )
    )[0] as Row[];
    const lockedEstimate = estimateRows[0];
    if (!lockedEstimate)
      throw new VisitServiceError(
        "ESTIMATE_NOT_FOUND",
        "Estimate not found.",
        404
      );

    let lockedMoving: Row | undefined;
    if (options.moveVisitId) {
      const movingRows = (
        await connection.execute(
          "SELECT * FROM kr_visits WHERE org_id=? AND id=? LIMIT 1 FOR UPDATE",
          [options.orgId, options.moveVisitId]
        )
      )[0] as Row[];
      lockedMoving = movingRows[0];
      if (!lockedMoving)
        throw new VisitServiceError("VISIT_NOT_FOUND", "Visit not found.", 404);
      if (lockedMoving.estimate_id !== options.estimateId)
        throw new VisitServiceError(
          "VISIT_ESTIMATE_MISMATCH",
          "The visit is linked to a different estimate."
        );
    }

    const lockedCrewRows = (
      await connection.execute(
        "SELECT * FROM kr_crew WHERE org_id=? AND id=? AND active=1 LIMIT 1 FOR UPDATE",
        [options.orgId, offered.crewId]
      )
    )[0] as Row[];
    if (!lockedCrewRows[0])
      throw new VisitServiceError(
        "CREW_NOT_FOUND",
        "Crew member not found or inactive.",
        404
      );

    const currentVisitRows = (
      await connection.execute(
        `SELECT id,crew_id,starts_at,ends_at,status FROM kr_visits WHERE org_id=? AND status NOT IN ${activeVisitStatuses}`,
        [options.orgId]
      )
    )[0] as Row[];
    const currentVisits = toExistingVisits(currentVisitRows).filter(
      visit =>
        (visit as ExistingVisit & { id?: string }).id !== options.moveVisitId
    );
    const lockedCrew = lockedCrewRows[0];
    const lockedCrewParts = crewParts(lockedCrew);
    const currentCrews = schedule.crews.map(crew =>
      crew.id === offered.crewId
        ? {
            id: String(lockedCrew.id),
            name: String(lockedCrew.name ?? crew.name ?? ""),
            skills: lockedCrewParts.skills,
            hours: lockedCrewParts.hours,
          }
        : crew
    );
    const rechecked = findVisitSlots({
      org: schedule.org,
      visitType: resolvedType.skill,
      crew: currentCrews,
      visits: currentVisits,
      from: startsAt,
      to: end,
      limit: currentCrews.length || 1,
    });
    if (!slotAtStart(rechecked.slots, startsAt, offered.crewId)) {
      throw new VisitServiceError(
        "INVALID_SLOT",
        "That time is no longer an available offered slot."
      );
    }

    const clashes = (
      await connection.execute(
        `SELECT id FROM kr_visits WHERE org_id=? AND crew_id=? AND id<>? AND status NOT IN ${activeVisitStatuses} AND starts_at < DATE_ADD(?,INTERVAL 45 MINUTE) AND ends_at > DATE_SUB(?,INTERVAL 45 MINUTE) LIMIT 1`,
        [
          options.orgId,
          offered.crewId,
          options.moveVisitId ?? "",
          end,
          startsAt,
        ]
      )
    )[0] as Row[];
    if (clashes[0])
      throw new VisitServiceError(
        "VISIT_SLOT_TAKEN",
        "That slot was just booked. Pick another time.",
        409
      );

    const visitId = lockedMoving?.id ?? id("visit");
    const type =
      lockedMoving?.type ??
      VISIT_NAME_BY_BUSINESS_TYPE[schedule.orgType] ??
      resolvedType.name;
    if (lockedMoving) {
      await connection.execute(
        "UPDATE kr_visits SET crew_id=?,starts_at=?,ends_at=? WHERE org_id=? AND id=?",
        [offered.crewId, startsAt, end, options.orgId, visitId]
      );
    } else {
      await connection.execute(
        "INSERT INTO kr_visits (id,org_id,estimate_id,customer_id,crew_id,starts_at,ends_at,status,type,booked_by) VALUES (?,?,?,?,?,?,?,'booked',?,?)",
        [
          visitId,
          options.orgId,
          lockedEstimate.id,
          lockedEstimate.customer_id,
          offered.crewId,
          startsAt,
          end,
          type,
          bookedBy,
        ]
      );
    }
    await connection.execute(
      "UPDATE kr_enrollments SET status='stopped',claim_until=NULL WHERE org_id=? AND estimate_id=?",
      [options.orgId, options.estimateId]
    );
    await connection.execute(
      "UPDATE kr_outbox SET status='cancelled' WHERE org_id=? AND estimate_id=? AND status IN ('queued','processing')",
      [options.orgId, options.estimateId]
    );
    const eventType = lockedMoving ? "visit_moved" : "visit_booked";
    const eventBody = lockedMoving
      ? "Visit moved after checking crew availability"
      : `Visit booked for ${startsAt.toISOString()}`;
    const events = json(lockedEstimate.events, []);
    const event = {
      id: id("event"),
      type: eventType,
      body: eventBody,
      actor: bookedBy,
      createdAt: new Date().toISOString(),
    };
    const nextEvents = Array.isArray(events) ? [...events, event] : [event];
    await connection.execute(
      "UPDATE kr_estimates SET events=?,status='visit_booked',next_step='Prepare for visit' WHERE org_id=? AND id=?",
      [JSON.stringify(nextEvents), options.orgId, options.estimateId]
    );
    if (["customer", "ai"].includes(String(bookedBy).toLowerCase())) {
      await connection.execute(
        "INSERT INTO kr_engagements (id,org_id,estimate_id,customer_id,type) VALUES (?,?,?,?,?)",
        [
          id("eng"),
          options.orgId,
          options.estimateId,
          lockedEstimate.customer_id,
          "reply",
        ]
      );
    }
    return String(visitId);
  });
}

export type { BookVisitOptions, SerializedVisitSlot, VisitServiceOptions };
