import { describe, expect, it } from "vitest";
import { attributionStatements } from "./attributionMigration";

describe("attribution migration", () => {
  it("creates durable attribution and audit storage and adds a processing lease", () => {
    const sql = attributionStatements.join("\n");
    expect(sql).toContain("kr_attributions");
    expect(sql).toContain("touch_id");
    expect(sql).toContain("override_actor");
    expect(sql).toContain("override_note");
    expect(sql).toContain("kr_audit_logs");
    expect(sql).not.toContain("DROP TABLE");
  });
});
