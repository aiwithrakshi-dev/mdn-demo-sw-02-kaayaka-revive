import { createHash, randomBytes, randomUUID } from "node:crypto";
import Papa from "papaparse";
import { transaction } from "./db";

export type DuplicateMode = "skip" | "update" | "create";

export type ImportInput = {
  orgId: string;
  userId: string;
  filename: string;
  csv: string;
  /** Canonical field -> CSV header, as sent by the Operations wizard. */
  mapping?: Record<string, string>;
  duplicateMode?: DuplicateMode;
  /** A sequence id, or true to use the first active estimate follow-up sequence. */
  enroll?: boolean | string;
};

export type ImportRowError = {
  row: number;
  message: string;
};

export type ImportResult = {
  id: string;
  importId: string;
  filename: string;
  status: "done";
  total: number;
  created: number;
  updated: number;
  skipped: number;
  errors: ImportRowError[];
  errorCount: number;
  errorsCsv: string;
  counts: {
    total: number;
    created: number;
    updated: number;
    skipped: number;
    errors: number;
  };
};

type CsvRow = Record<string, string>;
type CanonicalRow = {
  name: string;
  phone: string;
  title: string;
  amount: number;
  number?: string;
  date?: string;
  site?: string;
  email?: string;
  jobType?: string;
  language?: string;
};

type DbRow = Record<string, any>;

type ParsedCsv = {
  rows: CsvRow[];
  headers: string[];
  parserErrors: Array<{ row?: number; message: string }>;
};

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 10_000;
const MAX_AMOUNT = 100_000_000;
const DEFAULT_TITLE = "Imported estimate";

const FIELD_ALIASES: Record<string, string[]> = {
  name: [
    "name",
    "customer_name",
    "customername",
    "customer",
    "client",
    "client_name",
    "full_name",
    "fullname",
    "contact_name",
  ],
  phone: [
    "phone",
    "mobile",
    "mobile_number",
    "phone_number",
    "contact_number",
    "number",
  ],
  title: [
    "title",
    "estimate_title",
    "estimate",
    "job",
    "job_title",
    "service",
    "description",
  ],
  amount: [
    "amount",
    "total",
    "estimate_amount",
    "estimate_total",
    "value",
    "price",
    "total_amount",
  ],
  number: [
    "estimate_number",
    "estimate_no",
    "quote_number",
    "quote_no",
    "number",
    "ref",
    "reference",
  ],
  date: [
    "date",
    "estimate_date",
    "quote_date",
    "sent_date",
    "estimate_sent_at",
    "sent_at",
  ],
  site: ["site", "area", "location", "address", "city", "site_area"],
  email: ["email", "email_address", "customer_email"],
  jobType: ["job_type", "jobtype", "type", "service_type"],
  language: ["language", "preferred_language", "lang"],
};

const FIELD_KEY_ALIASES: Record<string, string> = {
  name: "name",
  customer: "name",
  customer_name: "name",
  customername: "name",
  customerName: "name",
  full_name: "name",
  fullname: "name",
  phone: "phone",
  mobile: "phone",
  mobile_number: "phone",
  phone_number: "phone",
  title: "title",
  estimate_title: "title",
  job: "title",
  job_title: "title",
  amount: "amount",
  total: "amount",
  estimate_amount: "amount",
  estimate_total: "amount",
  value: "amount",
  price: "amount",
  estimate_number: "number",
  estimate_no: "number",
  quote_number: "number",
  quote_no: "number",
  number: "number",
  date: "date",
  estimate_date: "date",
  quote_date: "date",
  sent_at: "date",
  sent_date: "date",
  site: "site",
  area: "site",
  location: "site",
  address: "site",
  city: "site",
  email: "email",
  email_address: "email",
  job_type: "jobType",
  jobtype: "jobType",
  type: "jobType",
  language: "language",
  preferred_language: "language",
};

function id(prefix: string): string {
  return `${prefix}_${randomUUID().replaceAll("-", "")}`;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Normalize a header or mapping key for tolerant matching. */
export function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .replace(/^\ufeff/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** Normalize an Indian phone number while retaining a stable duplicate key. */
export function normalizePhone(value: unknown): string {
  const raw = String(value ?? "")
    .trim()
    .replace(/^00/, "+");
  const hasPlus = raw.startsWith("+");
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return `${hasPlus ? "+" : "+"}${digits}`;
}

/** Parse a rupee value, accepting INR symbols and Indian thousands separators. */
export function parseAmountInr(value: unknown): number | undefined {
  const raw = String(value ?? "").trim();
  if (!raw) return 0;
  const compact = raw
    .replace(/[₹₨]/g, "")
    .replace(/\b(?:inr|rs|rupees?)\b/gi, "")
    .replace(/[,_\s]/g, "")
    .trim();
  if (!/^\d+(?:\.\d+)?$/.test(compact)) return undefined;
  const amount = Number(compact);
  if (!Number.isFinite(amount) || amount < 0 || amount > MAX_AMOUNT)
    return undefined;
  return Math.round(amount);
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function validDateParts(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Parse common India-friendly CSV dates into a MySQL UTC datetime string. */
export function parseImportDate(value: unknown): string | undefined {
  const raw = String(value ?? "").trim();
  if (!raw) return undefined;

  let year: number;
  let month: number;
  let day: number;
  let match = raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if (match) {
    year = Number(match[1]);
    month = Number(match[2]);
    day = Number(match[3]);
  } else {
    match = raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (!match) return undefined;
    const first = Number(match[1]);
    const second = Number(match[2]);
    year = Number(match[3]);
    // Indian exports are normally DD/MM/YYYY; unambiguous US-style rows still work.
    if (first > 12) {
      day = first;
      month = second;
    } else if (second > 12) {
      month = first;
      day = second;
    } else {
      day = first;
      month = second;
    }
  }
  if (!validDateParts(year, month, day) || year < 1900 || year > 2200)
    return undefined;
  return `${year}-${pad(month)}-${pad(day)} 00:00:00`;
}

function canonicalField(value: string): string | undefined {
  const normalized = normalizeHeader(value);
  return FIELD_KEY_ALIASES[normalized] ?? FIELD_KEY_ALIASES[value] ?? undefined;
}

/** Convert canonical-field -> source-header mappings to normalized canonical keys. */
export function normalizeImportMapping(
  mapping: Record<string, string> = {}
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, source] of Object.entries(mapping)) {
    const canonical = canonicalField(key);
    if (canonical && String(source).trim())
      result[canonical] = String(source).trim();
  }
  return result;
}

function sourceHeader(
  headers: string[],
  mapping: Record<string, string>,
  field: string
): string | undefined {
  const explicit = mapping[field];
  if (explicit) {
    const wanted = normalizeHeader(explicit);
    const exact = headers.find(header => normalizeHeader(header) === wanted);
    if (exact) return exact;
  }
  const aliases = new Set(FIELD_ALIASES[field].map(normalizeHeader));
  return headers.find(header => aliases.has(normalizeHeader(header)));
}

/** Parse and map CSV rows without touching the database (useful for previews and unit tests). */
export function normalizeCsvRows(
  csv: string,
  mapping: Record<string, string> = {}
): ParsedCsv & { mapped: Array<Record<string, string>> } {
  const parsed = Papa.parse<CsvRow>(csv, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: header =>
      String(header)
        .replace(/^\ufeff/, "")
        .trim(),
  });
  const headers = parsed.meta.fields ?? [];
  const normalizedMapping = normalizeImportMapping(mapping);
  const sources = Object.fromEntries(
    Object.keys(FIELD_ALIASES).map(field => [
      field,
      sourceHeader(headers, normalizedMapping, field),
    ])
  ) as Record<string, string | undefined>;
  const mapped = parsed.data.map(row =>
    Object.fromEntries(
      Object.entries(sources).map(([field, source]) => [
        field,
        source ? String(row[source] ?? "").trim() : "",
      ])
    )
  );
  return {
    rows: parsed.data,
    headers,
    mapped,
    parserErrors: parsed.errors.map(error => ({
      row: error.row,
      message: error.message,
    })),
  };
}

function csvErrorFile(errors: ImportRowError[]): string {
  return Papa.unparse({
    fields: ["row", "message"],
    data: errors.map(error => [error.row, error.message]),
  });
}

function dbRows<T extends DbRow = DbRow>(result: unknown): T[] {
  return Array.isArray(result) ? (result as T[]) : [];
}

async function query<T extends DbRow = DbRow>(
  connection: any,
  statement: string,
  params: unknown[] = []
): Promise<T[]> {
  const [result] = await connection.execute(statement, params);
  return dbRows<T>(result);
}

function rowValue(
  row: Record<string, string>,
  source: string | undefined
): string {
  return source ? String(row[source] ?? "").trim() : "";
}

function mapRow(
  row: CsvRow,
  headers: string[],
  mapping: Record<string, string>
): { value?: CanonicalRow; error?: string } {
  const sources = Object.fromEntries(
    Object.keys(FIELD_ALIASES).map(field => [
      field,
      sourceHeader(headers, mapping, field),
    ])
  ) as Record<string, string | undefined>;
  const name = rowValue(row, sources.name);
  const rawPhone = rowValue(row, sources.phone);
  if (!name) return { error: "Customer name is required." };
  if (name.length > 180)
    return { error: "Customer name is longer than 180 characters." };
  const phone = normalizePhone(rawPhone);
  const phoneDigits = phone.replace(/\D/g, "");
  if (!rawPhone || phoneDigits.length < 7 || phoneDigits.length > 15)
    return { error: "A valid phone number is required." };

  const rawAmount = rowValue(row, sources.amount);
  const amount = parseAmountInr(rawAmount);
  if (amount === undefined)
    return { error: "Amount must be a valid INR number." };

  const rawDate = rowValue(row, sources.date);
  const date = parseImportDate(rawDate);
  if (rawDate && !date)
    return { error: "Date must be a valid date (for example, 31/12/2026)." };

  const title = rowValue(row, sources.title) || DEFAULT_TITLE;
  if (title.length > 180)
    return { error: "Estimate title is longer than 180 characters." };
  const number = rowValue(row, sources.number);
  if (number.length > 40)
    return { error: "Estimate number is longer than 40 characters." };
  const language = rowValue(row, sources.language).toLowerCase();
  if (language && !["en", "kn", "hi"].includes(language))
    return { error: "Language must be en, kn, or hi." };

  return {
    value: {
      name,
      phone,
      title,
      amount,
      number: number || undefined,
      date,
      site: rowValue(row, sources.site) || undefined,
      email: rowValue(row, sources.email) || undefined,
      jobType: rowValue(row, sources.jobType) || undefined,
      language: language || undefined,
    },
  };
}

function generatedNumber(orgId: string, row: CanonicalRow): string {
  return `IMP-${sha256([orgId, row.phone, row.title, row.amount, row.date ?? ""].join("|"))}`.slice(
    0,
    40
  );
}

function estimateItems(row: CanonicalRow): string {
  return JSON.stringify([
    {
      description: row.title,
      quantity: 1,
      unitPrice: row.amount,
      total: row.amount,
    },
  ]);
}

function importedEvent(importId: string, rowNumber: number): string {
  return JSON.stringify([
    {
      id: id("event"),
      type: "imported",
      body: `Imported from CSV row ${rowNumber}`,
      actor: "system",
      importId,
      createdAt: new Date().toISOString(),
    },
  ]);
}

async function uniqueEstimateNumber(
  connection: any,
  orgId: string,
  preferred: string
): Promise<string> {
  let candidate = preferred.slice(0, 40);
  let suffix = 2;
  while (
    (
      await query(
        connection,
        "SELECT id FROM kr_estimates WHERE org_id=? AND number=? LIMIT 1",
        [orgId, candidate]
      )
    ).length
  ) {
    const suffixText = `-${suffix++}`;
    candidate = `${preferred.slice(0, 40 - suffixText.length)}${suffixText}`;
  }
  return candidate;
}

async function resolveSequence(
  connection: any,
  orgId: string,
  enroll: boolean | string | undefined
): Promise<string | undefined> {
  if (!enroll) return undefined;
  const rows =
    typeof enroll === "string"
      ? await query(
          connection,
          "SELECT id FROM kr_sequences WHERE org_id=? AND id=? LIMIT 1",
          [orgId, enroll]
        )
      : await query(
          connection,
          "SELECT id FROM kr_sequences WHERE org_id=? AND active=1 AND purpose='estimate_follow_up' ORDER BY created_at, id LIMIT 1",
          [orgId]
        );
  if (!rows[0])
    throw new Error(
      typeof enroll === "string"
        ? "The selected sequence was not found in this workspace."
        : "No active estimate follow-up sequence is available."
    );
  return String(rows[0].id);
}

async function enrollEstimate(
  connection: any,
  orgId: string,
  estimateId: string,
  sequenceId: string
): Promise<void> {
  const result = await connection.execute(
    "INSERT IGNORE INTO kr_enrollments (id,org_id,estimate_id,sequence_id,step_index,status,next_run_at,claim_until) VALUES (?,?,?,?,0,'active',UTC_TIMESTAMP(),NULL)",
    [id("enr"), orgId, estimateId, sequenceId]
  );
  const header = result?.[0] as { affectedRows?: number } | undefined;
  if (header?.affectedRows) {
    await connection.execute(
      "UPDATE kr_sequences SET enrolled=enrolled+1 WHERE org_id=? AND id=?",
      [orgId, sequenceId]
    );
  }
}

/**
 * Import CSV estimates atomically while allowing invalid rows to be reported and skipped.
 * The transaction is rolled back only for infrastructure/database failures; row validation
 * errors are deliberately collected so good rows still reach the database.
 */
export async function importCsv(input: ImportInput): Promise<ImportResult> {
  if (!input.orgId || !input.userId)
    throw new Error("orgId and userId are required.");
  if (!input.filename?.trim()) throw new Error("filename is required.");
  if (Buffer.byteLength(input.csv ?? "", "utf8") > MAX_BYTES) {
    throw Object.assign(new Error("CSV imports are limited to 5 MB."), {
      code: "IMPORT_TOO_LARGE",
    });
  }
  if (!["skip", "update", "create"].includes(input.duplicateMode ?? "skip")) {
    throw new Error("duplicateMode must be skip, update, or create.");
  }

  const parsed = normalizeCsvRows(input.csv ?? "", input.mapping ?? {});
  if (parsed.rows.length > MAX_ROWS) {
    throw Object.assign(new Error("CSV imports are limited to 10,000 rows."), {
      code: "IMPORT_TOO_LARGE",
    });
  }
  const duplicateMode = input.duplicateMode ?? "skip";
  const normalizedMapping = normalizeImportMapping(input.mapping ?? {});
  const importId = id("import");

  return transaction(async connection => {
    const sequenceId = await resolveSequence(
      connection,
      input.orgId,
      input.enroll
    );
    await connection.execute(
      "INSERT INTO kr_imports (id,org_id,filename,status,total,created,skipped,errors) VALUES (?,?,?,?,?,?,?,?)",
      [
        importId,
        input.orgId,
        input.filename.trim().slice(0, 255),
        "importing",
        parsed.rows.length,
        0,
        0,
        parsed.parserErrors.length,
      ]
    );

    const errors: ImportRowError[] = parsed.parserErrors.map(error => ({
      row: Number(error.row ?? 0) + 2,
      message: error.message,
    }));
    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (let index = 0; index < parsed.rows.length; index += 1) {
      const rowNumber = index + 2;
      const mapped = mapRow(
        parsed.rows[index],
        parsed.headers,
        normalizedMapping
      );
      if (!mapped.value) {
        errors.push({
          row: rowNumber,
          message: mapped.error ?? "Row could not be imported.",
        });
        continue;
      }
      const row = mapped.value;
      let estimateNumber = row.number ?? generatedNumber(input.orgId, row);
      const customerRows = await query(
        connection,
        "SELECT * FROM kr_customers WHERE org_id=? AND phone=? LIMIT 1",
        [input.orgId, row.phone]
      );
      const customer = customerRows[0];
      const existingEstimateRows = await query<DbRow>(
        connection,
        "SELECT e.*,c.phone customer_phone FROM kr_estimates e JOIN kr_customers c ON c.id=e.customer_id WHERE e.org_id=? AND e.number=? LIMIT 1",
        [input.orgId, estimateNumber]
      );
      const existingEstimate = existingEstimateRows[0];

      if (
        existingEstimate &&
        normalizePhone(existingEstimate.customer_phone ?? "") === row.phone
      ) {
        if (duplicateMode === "skip") {
          skipped += 1;
          continue;
        }
        if (duplicateMode === "update") {
          if (customer) {
            await connection.execute(
              "UPDATE kr_customers SET name=?,email=COALESCE(?,email),area=COALESCE(?,area),language=COALESCE(?,language),source='import' WHERE org_id=? AND id=?",
              [
                row.name,
                row.email ?? null,
                row.site ?? null,
                row.language ?? null,
                input.orgId,
                customer.id,
              ]
            );
          }
          await connection.execute(
            "UPDATE kr_estimates SET title=?,job_type=?,amount=?,area=?,sent_at=?,items=?,source='import',events=? WHERE org_id=? AND id=?",
            [
              row.title,
              row.jobType ?? row.title,
              row.amount,
              row.site ?? null,
              row.date ?? null,
              estimateItems(row),
              importedEvent(importId, rowNumber),
              input.orgId,
              existingEstimate.id,
            ]
          );
          updated += 1;
          if (sequenceId && existingEstimate.status === "open")
            await enrollEstimate(
              connection,
              input.orgId,
              String(existingEstimate.id),
              sequenceId
            );
          continue;
        }
        estimateNumber = await uniqueEstimateNumber(
          connection,
          input.orgId,
          estimateNumber
        );
      } else if (existingEstimate) {
        if (duplicateMode !== "create") {
          errors.push({
            row: rowNumber,
            message: `Estimate number ${estimateNumber} already belongs to another customer.`,
          });
          continue;
        }
        estimateNumber = await uniqueEstimateNumber(
          connection,
          input.orgId,
          estimateNumber
        );
      }

      const customerId = customer?.id ?? id("cust");
      if (!customer) {
        await connection.execute(
          "INSERT INTO kr_customers (id,org_id,name,phone,email,area,language,source) VALUES (?,?,?,?,?,?,?,?)",
          [
            customerId,
            input.orgId,
            row.name,
            row.phone,
            row.email ?? null,
            row.site ?? null,
            row.language ?? "en",
            "import",
          ]
        );
      } else if (duplicateMode === "update") {
        await connection.execute(
          "UPDATE kr_customers SET name=?,email=COALESCE(?,email),area=COALESCE(?,area),language=COALESCE(?,language),source='import' WHERE org_id=? AND id=?",
          [
            row.name,
            row.email ?? null,
            row.site ?? null,
            row.language ?? null,
            input.orgId,
            customer.id,
          ]
        );
      }

      const estimateId = id("est");
      const publicToken = randomBytes(24).toString("hex");
      await connection.execute(
        "INSERT INTO kr_estimates (id,org_id,number,customer_id,owner_id,title,job_type,amount,status,temperature,area,sent_at,public_token_hash,public_token,items,events,next_step,source) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [
          estimateId,
          input.orgId,
          estimateNumber,
          customerId,
          input.userId,
          row.title,
          row.jobType ?? row.title,
          row.amount,
          "open",
          "warm",
          row.site ?? null,
          row.date ?? null,
          sha256(publicToken),
          "",
          estimateItems(row),
          importedEvent(importId, rowNumber),
          "Start follow-up",
          "import",
        ]
      );
      created += 1;
      if (sequenceId)
        await enrollEstimate(connection, input.orgId, estimateId, sequenceId);
    }

    const errorCount = errors.length;
    for (const error of errors) {
      await connection.execute(
        "INSERT INTO kr_import_errors (id,org_id,import_id,`row_number`,detail) VALUES (?,?,?,?,?)",
        [id("import_error"), input.orgId, importId, error.row, error.message]
      );
    }
    await connection.execute(
      "UPDATE kr_imports SET status='done',created=?,skipped=?,errors=? WHERE org_id=? AND id=?",
      [created, skipped, errorCount, input.orgId, importId]
    );

    return {
      id: importId,
      importId,
      filename: input.filename.trim().slice(0, 255),
      status: "done",
      total: parsed.rows.length,
      created,
      updated,
      skipped,
      errors,
      errorCount,
      errorsCsv: csvErrorFile(errors),
      counts: {
        total: parsed.rows.length,
        created,
        updated,
        skipped,
        errors: errorCount,
      },
    };
  });
}

export default importCsv;
