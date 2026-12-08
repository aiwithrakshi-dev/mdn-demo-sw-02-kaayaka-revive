import { sql } from "./db";

export type LegacyIndexSpec = {
  table: string;
  name: string;
  columns: readonly string[];
  unique: boolean;
};

export type InformationSchemaIndexRow = {
  table_name: string;
  index_name: string;
  non_unique: number | string;
  seq_in_index: number | string;
  column_name: string;
};

type NormalizedIndex = {
  name: string;
  unique: boolean;
  columns: string[];
};

type ConnectorRow = {
  id: string;
  status: string;
  last_sync_at: Date | string | null;
};

type EstimateDuplicateGroup = {
  org_id: string;
  number: string;
};

type EstimateRow = {
  id: string;
  org_id: string;
  number: string;
  title: string;
  source: string | null;
  is_demo: number | string;
};

/**
 * These are the unique and lookup keys declared by the original kr_* table
 * definitions. The managed database can have an equivalent index under another
 * name, so callers must compare definitions rather than names.
 */
export const legacyIndexSpecs: readonly LegacyIndexSpec[] = [
  {
    table: "kr_organizations",
    name: "kr_organization_slug",
    columns: ["slug"],
    unique: true,
  },
  {
    table: "kr_users",
    name: "kr_user_email",
    columns: ["email"],
    unique: true,
  },
  {
    table: "kr_memberships",
    name: "kr_membership_unique",
    columns: ["org_id", "user_id"],
    unique: true,
  },
  {
    table: "kr_memberships",
    name: "kr_membership_user",
    columns: ["user_id"],
    unique: false,
  },
  {
    table: "kr_sessions",
    name: "kr_session_token",
    columns: ["token_hash"],
    unique: true,
  },
  {
    table: "kr_sessions",
    name: "kr_session_user",
    columns: ["user_id"],
    unique: false,
  },
  {
    table: "kr_password_reset_tokens",
    name: "kr_password_reset_token",
    columns: ["token_hash"],
    unique: true,
  },
  {
    table: "kr_invitations",
    name: "kr_invitation_token",
    columns: ["token_hash"],
    unique: true,
  },
  {
    table: "kr_invitations",
    name: "kr_invitation_org",
    columns: ["org_id", "email"],
    unique: false,
  },
  {
    table: "kr_customers",
    name: "kr_customer_phone",
    columns: ["org_id", "phone"],
    unique: true,
  },
  {
    table: "kr_customers",
    name: "kr_customer_org_name",
    columns: ["org_id", "name"],
    unique: false,
  },
  {
    table: "kr_estimates",
    name: "kr_estimate_number",
    columns: ["org_id", "number"],
    unique: true,
  },
  {
    table: "kr_estimates",
    name: "kr_estimate_token",
    columns: ["public_token_hash"],
    unique: true,
  },
  {
    table: "kr_estimates",
    name: "kr_estimate_org_status",
    columns: ["org_id", "status"],
    unique: false,
  },
  {
    table: "kr_estimates",
    name: "kr_estimate_owner",
    columns: ["org_id", "owner_id"],
    unique: false,
  },
  {
    table: "kr_conversations",
    name: "kr_conversation_org",
    columns: ["org_id", "updated_at"],
    unique: false,
  },
  {
    table: "kr_messages",
    name: "kr_messages_conversation",
    columns: ["conversation_id", "created_at"],
    unique: false,
  },
  {
    table: "kr_messages",
    name: "kr_messages_org",
    columns: ["org_id"],
    unique: false,
  },
  {
    table: "kr_crew",
    name: "kr_crew_org",
    columns: ["org_id"],
    unique: false,
  },
  {
    table: "kr_visits",
    name: "kr_visit_crew_time",
    columns: ["org_id", "crew_id", "starts_at"],
    unique: false,
  },
  {
    table: "kr_visits",
    name: "kr_visit_estimate",
    columns: ["org_id", "estimate_id"],
    unique: false,
  },
  {
    table: "kr_sequences",
    name: "kr_sequence_org",
    columns: ["org_id"],
    unique: false,
  },
  {
    table: "kr_calls",
    name: "kr_calls_org",
    columns: ["org_id", "created_at"],
    unique: false,
  },
  {
    table: "kr_imports",
    name: "kr_import_org",
    columns: ["org_id", "created_at"],
    unique: false,
  },
  {
    table: "kr_activity",
    name: "kr_activity_org",
    columns: ["org_id", "created_at"],
    unique: false,
  },
  {
    table: "kr_notifications",
    name: "kr_notification_user",
    columns: ["org_id", "user_id", "read_at"],
    unique: false,
  },
  {
    table: "kr_settings",
    name: "kr_settings_unique",
    columns: ["org_id", "section"],
    unique: true,
  },
  {
    table: "kr_connectors",
    name: "kr_connector_unique",
    columns: ["org_id", "connector_key"],
    unique: true,
  },
  {
    table: "kr_outbox",
    name: "kr_outbox_org",
    columns: ["org_id", "created_at"],
    unique: false,
  },
];

const BROWSER_FIXTURE_TITLE = "Split AC installation — browser test";
const DEMO_ORG_IDS = new Set(["org_coolbreeze", "org_suryakiran", "org_mane"]);

function normalized(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

/** Group information_schema rows into comparable ordered index definitions. */
export function normalizeInformationSchemaIndexes(
  rows: readonly InformationSchemaIndexRow[]
): Map<string, NormalizedIndex[]> {
  const grouped = new Map<string, InformationSchemaIndexRow[]>();
  for (const row of rows) {
    const key = `${normalized(row.table_name)}\u0000${normalized(row.index_name)}`;
    const current = grouped.get(key) ?? [];
    current.push(row);
    grouped.set(key, current);
  }

  const byTable = new Map<string, NormalizedIndex[]>();
  for (const rowsForIndex of grouped.values()) {
    const first = rowsForIndex[0];
    const index: NormalizedIndex = {
      name: String(first.index_name),
      unique: Number(first.non_unique) === 0,
      columns: rowsForIndex
        .slice()
        .sort((a, b) => Number(a.seq_in_index) - Number(b.seq_in_index))
        .map(row => normalized(row.column_name)),
    };
    const table = normalized(first.table_name);
    byTable.set(table, [...(byTable.get(table) ?? []), index]);
  }
  return byTable;
}

/** A unique index satisfies a lookup spec with the same ordered columns. */
export function hasEquivalentIndex(
  existing: NormalizedIndex,
  expected: LegacyIndexSpec
): boolean {
  if (expected.unique && !existing.unique) return false;
  if (existing.columns.length !== expected.columns.length) return false;
  return existing.columns.every(
    (column, index) => column === normalized(expected.columns[index])
  );
}

export function boundedNumberSuffix(
  base: string,
  suffixNumber: number
): string {
  const suffix = `-${suffixNumber}`;
  return `${base.slice(0, Math.max(0, 40 - suffix.length))}${suffix}`;
}

async function existingIndexes(): Promise<Map<string, NormalizedIndex[]>> {
  const tables = [...new Set(legacyIndexSpecs.map(spec => spec.table))];
  const placeholders = tables.map(() => "?").join(",");
  const rows = await sql<InformationSchemaIndexRow[]>(
    `SELECT TABLE_NAME table_name,INDEX_NAME index_name,NON_UNIQUE non_unique,SEQ_IN_INDEX seq_in_index,COLUMN_NAME column_name FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN (${placeholders}) ORDER BY TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX`,
    tables
  );
  return normalizeInformationSchemaIndexes(rows);
}

function alterIndexStatement(spec: LegacyIndexSpec): string {
  const kind = spec.unique ? "UNIQUE KEY" : "KEY";
  const columns = spec.columns.map(column => `\`${column}\``).join(",");
  return `ALTER TABLE \`${spec.table}\` ADD ${kind} \`${spec.name}\` (${columns})`;
}

async function ensureDeclaredIndexes(): Promise<void> {
  let indexes = await existingIndexes();
  for (const spec of legacyIndexSpecs) {
    const tableIndexes = indexes.get(spec.table) ?? [];
    if (tableIndexes.some(index => hasEquivalentIndex(index, spec))) continue;

    try {
      await sql(alterIndexStatement(spec));
    } catch (error: any) {
      // A concurrent deploy may have added the equivalent index after the
      // information_schema read; only suppress that case, never duplicate data.
      if (error?.code !== "ER_DUP_KEYNAME") throw error;
      indexes = await existingIndexes();
      const refreshed = indexes.get(spec.table) ?? [];
      if (!refreshed.some(index => hasEquivalentIndex(index, spec)))
        throw error;
      continue;
    }

    const updated = indexes.get(spec.table) ?? [];
    indexes.set(spec.table, [
      ...updated,
      {
        name: spec.name,
        unique: spec.unique,
        columns: spec.columns.map(normalized),
      },
    ]);
  }
}

async function repairConnectorDuplicates(): Promise<void> {
  const groups = await sql<Array<{ org_id: string; connector_key: string }>>(
    "SELECT org_id,connector_key FROM kr_connectors GROUP BY org_id,connector_key HAVING COUNT(*)>1"
  );
  for (const group of groups) {
    const rows = await sql<ConnectorRow[]>(
      "SELECT id,status,last_sync_at FROM kr_connectors WHERE org_id=? AND connector_key=? ORDER BY (last_sync_at IS NOT NULL) DESC,last_sync_at DESC,(status IN ('connected','connected_simulated')) DESC,id DESC",
      [group.org_id, group.connector_key]
    );
    const [, ...duplicates] = rows;
    // kr_connectors is configuration metadata only. Delete only surplus rows
    // from the duplicate config group; no customer, estimate, or financial row
    // is touched. The winner favors newest sync, then connected status, then id.
    for (const duplicate of duplicates) {
      await sql(
        "DELETE FROM kr_connectors WHERE org_id=? AND connector_key=? AND id=?",
        [group.org_id, group.connector_key, duplicate.id]
      );
    }
  }
}

function isAllowedEstimateFixture(row: EstimateRow): boolean {
  return (
    DEMO_ORG_IDS.has(row.org_id) &&
    Number(row.is_demo) === 1 &&
    row.title === BROWSER_FIXTURE_TITLE
  );
}

async function repairEstimateNumberDuplicates(): Promise<void> {
  const groups = await sql<EstimateDuplicateGroup[]>(
    "SELECT org_id,number FROM kr_estimates GROUP BY org_id,number HAVING COUNT(*)>1"
  );
  for (const group of groups) {
    const rows = await sql<EstimateRow[]>(
      "SELECT e.id,e.org_id,e.number,e.title,e.source,o.is_demo FROM kr_estimates e JOIN kr_organizations o ON o.id=e.org_id WHERE e.org_id=? AND e.number=? ORDER BY e.created_at ASC,e.id ASC",
      [group.org_id, group.number]
    );
    if (!rows.length || !rows.every(isAllowedEstimateFixture)) {
      throw new Error(
        `Cannot add estimate number uniqueness: duplicate org_id=${group.org_id} number=${group.number} ids=${rows.map(row => row.id).join(",")}. Only the exact demo browser fixture may be renumbered; repair this data explicitly before migration.`
      );
    }

    let suffixNumber = 2;
    for (const row of rows.slice(1)) {
      let candidate = boundedNumberSuffix(group.number, suffixNumber++);
      while (
        (
          await sql<Array<{ id: string }>>(
            "SELECT id FROM kr_estimates WHERE org_id=? AND number=? LIMIT 1",
            [group.org_id, candidate]
          )
        ).length
      ) {
        candidate = boundedNumberSuffix(group.number, suffixNumber++);
      }
      await sql("UPDATE kr_estimates SET number=? WHERE org_id=? AND id=?", [
        candidate,
        group.org_id,
        row.id,
      ]);
    }
  }
}

export async function migrateLegacyIndexes(): Promise<void> {
  await repairConnectorDuplicates();
  await repairEstimateNumberDuplicates();
  await ensureDeclaredIndexes();
}
