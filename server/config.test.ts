import { describe, expect, it } from "vitest";
import { readRuntimeConfig } from "./config";
const base = {
  DATABASE_URL: "mysql://fictional:fictional@localhost/fictional",
};
describe("runtime configuration", () => {
  it("supports random hashed sessions without a signing secret", () => {
    const config = readRuntimeConfig(base);
    expect(config.SESSION_SECRET).toBeUndefined();
    expect(config.DEMO_MODE).toBe("true");
    expect(config.DEFAULT_TIMEZONE).toBe("Asia/Kolkata");
  });
  it("rejects invalid deployment flags and ports without leaking values", () => {
    expect(() => readRuntimeConfig({ ...base, PORT: "99999" })).toThrow("PORT");
    expect(() => readRuntimeConfig({ ...base, DEMO_MODE: "yes" })).toThrow(
      "DEMO_MODE"
    );
    expect(() =>
      readRuntimeConfig({ ...base, AI_PROVIDER: "external" })
    ).toThrow("AI_PROVIDER");
  });
  it("rejects malformed origins and timezone names", () => {
    expect(() =>
      readRuntimeConfig({ ...base, APP_URL: "not-an-origin" })
    ).toThrow("APP_URL");
    expect(() =>
      readRuntimeConfig({ ...base, DEFAULT_TIMEZONE: "Unspecified/Zone" })
    ).toThrow("DEFAULT_TIMEZONE");
  });
});
