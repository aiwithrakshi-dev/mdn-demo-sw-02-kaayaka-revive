import "dotenv/config";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { buildApp } from "./_core/index";
import { getPool, sql } from "./db";
import { randomBytes, createHash } from "node:crypto";

const enabled = !!process.env.DATABASE_URL;
const headers = { "X-Requested-With": "XMLHttpRequest" };
let app = buildApp();
beforeEach(() => {
  app = buildApp();
});
const credentials = (email: string) => ({ email, password: "Demo@12345" });
async function login(email: string) {
  const agent = request.agent(app);
  const response = await agent
    .post("/api/v1/auth/login")
    .set(headers)
    .send(credentials(email));
  expect(response.status, JSON.stringify(response.body)).toBe(200);
  return agent;
}
afterAll(async () => {
  if (enabled) await (await getPool())?.end();
});

describe.skipIf(!enabled)(
  "Product API integration — fictional seeded database",
  () => {
    it("has an unauthenticated health endpoint, rejects private reads and requires the CSRF header", async () => {
      expect((await request(app).get("/api/health")).status).toBe(200);
      expect((await request(app).get("/api/v1/workspace")).status).toBe(401);
      expect(
        (
          await request(app)
            .post("/api/v1/auth/login")
            .send(credentials("owner@coolbreeze.demo"))
        ).status
      ).toBe(403);
    });
    it("allows all eight advertised demo accounts and reports their own identities", async () => {
      for (const email of [
        "admin@kaayaka.demo",
        "owner@coolbreeze.demo",
        "manager@coolbreeze.demo",
        "arun@coolbreeze.demo",
        "dispatch@coolbreeze.demo",
        "owner@suryakiran.demo",
        "deepa@suryakiran.demo",
        "owner@mane.demo",
      ]) {
        const agent = await login(email);
        const me = await agent.get("/api/v1/auth/me");
        expect(me.status, email).toBe(200);
        expect(me.body.user.email).toBe(email);
        await agent.post("/api/v1/auth/logout").set(headers).send({});
      }
    }, 60000);
    it("scopes owner and rep reads, blocks another tenant ID, and denies rep/admin management mutations", async () => {
      const owner = await login("owner@coolbreeze.demo");
      const rep = await login("arun@coolbreeze.demo");
      const ownerWs = await owner.get("/api/v1/workspace");
      const repWs = await rep.get("/api/v1/workspace");
      expect(ownerWs.status).toBe(200);
      expect(repWs.status).toBe(200);
      expect(ownerWs.body.estimates.length).toBeGreaterThanOrEqual(400);
      expect(repWs.body.estimates.length).toBeGreaterThan(0);
      expect(
        repWs.body.estimates.every(
          (e: { ownerId: string }) => e.ownerId === "u_arun"
        )
      ).toBe(true);
      const unowned = ownerWs.body.estimates.find(
        (e: { ownerId: string }) => e.ownerId !== "u_arun"
      );
      expect(
        (
          await rep
            .patch(`/api/v1/estimates/${unowned.id}`)
            .set(headers)
            .send({ note: "Must not persist" })
        ).status
      ).toBeGreaterThanOrEqual(400);
      expect(
        (
          await rep
            .post("/api/v1/sequences")
            .set(headers)
            .send({ name: "Forbidden sequence", purpose: "estimate_follow_up" })
        ).status
      ).toBe(403);
      expect(
        (
          await owner
            .post("/api/v1/auth/switch-organization")
            .set(headers)
            .send({ orgId: "org_mane" })
        ).status
      ).toBe(404);
      const admin = await login("admin@kaayaka.demo");
      expect((await admin.get("/api/v1/workspace")).status).toBe(403);
    }, 60000);
    it("serves an active public quote without a session but rejects invalid tokens and forged invitation payloads", async () => {
      const owner = await login("owner@coolbreeze.demo");
      const ws = await owner.get("/api/v1/workspace");
      const estimate = ws.body.estimates.find(
        (e: { status: string }) =>
          !["won", "lost", "expired"].includes(e.status)
      );
      const link = await owner
        .post(`/api/v1/estimates/${estimate.id}/public-link`)
        .set(headers)
        .send({});
      expect(link.status).toBe(200);
      const quote = await request(app).get(
        `/api/v1/public/estimates/${link.body.token}`
      );
      expect(quote.status).toBe(200);
      expect(quote.body.estimate.id).toBe(estimate.id);
      expect(
        (await request(app).get("/api/v1/public/estimates/not-a-real-token"))
          .status
      ).toBe(404);
      // This nonexistent email avoids altering any real/demo account if a regression occurs.
      const forged = Buffer.from(
        JSON.stringify({
          orgId: "org_coolbreeze",
          email: "forged-invite@invalid.demo",
          role: "owner",
        })
      ).toString("base64url");
      expect(
        (
          await request(app)
            .post("/api/v1/auth/accept-invitation")
            .set(headers)
            .send({
              token: forged,
              name: "Forged Test",
              password: "Test@92864",
            })
        ).status
      ).toBe(400);
    }, 60000);
    it("does not disclose reset links for real workspaces and locks repeated wrong passwords", async () => {
      const email = `security-${Date.now()}@workspace.demo`;
      const signup = await request(app)
        .post("/api/v1/auth/signup")
        .set(headers)
        .send({
          name: "Security fixture",
          email,
          password: "SecurityTest@19485",
          businessName: "Security Test Workspace",
          type: "hvac",
        });
      expect(signup.status, JSON.stringify(signup.body)).toBe(201);
      const forgotten = await request(app)
        .post("/api/v1/auth/forgot-password")
        .set(headers)
        .send({ email });
      expect(forgotten.status).toBe(200);
      expect(forgotten.body.demoLink).toBeUndefined();
      for (let attempt = 0; attempt < 5; attempt++) {
        const wrong = await request(app)
          .post("/api/v1/auth/login")
          .set(headers)
          .send({ email, password: "IncorrectPass@19485" });
        expect(wrong.status).toBe(attempt === 4 ? 429 : 401);
      }
      const locked = await request(app)
        .post("/api/v1/auth/login")
        .set(headers)
        .send({ email, password: "IncorrectPass@19485" });
      expect(locked.status).toBe(429);
      expect(locked.body.error.code).toBe("ACCOUNT_LOCKED");
    }, 90000);
    it("prevents sales managers from inviting owners", async () => {
      const manager = await login("manager@coolbreeze.demo");
      const response = await manager
        .post("/api/v1/team/invite")
        .set(headers)
        .send({
          name: "Escalation fixture",
          email: `escalation-${Date.now()}@workspace.demo`,
          role: "owner",
        });
      expect(response.status).toBe(403);
    }, 60000);
    it("serializes concurrent password failures", async () => {
      const email = `concurrent-${Date.now()}@workspace.demo`;
      const signup = await request(app)
        .post("/api/v1/auth/signup")
        .set(headers)
        .send({
          name: "Concurrent security fixture",
          email,
          password: "SecurityTest@19485",
          businessName: "Concurrent Security Workspace",
          type: "hvac",
        });
      expect(signup.status).toBe(201);
      const attempts = await Promise.all(
        Array.from({ length: 5 }, () =>
          request(app)
            .post("/api/v1/auth/login")
            .set(headers)
            .send({ email, password: "IncorrectPass@19485" })
        )
      );
      expect(attempts.filter(response => response.status === 401)).toHaveLength(
        4
      );
      expect(
        attempts.filter(
          response => response.body.error?.code === "ACCOUNT_LOCKED"
        )
      ).toHaveLength(1);
      const blocked = await request(app)
        .post("/api/v1/auth/login")
        .set(headers)
        .send({ email, password: "SecurityTest@19485" });
      expect(blocked.status).toBe(429);
      expect(blocked.body.error.code).toBe("ACCOUNT_LOCKED");
    }, 90000);
    it("consumes reset tokens once and invalidates existing sessions", async () => {
      const email = `reset-${Date.now()}@workspace.demo`;
      const session = request.agent(app);
      const signup = await session
        .post("/api/v1/auth/signup")
        .set(headers)
        .send({
          name: "Reset security fixture",
          email,
          password: "SecurityTest@19485",
          businessName: "Reset Security Workspace",
          type: "hvac",
        });
      expect(signup.status).toBe(201);
      expect((await session.get("/api/v1/auth/me")).status).toBe(200);
      const raw = randomBytes(32).toString("hex");
      const user = (
        await sql<any[]>("SELECT id FROM kr_users WHERE email=?", [email])
      )[0];
      await sql(
        "INSERT INTO kr_password_reset_tokens(id,user_id,token_hash,expires_at) VALUES(?,?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 30 MINUTE))",
        [
          `test_reset_${Date.now()}`,
          user.id,
          createHash("sha256").update(raw).digest("hex"),
        ]
      );
      expect(
        (
          await request(app)
            .post("/api/v1/auth/reset-password")
            .set(headers)
            .send({ token: raw, password: "ChangedTest@19485" })
        ).status
      ).toBe(200);
      expect((await session.get("/api/v1/auth/me")).status).toBe(401);
      expect(
        (
          await request(app)
            .post("/api/v1/auth/reset-password")
            .set(headers)
            .send({ token: raw, password: "ChangedAgain@19485" })
        ).status
      ).toBe(400);
    }, 90000);
    it("imports actual fictional connector rows and makes repeat sync duplicate-safe", async () => {
      const owner = await login("owner@coolbreeze.demo");
      expect(
        (
          await owner
            .post("/api/v1/connectors/jobber")
            .set(headers)
            .send({ action: "connect" })
        ).status
      ).toBe(200);
      const first = await owner
        .post("/api/v1/connectors/jobber")
        .set(headers)
        .send({ action: "sync" });
      expect(first.status, JSON.stringify(first.body)).toBe(200);
      expect(first.body.errorCount).toBe(0);
      expect(first.body.created + first.body.skipped).toBe(2);
      expect(first.body.importId).toBeTruthy();
      const repeated = await owner
        .post("/api/v1/connectors/jobber")
        .set(headers)
        .send({ action: "sync" });
      expect(repeated.status).toBe(200);
      expect(repeated.body.created).toBe(0);
      expect(repeated.body.skipped).toBe(2);
      expect(
        (
          await owner
            .post("/api/v1/connectors/invalid_key")
            .set(headers)
            .send({ action: "sync" })
        ).status
      ).toBe(400);
      await owner
        .post("/api/v1/connectors/jobber")
        .set(headers)
        .send({ action: "disconnect" });
      expect(
        (
          await owner
            .post("/api/v1/connectors/jobber")
            .set(headers)
            .send({ action: "sync" })
        ).status
      ).toBe(409);
      await owner
        .post("/api/v1/connectors/jobber")
        .set(headers)
        .send({ action: "connect" });
    }, 90000);
  }
);
