import { describe, expect, it } from "vitest";
import request from "supertest";
import { buildApp } from "./_core/index";
import { importSchema } from "@shared/contracts";
import { classifyReply } from "@shared/recoveryEngine";

describe("backend hardening", () => {
  it("emits request IDs and a Manus-compatible CSP without self/none frame ancestors", async () => {
    const response = await request(buildApp())
      .get("/api/health")
      .set("X-Request-ID", "test-request-42");
    expect(response.status).toBe(200);
    expect(response.headers["x-request-id"]).toBe("test-request-42");
    const csp = String(response.headers["content-security-policy"]);
    expect(csp).toContain("frame-ancestors https://*.manus.computer");
    expect(csp).not.toMatch(/frame-ancestors[^;]*(?:'self'|'none')/u);
  });

  it("keeps CSRF protection ahead of database access for state-changing private requests", async () => {
    const response = await request(buildApp())
      .post("/api/v1/auth/login")
      .send({ email: "owner@coolbreeze.demo", password: "wrong" });
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("CSRF_REQUIRED");
    expect(response.headers["x-request-id"]).toBeTruthy();
  });

  it("does not crash on script-specific quantity units", () => {
    expect(classifyReply("2 ಎಸಿ ಬೇಕು").entities.quantity).toBe(2);
    expect(classifyReply("2 पैनल चाहिए").entities.quantity).toBe(2);
  });

  it("accepts either boolean enrollment or a target sequence id", () => {
    expect(
      importSchema.safeParse({
        filename: "quotes.csv",
        csv: "name,phone",
        enroll: true,
      }).success
    ).toBe(true);
    expect(
      importSchema.safeParse({
        filename: "quotes.csv",
        csv: "name,phone",
        enroll: "seq_followup",
      }).success
    ).toBe(true);
    expect(
      importSchema.safeParse({
        filename: "quotes.csv",
        csv: "name,phone",
        enroll: 1,
      }).success
    ).toBe(false);
  });
});
