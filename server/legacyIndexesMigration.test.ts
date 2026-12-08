import { describe, expect, it } from "vitest";
import {
  boundedNumberSuffix,
  hasEquivalentIndex,
  legacyIndexSpecs,
  normalizeInformationSchemaIndexes,
} from "./legacyIndexesMigration";

describe("legacy index migration helpers", () => {
  it("normalizes information_schema rows into ordered index definitions", () => {
    const indexes = normalizeInformationSchemaIndexes([
      {
        table_name: "KR_ESTIMATES",
        index_name: "legacy_lookup",
        non_unique: 1,
        seq_in_index: 2,
        column_name: "status",
      },
      {
        table_name: "KR_ESTIMATES",
        index_name: "legacy_lookup",
        non_unique: 1,
        seq_in_index: 1,
        column_name: "org_id",
      },
    ]);

    expect(indexes.get("kr_estimates")).toEqual([
      { name: "legacy_lookup", unique: false, columns: ["org_id", "status"] },
    ]);
  });

  it("treats differently named equivalent keys as already satisfied", () => {
    const expected = legacyIndexSpecs.find(
      spec => spec.name === "kr_connector_unique"
    );
    expect(expected).toBeDefined();
    expect(
      hasEquivalentIndex(
        {
          name: "managed_connector_key",
          unique: true,
          columns: ["org_id", "connector_key"],
        },
        expected!
      )
    ).toBe(true);
    expect(
      hasEquivalentIndex(
        {
          name: "managed_connector_key",
          unique: false,
          columns: ["org_id", "connector_key"],
        },
        expected!
      )
    ).toBe(false);
  });

  it("keeps duplicate fixture numbers readable and within the varchar bound", () => {
    expect(boundedNumberSuffix("COO-2026-5446", 2)).toBe("COO-2026-5446-2");
    expect(boundedNumberSuffix("x".repeat(40), 12)).toBe(
      `${"x".repeat(37)}-12`
    );
    expect(boundedNumberSuffix("x".repeat(40), 12)).toHaveLength(40);
  });
});
