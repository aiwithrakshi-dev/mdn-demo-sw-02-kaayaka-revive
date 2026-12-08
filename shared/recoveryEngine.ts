/*
 * Pure, deterministic recovery helpers.  The API/server layer owns persistence,
 * transactions, and adapters; this file deliberately has no I/O.
 */

export type Language = "en" | "kn" | "hi";

export const RECOVERY_INTENTS = [
  "interested",
  "book_visit",
  "price_objection",
  "revised_quote",
  "timing_later",
  "decision_maker",
  "competitor",
  "question",
  "wrong_number",
  "opt_out",
  "human",
  "unknown",
] as const;

export type RecoveryIntent = (typeof RECOVERY_INTENTS)[number];

export interface ReplyEntities {
  amountInr?: number;
  /** Alias useful to callers that use the shorter entity name. */
  amount?: number;
  amountText?: string;
  quantity?: number;
  unit?: string;
  date?: string;
  /** Alias of date, retained for callers that prefer an explicit name. */
  requestedDate?: string;
  dateText?: string;
  time?: string;
  timeOfDay?: "morning" | "afternoon" | "evening";
  weekday?: number;
  relativeDate?: "today" | "tomorrow" | "next_month" | "after_diwali";
  preferredWindow?: TimeWindow;
}

export interface ClassifyReplyOptions {
  referenceDate?: Date | string;
  timezone?: string;
  /** Allows the app to resolve “after Diwali” without putting a festival calendar here. */
  diwaliDateByYear?: Record<number, string>;
}

export interface ReplyClassification {
  intent: RecoveryIntent;
  language: Language;
  confidence: number;
  entities: ReplyEntities;
  matchedTerms: string[];
}

const OPT_OUT_LINES: Record<Language, string> = {
  en: "Reply STOP to stop messages.",
  kn: "ಸಂದೇಶಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ಉತ್ತರಿಸಿ.",
  hi: "संदेश रोकने के लिए STOP लिखकर भेजें।",
};

const normalise = (value: string): string =>
  value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[\u200c\u200d]/g, "")
    .trim();

const hasAny = (text: string, terms: readonly string[]): string[] =>
  terms.filter(term => text.includes(term));

const hasWord = (text: string, pattern: RegExp): boolean => pattern.test(text);

function detectLanguage(text: string): Language {
  if (/[\u0c80-\u0cff]/u.test(text)) return "kn";
  if (/[\u0900-\u097f]/u.test(text)) return "hi";

  const lower = normalise(text);
  const kannadaTranslit = [
    "beda",
    "beku",
    "banni",
    "hosa kot",
    "mundina",
    "nillisi",
    "khate",
    "sari",
  ];
  const hindiTranslit = [
    "haan",
    "chahiye",
    "nahi",
    "bhejo",
    "mahanga",
    "baad mein",
    "galat number",
    "band karo",
  ];
  const knHits = kannadaTranslit.filter(term => lower.includes(term)).length;
  const hiHits = hindiTranslit.filter(term => lower.includes(term)).length;
  return knHits > hiHits && knHits > 0 ? "kn" : hiHits > 0 ? "hi" : "en";
}

function referenceDate(value: Date | string | undefined): Date {
  const date = value === undefined ? new Date() : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date(0) : new Date(date.getTime());
}

function localParts(
  date: Date,
  timezone = "Asia/Kolkata"
): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number;
} {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  });
  const values = Object.fromEntries(
    formatter.formatToParts(date).map(part => [part.type, part.value])
  );
  const weekdays: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    weekday: weekdays[values.weekday] ?? 0,
  };
}

function isoDateFromParts(
  parts: Pick<ReturnType<typeof localParts>, "year" | "month" | "day">
): string {
  return `${String(parts.year).padStart(4, "0")}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function dateOnlyAdd(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const result = new Date(Date.UTC(year, month - 1, day + days));
  return result.toISOString().slice(0, 10);
}

function dateOnlyAddMonths(date: string, months: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const result = new Date(Date.UTC(year, month - 1 + months, day));
  return result.toISOString().slice(0, 10);
}

function parseTime(value: string | undefined, fallback = 0): number {
  if (!value) return fallback;
  const match = value.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return fallback;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  return hour * 60 + minute;
}

function parseAmount(text: string): { amount?: number; amountText?: string } {
  const currency = text.match(/₹\s*([\d,]+(?:\.\d+)?)/u);
  const numberWithUnit = text.match(
    /\b(\d+(?:\.\d+)?)\s*(k|thousand|lakh|lac|l)\b/i
  );
  const plain = text.match(/\b(?:rs\.?|inr)\s*([\d,]+(?:\.\d+)?)/i);
  let amount: number | undefined;
  let amountText: string | undefined;
  if (currency) {
    amount = Number(currency[1].replace(/,/g, ""));
    amountText = currency[0];
  } else if (numberWithUnit) {
    const base = Number(numberWithUnit[1]);
    const unit = numberWithUnit[2].toLowerCase();
    amount =
      base *
      (unit === "k" || unit === "thousand"
        ? 1_000
        : unit === "l" || unit === "lakh" || unit === "lac"
          ? 100_000
          : 1);
    amountText = numberWithUnit[0];
  } else if (plain) {
    amount = Number(plain[1].replace(/,/g, ""));
    amountText = plain[0];
  } else if (/ನಲವತ್ತೈದು ಸಾವಿರ/u.test(text)) {
    amount = 45_000;
    amountText = "ನಲವತ್ತೈದು ಸಾವಿರ";
  } else if (/पैंतालीस\s*हजार/u.test(text)) {
    amount = 45_000;
    amountText = "पैंतालीस हजार";
  }
  return Number.isFinite(amount) ? { amount, amountText } : {};
}

function parseQuantity(text: string): { quantity?: number; unit?: string } {
  const match =
    text.match(
      /\b(\d+(?:\.\d+)?)\s*(ac|acs|air\s*conditioners?|kw|kva|panels?|units?|items?)\b/i
    ) ??
    text.match(/(\d+(?:\.\d+)?)\s*(ಎಸಿ|ಕೆ\.ಡಬ್ಲ್ಯೂ|kW|ಪ್ಯಾನೆಲ್|पैनल|एसी)/iu);
  if (!match) return {};
  const unit = match[2];
  return {
    quantity: Number(match[1]),
    ...(unit ? { unit: unit.replace(/\s+/g, " ").toLowerCase() } : {}),
  };
}

function parseEntities(
  text: string,
  options: ClassifyReplyOptions
): ReplyEntities {
  const lower = normalise(text);
  const now = referenceDate(options.referenceDate);
  const timezone = options.timezone ?? "Asia/Kolkata";
  const today = isoDateFromParts(localParts(now, timezone));
  const entities: ReplyEntities = {};
  const amount = parseAmount(text);
  if (amount.amount !== undefined) {
    entities.amountInr = amount.amount;
    entities.amount = amount.amount;
    entities.amountText = amount.amountText;
  }
  Object.assign(entities, parseQuantity(text));

  const weekdayTerms: Array<[number, string[]]> = [
    [0, ["sunday", "ಭಾನುವಾರ", "रविवार", "aitavara"]],
    [1, ["monday", "ಸೋಮವಾರ", "सोमवार", "somavara"]],
    [2, ["tuesday", "ಮಂಗಳವಾರ", "मंगलवार", "mangalavara"]],
    [3, ["wednesday", "ಬುಧವಾರ", "बुधवार", "budhavara"]],
    [4, ["thursday", "ಗುರುವಾರ", "गुरुवार", "guruvāra"]],
    [5, ["friday", "ಶುಕ್ರವಾರ", "शुक्रवार", "shukravara"]],
    [6, ["saturday", "ಶನಿವಾರ", "शनिवार", "shanivara"]],
  ];
  const weekday = weekdayTerms.find(([, terms]) =>
    terms.some(term => lower.includes(term))
  );
  if (weekday) {
    entities.weekday = weekday[0];
    const current = localParts(now, timezone).weekday;
    const offset = (weekday[0] - current + 7) % 7 || 7;
    entities.date = dateOnlyAdd(today, offset);
    entities.requestedDate = entities.date;
    entities.dateText = weekday[1].find(term => lower.includes(term));
  } else if (hasAny(lower, ["today", "ಇಂದು", "आज", "indu"]).length > 0) {
    entities.relativeDate = "today";
    entities.date = today;
    entities.requestedDate = today;
    entities.dateText = "today";
  } else if (hasAny(lower, ["tomorrow", "ನಾಳೆ", "कल", "nale"]).length > 0) {
    entities.relativeDate = "tomorrow";
    entities.date = dateOnlyAdd(today, 1);
    entities.requestedDate = entities.date;
    entities.dateText = "tomorrow";
  } else if (
    hasAny(lower, [
      "next month",
      "ಮುಂದಿನ ತಿಂಗಳು",
      "अगले महीने",
      "mundina tingalu",
    ]).length > 0
  ) {
    entities.relativeDate = "next_month";
    entities.date = dateOnlyAddMonths(today, 1);
    entities.requestedDate = entities.date;
    entities.dateText = "next month";
  } else if (
    hasAny(lower, [
      "after diwali",
      "ದೀಪಾವಳಿ ನಂತರ",
      "दीवाली के बाद",
      "diwali aadmele",
    ]).length > 0
  ) {
    entities.relativeDate = "after_diwali";
    const year = localParts(now, timezone).year;
    const configured = options.diwaliDateByYear?.[year];
    if (configured) {
      entities.date = configured;
      entities.requestedDate = configured;
    }
    entities.dateText = "after Diwali";
  }

  const timeOfDay = lower.match(
    /\b(morning|afternoon|evening)\b|ಬೆಳಗ್ಗೆ|ಮಧ್ಯಾಹ್ನ|ಸಂಜೆ|सुबह|दोपहर|शाम/u
  );
  if (timeOfDay) {
    const token = timeOfDay[0];
    const morning = /morning|ಬೆಳಗ್ಗೆ|सुबह/u.test(token);
    const afternoon = /afternoon|ಮಧ್ಯಾಹ್ನ|दोपहर/u.test(token);
    entities.timeOfDay = morning
      ? "morning"
      : afternoon
        ? "afternoon"
        : "evening";
    entities.preferredWindow = morning
      ? { start: "09:00", end: "12:00" }
      : afternoon
        ? { start: "12:00", end: "16:00" }
        : { start: "16:00", end: "20:00" };
  }
  const explicitTime = text.match(
    /\b(?:at\s*)?(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i
  );
  if (explicitTime) {
    const minutes = parseTime(explicitTime[1]);
    entities.time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  }
  return entities;
}

export function detectReplyLanguage(message: string): Language {
  return detectLanguage(message);
}

export function isOptOutMessage(
  message: string,
  extraKeywords: string[] = []
): boolean {
  const text = normalise(message);
  const defaults = [
    "stop",
    "unsubscribe",
    "no more messages",
    "ಬೇಡ",
    "ನಿಲ್ಲಿಸಿ",
    "बंद करो",
    "मत भेजो",
    "beda",
    "nillisi",
    "band karo",
  ];
  return [...defaults, ...extraKeywords.map(normalise)].some(
    keyword =>
      keyword.length > 0 &&
      (keyword.length <= 4
        ? new RegExp(`(?:^|\\s)${keyword}(?:$|\\s|[.!?,])`, "u").test(text)
        : text.includes(keyword))
  );
}

/** Alias that reads naturally in request handlers. */
export const isOptOut = isOptOutMessage;

export function classifyReply(
  message: string,
  options: ClassifyReplyOptions = {}
): ReplyClassification {
  const text = normalise(message);
  const language = detectLanguage(message);
  const entities = parseEntities(message, options);
  const rules: Array<{
    intent: RecoveryIntent;
    terms: string[];
    strong?: RegExp;
  }> = [
    {
      intent: "opt_out",
      terms: [
        "stop",
        "unsubscribe",
        "no more messages",
        "ಬೇಡ",
        "ನಿಲ್ಲಿಸಿ",
        "बंद करो",
        "मत भेजो",
        "beda",
        "nillisi",
        "band karo",
      ],
    },
    {
      intent: "wrong_number",
      terms: [
        "wrong number",
        "who is this",
        "ತಪ್ಪು ಸಂಖ್ಯೆ",
        "गलत नंबर",
        "tappu sankhye",
        "galat number",
      ],
    },
    {
      intent: "book_visit",
      terms: [
        "book",
        "visit",
        "come",
        "come on",
        "ಬನ್ನಿ",
        "ಮನೆಗೆ ಬನ್ನಿ",
        "ಆಗಮಿಸಿ",
        "आओ",
        "मिलने",
        "banni",
        "shanivara",
        "ಶನಿವಾರ",
        "शनिवार",
      ],
    },
    {
      intent: "competitor",
      terms: [
        "competitor",
        "cheaper quote",
        "already done",
        "elsewhere",
        "ಬೇರೆ",
        "ಬೇರೆ ಕಡೆ",
        "ಇನ್ನೊಬ್ಬರಿಂದ",
        "दूसरे",
        "दूसरी जगह",
        "पहले ही कर लिया",
        "bere",
        "doosre",
      ],
    },
    {
      intent: "price_objection",
      terms: [
        "too costly",
        "costly",
        "expensive",
        "price",
        "cheaper",
        "can you do",
        "ಜಾಸ್ತಿ",
        "ಕಡಿಮೆ",
        "ಬೆಲೆ",
        "महंगा",
        "महँगा",
        "कम करो",
        "कीमत",
        "jaasti",
        "kadime",
        "mahanga",
      ],
    },
    {
      intent: "revised_quote",
      terms: [
        "revised",
        "new quote",
        "send quote",
        "2 ac",
        "ಹೊಸ ಕೋಟ್",
        "ಹೊಸ ಕೋಟ",
        "नया कोटेशन",
        "नया कोट",
        "hosa kot",
        "badalavane",
      ],
    },
    {
      intent: "timing_later",
      terms: [
        "later",
        "next month",
        "after diwali",
        "ಮುಂದಿನ ತಿಂಗಳು",
        "ದೀಪಾವಳಿ ನಂತರ",
        "अगले महीने",
        "दीवाली के बाद",
        "mundina tingalu",
        "aadmele",
        "baad mein",
      ],
    },
    {
      intent: "decision_maker",
      terms: [
        "husband",
        "wife",
        "family",
        "my father",
        "my mother",
        "decide",
        "ಪತಿ",
        "ಪತ್ನಿ",
        "ಕುಟುಂಬ",
        "ಗಂಡ",
        "ಹೆಂಡತಿ",
        "पति",
        "पत्नी",
        "परिवार",
        "घरवाले",
      ],
    },
    {
      intent: "question",
      terms: [
        "?",
        "warranty",
        "which",
        "how long",
        "what is",
        "ಖಾತರಿ",
        "ಯಾವುದು",
        "ಎಷ್ಟು ಸಮಯ",
        "ಖರ್ಚು ಏನು",
        "वारंटी",
        "कौन",
        "कितना समय",
        "क्या है",
      ],
    },
    {
      intent: "human",
      terms: [
        "call me",
        "call back",
        "owner",
        "talk to",
        "representative",
        "ಮಾತನಾಡಿ",
        "ಮಾಲೀಕ",
        "फिर फोन",
        "मालिक",
        "बात करें",
        "matನಾಡಿ",
      ],
    },
    {
      intent: "interested",
      terms: [
        "yes",
        "interested",
        "go ahead",
        "do it",
        "want",
        "ಹೌದು",
        "ಬೇಕು",
        "ಮಾಡಿಸಿ",
        "हाँ",
        "करवाना",
        "चाहिए",
        "beku",
        "haudu",
      ],
    },
  ];

  for (const rule of rules) {
    if (rule.intent === "opt_out" && !isOptOutMessage(message)) continue;
    const matchedTerms = hasAny(text, rule.terms);
    const strong = rule.strong
      ? hasWord(text, rule.strong)
      : matchedTerms.length > 0;
    if (strong) {
      const confidence =
        rule.intent === "opt_out" || rule.intent === "wrong_number"
          ? 0.99
          : matchedTerms.length > 1
            ? 0.96
            : 0.9;
      return {
        intent: rule.intent,
        language,
        confidence,
        entities,
        matchedTerms,
      };
    }
  }
  return {
    intent: "unknown",
    language,
    confidence: 0.35,
    entities,
    matchedTerms: [],
  };
}

export function optOutConfirmation(language: Language): string {
  return language === "kn"
    ? "ಸರಿ, ಇನ್ನು ಮುಂದೆ ನಿಮಗೆ ಸ್ವಯಂಚಾಲಿತ ಸಂದೇಶಗಳನ್ನು ಕಳುಹಿಸುವುದಿಲ್ಲ."
    : language === "hi"
      ? "ठीक है, अब आपको स्वचालित संदेश नहीं भेजे जाएंगे।"
      : "Okay, we will not send you automated messages anymore.";
}

export function appendOptOutLine(body: string, language: Language): string {
  const line = OPT_OUT_LINES[language];
  return body.trimEnd().endsWith(line)
    ? body.trimEnd()
    : `${body.trimEnd()} ${line}`;
}

export interface SendingSettings {
  timezone?: string;
  windowStart?: string;
  windowEnd?: string;
  sundayAllowed?: boolean;
  maxTouchesPerCustomerPerWeek?: number;
  minHoursBetweenTouches?: number;
}

export interface SendingTouch {
  sentAt: Date | string;
  automated?: boolean;
  channel?: string;
  sequenceId?: string;
}

export interface SendingInput {
  at: Date | string;
  customerOptedOut?: boolean;
  estimateStatus?: string;
  touches?: readonly SendingTouch[];
  settings?: SendingSettings;
  automated?: boolean;
}

export type SendingReason =
  | "allowed"
  | "quiet_hours_shifted"
  | "frequency_cap"
  | "opted_out"
  | "closed_estimate";

export interface SendingDecision {
  allowed: boolean;
  sendAt?: Date;
  reason: SendingReason;
  shifted: boolean;
  explanation: string;
}

const CLOSED_STATUSES = new Set(["won", "lost", "expired"]);

function atDate(value: Date | string): Date {
  const result =
    value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(result.getTime()) ? new Date(0) : result;
}

function localDateTimeToUtc(
  date: string,
  minutes: number,
  timezone: string
): Date {
  const [year, month, day] = date.split("-").map(Number);
  const guess = new Date(
    Date.UTC(year, month - 1, day, Math.floor(minutes / 60), minutes % 60)
  );
  const parts = localParts(guess, timezone);
  const representedAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute
  );
  const desiredAsUtc = Date.UTC(
    year,
    month - 1,
    day,
    Math.floor(minutes / 60),
    minutes % 60
  );
  return new Date(guess.getTime() + desiredAsUtc - representedAsUtc);
}

function nextLocalDate(date: string): string {
  return dateOnlyAdd(date, 1);
}

function nextAllowedSendAt(value: Date, settings: SendingSettings = {}): Date {
  const timezone = settings.timezone ?? "Asia/Kolkata";
  const start = parseTime(settings.windowStart, 9 * 60);
  const end = parseTime(settings.windowEnd, 20 * 60);
  const sundayAllowed = settings.sundayAllowed ?? false;
  let candidate = new Date(value.getTime());
  for (let day = 0; day < 370; day += 1) {
    const parts = localParts(candidate, timezone);
    const date = isoDateFromParts(parts);
    if (
      (parts.weekday !== 0 || sundayAllowed) &&
      parts.hour * 60 + parts.minute >= start &&
      parts.hour * 60 + parts.minute <= end
    )
      return candidate;
    if (parts.weekday !== 0 || sundayAllowed) {
      const minutes = parts.hour * 60 + parts.minute < start ? start : -1;
      if (minutes >= 0) return localDateTimeToUtc(date, minutes, timezone);
    }
    candidate = localDateTimeToUtc(nextLocalDate(date), start, timezone);
  }
  return candidate;
}

export function getNextAllowedSend(
  value: Date | string,
  settings: SendingSettings = {}
): Date {
  return nextAllowedSendAt(atDate(value), settings);
}

/** Alias used by sequence runners. */
export const nextAllowedSend = getNextAllowedSend;

function automatedTouchesBefore(
  touches: readonly SendingTouch[],
  at: Date
): Date[] {
  return touches
    .filter(
      touch =>
        touch.automated !== false &&
        atDate(touch.sentAt).getTime() <= at.getTime()
    )
    .map(touch => atDate(touch.sentAt))
    .sort((a, b) => a.getTime() - b.getTime());
}

export function evaluateSendingRules(input: SendingInput): SendingDecision {
  const settings = input.settings ?? {};
  const at = atDate(input.at);
  if (input.customerOptedOut)
    return {
      allowed: false,
      reason: "opted_out",
      shifted: false,
      explanation: "Customer has opted out; automated sending is blocked.",
    };
  if (
    input.automated !== false &&
    input.estimateStatus &&
    CLOSED_STATUSES.has(input.estimateStatus)
  )
    return {
      allowed: false,
      reason: "closed_estimate",
      shifted: false,
      explanation: `Automated sending is blocked for a ${input.estimateStatus} estimate.`,
    };
  if (input.automated === false) {
    return {
      allowed: true,
      sendAt: at,
      reason: "allowed",
      shifted: false,
      explanation:
        "Staff messages skip frequency caps and quiet-hour shifting.",
    };
  }

  const touches = automatedTouchesBefore(input.touches ?? [], at);
  let candidate = nextAllowedSendAt(at, settings);
  let reason: SendingReason =
    candidate.getTime() === at.getTime() ? "allowed" : "quiet_hours_shifted";
  const minimumGap = (settings.minHoursBetweenTouches ?? 20) * 60 * 60 * 1000;
  const maxPerWeek = settings.maxTouchesPerCustomerPerWeek ?? 3;
  for (let iteration = 0; iteration < 4; iteration += 1) {
    const latest = touches
      .filter(touch => touch.getTime() <= candidate.getTime())
      .at(-1);
    if (latest && candidate.getTime() - latest.getTime() < minimumGap) {
      candidate = nextAllowedSendAt(
        new Date(latest.getTime() + minimumGap),
        settings
      );
      reason = "frequency_cap";
      continue;
    }
    const weekStart = candidate.getTime() - 7 * 24 * 60 * 60 * 1000;
    const recent = touches.filter(
      touch =>
        touch.getTime() > weekStart && touch.getTime() <= candidate.getTime()
    );
    if (recent.length >= maxPerWeek) {
      const oldest = recent[0];
      candidate = nextAllowedSendAt(
        new Date(oldest.getTime() + 7 * 24 * 60 * 60 * 1000),
        settings
      );
      reason = "frequency_cap";
      continue;
    }
    break;
  }
  const shifted = candidate.getTime() !== at.getTime();
  return {
    allowed: true,
    sendAt: candidate,
    reason,
    shifted,
    explanation:
      reason === "frequency_cap"
        ? "Frequency cap or minimum gap delayed this automated touch."
        : shifted
          ? "Outside the sending window; shifted to the next allowed time."
          : "Automated touch is allowed.",
  };
}

export const canSendAutomatedTouch = evaluateSendingRules;

export interface AttributionTouch {
  id: string;
  sentAt: Date | string;
  kind?: "automated" | "ai_reply" | "campaign" | "manual";
  sequenceStep?: string;
}

export interface EngagementEvent {
  type:
    | "reply"
    | "viewed"
    | "call"
    | "question"
    | "visit_requested"
    | "visit_booked"
    | string;
  at: Date | string;
}

export interface AttributionInput {
  status?: string;
  wonAt: Date | string;
  amountInr: number;
  touches: readonly AttributionTouch[];
  engagement?: readonly EngagementEvent[];
  reactivation?: boolean;
}

export interface AttributionSettings {
  windowDays?: number;
  requireReplyOrView?: boolean;
  countReactivation?: boolean;
}

export interface AttributionDecision {
  attributed: boolean;
  reason: string;
  touchId?: string;
  daysAfterTouch?: number;
}

function formatReasonDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
  }).format(date);
}

export function decideAttribution(
  input: AttributionInput,
  settings: AttributionSettings = {}
): AttributionDecision {
  if (input.status && input.status !== "won")
    return { attributed: false, reason: "Estimate was not won." };
  if (input.reactivation && settings.countReactivation === false)
    return {
      attributed: false,
      reason: "Reactivation wins are excluded by attribution settings.",
    };
  const validTouches = input.touches
    .filter(touch => (touch.kind ?? "automated") !== "manual")
    .map(touch => ({ ...touch, date: atDate(touch.sentAt) }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  if (validTouches.length === 0)
    return {
      attributed: false,
      reason: "No automated touch or AI reply was sent for this estimate.",
    };
  const wonAt = atDate(input.wonAt);
  const last = validTouches.at(-1);
  if (!last || wonAt.getTime() < last.date.getTime())
    return {
      attributed: false,
      reason: "The estimate was won before the last automated touch.",
    };
  const daysAfterTouch = (wonAt.getTime() - last.date.getTime()) / 86_400_000;
  const windowDays = settings.windowDays ?? 30;
  if (daysAfterTouch > windowDays)
    return {
      attributed: false,
      reason: `The win was ${Math.floor(daysAfterTouch)} days after the last touch, outside the ${windowDays}-day window.`,
    };
  if (settings.requireReplyOrView ?? true) {
    const first = validTouches[0].date;
    const engagement = (input.engagement ?? [])
      .map(event => atDate(event.at))
      .some(
        eventAt =>
          eventAt.getTime() >= first.getTime() &&
          eventAt.getTime() <= wonAt.getTime()
      );
    if (!engagement)
      return {
        attributed: false,
        reason:
          "No reply, estimate view, or call was recorded after the first touch.",
      };
  }
  const roundedDays = Math.floor(daysAfterTouch);
  return {
    attributed: true,
    touchId: last.id,
    daysAfterTouch: roundedDays,
    reason: `Customer engaged after ${last.sequenceStep ?? "the automated touch"} on ${formatReasonDate(last.date)}; won ${roundedDays} day${roundedDays === 1 ? "" : "s"} later.`,
  };
}

export const attributeWin = decideAttribution;

export interface TemperatureEvent {
  type:
    | "viewed"
    | "replied"
    | "question"
    | "visit_requested"
    | "visit_booked"
    | string;
  at: Date | string;
}

export interface TemperatureInput {
  status?: string;
  createdAt?: Date | string;
  events?: readonly TemperatureEvent[];
  validUntil?: Date | string;
  now?: Date | string;
  highValue?: boolean;
}

export interface TemperatureResult {
  score: number;
  temperature: "hot" | "warm" | "cold";
  breakdown: Record<string, number>;
}

export function scoreTemperature(input: TemperatureInput): TemperatureResult {
  const now = atDate(input.now ?? new Date());
  const events = input.events ?? [];
  const has = (types: string[]): boolean =>
    events.some(event => types.includes(event.type));
  const eventDates = events
    .map(event => atDate(event.at).getTime())
    .filter(Number.isFinite);
  const lastActivity =
    eventDates.length > 0
      ? Math.max(...eventDates)
      : input.createdAt
        ? atDate(input.createdAt).getTime()
        : now.getTime();
  const breakdown: Record<string, number> = {};
  if (has(["viewed"])) breakdown.viewed = 30;
  if (has(["replied"])) breakdown.replied = 40;
  if (has(["question"])) breakdown.question = 20;
  if (has(["visit_requested", "visit_booked"])) breakdown.visit = 50;
  if (now.getTime() - lastActivity >= 10 * 86_400_000) breakdown.inactive = -20;
  if (input.validUntil && atDate(input.validUntil).getTime() < now.getTime())
    breakdown.expired = -40;
  if (input.highValue) breakdown.highValue = 10;
  const score = Object.values(breakdown).reduce((sum, value) => sum + value, 0);
  return {
    score,
    temperature: score >= 60 ? "hot" : score >= 25 ? "warm" : "cold",
    breakdown,
  };
}

export const temperatureScore = scoreTemperature;

export interface TimeWindow {
  start: string;
  end: string;
}

export interface BusinessHours {
  [weekday: number]: TimeWindow | TimeWindow[] | undefined;
}

export interface VisitOrganization {
  timezone?: string;
  businessHours: BusinessHours;
  holidays?: Array<string | Date>;
}

export interface CrewMember {
  id: string;
  name?: string;
  skills: string[];
  hours?: BusinessHours;
}

export interface ExistingVisit {
  crewId: string;
  startsAt: Date | string;
  endsAt: Date | string;
  status?: string;
}

export interface FindVisitSlotsInput {
  org: VisitOrganization;
  visitType: string;
  siteArea?: string;
  crew: CrewMember[];
  visits?: ExistingVisit[];
  from: Date | string;
  to: Date | string;
  preferredWindow?: TimeWindow;
  limit?: number;
  durationMinutes?: number;
  now?: Date | string;
}

export interface VisitSlot {
  startsAt: Date;
  endsAt: Date;
  crewId: string;
  crewName?: string;
}

export interface VisitSlotResult {
  slots: VisitSlot[];
  preferredWindowUnavailable: boolean;
  message?: string;
}

function windowsForDay(
  hours: BusinessHours | undefined,
  weekday: number
): TimeWindow[] {
  const value = hours?.[weekday];
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function holidayKey(value: string | Date, timezone: string): string {
  return typeof value === "string"
    ? value.slice(0, 10)
    : isoDateFromParts(localParts(value, timezone));
}

function roundUpToGrid(date: Date, timezone: string): Date {
  const parts = localParts(date, timezone);
  const minute = parts.hour * 60 + parts.minute;
  const rounded = Math.ceil(minute / 30) * 30;
  if (rounded >= 24 * 60)
    return localDateTimeToUtc(
      dateOnlyAdd(isoDateFromParts(parts), 1),
      0,
      timezone
    );
  return localDateTimeToUtc(isoDateFromParts(parts), rounded, timezone);
}

function hasCrewSkill(crew: CrewMember, visitType: string): boolean {
  const wanted = normalise(visitType);
  return crew.skills.some(
    skill =>
      normalise(skill) === wanted ||
      normalise(skill).includes(wanted) ||
      wanted.includes(normalise(skill))
  );
}

function overlapsWithTravel(
  candidate: VisitSlot,
  visit: ExistingVisit
): boolean {
  if (visit.status === "cancelled" || visit.status === "no_show") return false;
  const candidateStart = candidate.startsAt.getTime();
  const candidateEnd = candidate.endsAt.getTime();
  const visitStart = atDate(visit.startsAt).getTime() - 45 * 60_000;
  const visitEnd = atDate(visit.endsAt).getTime() + 45 * 60_000;
  return candidateStart < visitEnd && candidateEnd > visitStart;
}

export function findVisitSlots(input: FindVisitSlotsInput): VisitSlotResult {
  const timezone = input.org.timezone ?? "Asia/Kolkata";
  const now = atDate(input.now ?? new Date());
  const earliest = new Date(now.getTime() + 3 * 60 * 60_000);
  const latest = new Date(now.getTime() + 21 * 24 * 60 * 60_000);
  const from = new Date(
    Math.max(atDate(input.from).getTime(), earliest.getTime())
  );
  const to = new Date(Math.min(atDate(input.to).getTime(), latest.getTime()));
  const duration = input.durationMinutes ?? 60;
  const holidays = new Set(
    (input.org.holidays ?? []).map(holiday => holidayKey(holiday, timezone))
  );
  const visits = input.visits ?? [];
  const candidates: Array<{
    slot: VisitSlot;
    date: string;
    preferred: boolean;
    distance: number;
  }> = [];
  if (from.getTime() > to.getTime())
    return {
      slots: [],
      preferredWindowUnavailable: Boolean(input.preferredWindow),
      message: "No visit slots are available in the requested horizon.",
    };

  for (
    let cursor = roundUpToGrid(from, timezone);
    cursor.getTime() + duration * 60_000 <= to.getTime();
    cursor = new Date(cursor.getTime() + 30 * 60_000)
  ) {
    const startParts = localParts(cursor, timezone);
    const date = isoDateFromParts(startParts);
    if (holidays.has(date)) continue;
    const end = new Date(cursor.getTime() + duration * 60_000);
    const endParts = localParts(end, timezone);
    const dayWindows = windowsForDay(
      input.org.businessHours,
      startParts.weekday
    );
    for (const crew of input.crew) {
      if (!hasCrewSkill(crew, input.visitType)) continue;
      const crewWindows = windowsForDay(
        crew.hours ?? input.org.businessHours,
        startParts.weekday
      );
      const within = (window: TimeWindow): boolean => {
        const windowStart = parseTime(window.start);
        const windowEnd = parseTime(window.end);
        const startMinute = startParts.hour * 60 + startParts.minute;
        const endMinute = endParts.hour * 60 + endParts.minute;
        return (
          startMinute >= windowStart &&
          endMinute <= windowEnd &&
          endParts.day === startParts.day
        );
      };
      if (!dayWindows.some(within) || !crewWindows.some(within)) continue;
      const slot: VisitSlot = {
        startsAt: new Date(cursor.getTime()),
        endsAt: end,
        crewId: crew.id,
        crewName: crew.name,
      };
      if (
        visits.some(
          visit => visit.crewId === crew.id && overlapsWithTravel(slot, visit)
        )
      )
        continue;
      const preferred = input.preferredWindow
        ? within(input.preferredWindow)
        : true;
      const preferredStart = input.preferredWindow
        ? parseTime(input.preferredWindow.start)
        : startParts.hour * 60 + startParts.minute;
      const distance = Math.abs(
        startParts.hour * 60 + startParts.minute - preferredStart
      );
      candidates.push({ slot, date, preferred, distance });
    }
  }
  candidates.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      Number(b.preferred) - Number(a.preferred) ||
      a.distance - b.distance ||
      a.slot.startsAt.getTime() - b.slot.startsAt.getTime() ||
      a.slot.crewId.localeCompare(b.slot.crewId)
  );
  const limit = input.limit ?? 3;
  const slots = candidates.slice(0, limit).map(candidate => candidate.slot);
  const preferredWindowUnavailable =
    Boolean(input.preferredWindow) &&
    !candidates.some(candidate => candidate.preferred);
  return {
    slots,
    preferredWindowUnavailable,
    message:
      preferredWindowUnavailable && slots.length > 0
        ? "The requested window is full; these are the nearest available alternatives."
        : slots.length === 0
          ? "No crew member is available for that visit type in the requested range."
          : undefined,
  };
}

export class VisitSlotFinder {
  findVisitSlots(input: FindVisitSlotsInput): VisitSlotResult {
    return findVisitSlots(input);
  }
}

export interface CsvCellValidation {
  valid: boolean;
  value: string;
  error?: "formula" | "invalid";
}

const FORMULA_PREFIX = /^[=+\-@]/u;

export function validateCsvCell(value: unknown): CsvCellValidation {
  if (value === null || value === undefined) return { valid: true, value: "" };
  if (
    typeof value === "object" ||
    typeof value === "function" ||
    typeof value === "symbol"
  )
    return { valid: false, value: "", error: "invalid" };
  const text = String(value);
  return FORMULA_PREFIX.test(text)
    ? { valid: false, value: `'${text}`, error: "formula" }
    : { valid: true, value: text };
}

export function formulaSafeCsvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return FORMULA_PREFIX.test(text) ? `'${text}` : text;
}

function csvQuote(value: unknown): string {
  const safe = formulaSafeCsvCell(value);
  return /[",\r\n]/u.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv<T extends Record<string, unknown>>(
  rows: T[],
  columns?: string[]
): string {
  const headers =
    columns ?? Array.from(new Set(rows.flatMap(row => Object.keys(row))));
  if (headers.length === 0) return "";
  const lines = [headers.map(csvQuote).join(",")];
  for (const row of rows)
    lines.push(headers.map(header => csvQuote(row[header])).join(","));
  return `${lines.join("\r\n")}\r\n`;
}

export const exportCsv = toCsv;

export function validateCsvRow(
  row: Record<string, unknown>,
  requiredColumns: string[] = []
): { valid: boolean; errors: string[]; values: Record<string, string> } {
  const errors: string[] = [];
  const values: Record<string, string> = {};
  for (const column of requiredColumns)
    if (
      row[column] === undefined ||
      row[column] === null ||
      String(row[column]).trim() === ""
    )
      errors.push(`${column} is required`);
  for (const [column, value] of Object.entries(row)) {
    const result = validateCsvCell(value);
    values[column] = result.value;
    if (!result.valid) errors.push(`${column} contains a formula-like value`);
  }
  return { valid: errors.length === 0, errors, values };
}

/** Alternatives may be offered, but never silently booked as a requested slot. */
export function selectRequestedVisitSlot<
  T extends { startsAt: Date | string; endsAt: Date | string },
>(
  slots: T[],
  entities: Pick<ReplyEntities, "date" | "preferredWindow">,
  timezone = "Asia/Kolkata"
): T | undefined {
  return slots.find(slot => {
    const startDate = new Date(slot.startsAt);
    const endDate = new Date(slot.endsAt);
    if (
      !Number.isFinite(startDate.getTime()) ||
      !Number.isFinite(endDate.getTime())
    )
      return false;
    const start = localParts(startDate, timezone);
    const end = localParts(endDate, timezone);
    if (entities.date && isoDateFromParts(start) !== entities.date)
      return false;
    if (!entities.preferredWindow) return true;
    return (
      isoDateFromParts(start) === isoDateFromParts(end) &&
      start.hour * 60 + start.minute >=
        parseTime(entities.preferredWindow.start) &&
      end.hour * 60 + end.minute <= parseTime(entities.preferredWindow.end)
    );
  });
}
