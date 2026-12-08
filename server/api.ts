import { resetDemoOrg } from "./seed";
import { launchCampaign } from "./callCampaignService";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import bcrypt from "bcryptjs";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import {
  classifyReply,
  selectRequestedVisitSlot,
  optOutConfirmation,
  type Language,
} from "@shared/recoveryEngine";
import { getWorkspace } from "./workspaceService";
import { importCsv } from "./importService";
import { getVisitSlots, bookVisit as persistVisit } from "./visitService";
import { mintPublicLink } from "./publicLinks";
import {
  appendEvent,
  recordEngagement,
  stopEnrollments,
  optOutCustomer,
  addTask,
  markEstimateWon,
  overrideAttribution,
  dispatchAutomated,
  enrollEstimate,
  createDefaultSequences,
  runSequenceBatch,
} from "./recoveryService";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { sql, transaction } from "./db";
import {
  authLoginSchema,
  authSignupSchema,
  estimateActionSchema,
  estimateCreateSchema,
  estimatePatchSchema,
  customerPatchSchema,
  customerSchema,
  visitCreateSchema,
  visitPatchSchema,
  messageSchema,
  inboxPatchSchema,
  sequenceCreateSchema,
  sequencePatchSchema,
  callSimulateSchema,
  campaignCreateSchema,
  importSchema,
  connectorSchema,
  inviteSchema,
  resetPasswordSchema,
  switchOrganizationSchema,
  publicAcceptSchema,
  publicBodySchema,
  publicBookSchema,
} from "@shared/contracts";
import { APP_NAME, DEFAULT_TIMEZONE, OPT_OUT_KEYWORDS } from "@shared/product";

type Row = Record<string, any>;
type AuthRequest = Request & {
  user?: Row;
  org?: Row;
  membership?: Row;
  token?: string;
};
const asyncRoute =
  (
    handler: (
      req: AuthRequest,
      res: Response,
      next: NextFunction
    ) => Promise<void>
  ) =>
  (req: Request, res: Response, next: NextFunction) => {
    handler(req as AuthRequest, res, next).catch(next);
  };
const json = (value: unknown, fallback: any = {}) => {
  try {
    return value ? JSON.parse(String(value)) : fallback;
  } catch {
    return fallback;
  }
};
const iso = (value: any) => (value ? new Date(value).toISOString() : undefined);
const now = () => new Date();
const id = (prefix: string) => `${prefix}_${randomUUID().replaceAll("-", "")}`;
const estimateNumber = (slug: string) =>
  `${slug.slice(0, 3).toUpperCase()}-${new Date().getFullYear()}-${randomBytes(
    5
  )
    .toString("hex")
    .toUpperCase()}`;
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const firstName = (name: string) => name.split(/\s+/)[0] || name;
const isOptOut = (body: string) => {
  const s = body.trim().toLowerCase();
  return OPT_OUT_KEYWORDS.some(k => s === k || s.includes(k.toLowerCase()));
};
const classify = (body: string) => {
  const c = classifyReply(body);
  return { ...c, confidence: Math.round(c.confidence * 100) };
};
const attributionOverrideSchema = z.object({
  attributed: z.boolean(),
  note: z.string().trim().min(10).max(2000),
});
const errorBody = (
  code: string,
  message: string,
  fields: Record<string, unknown> = {}
) => ({ error: { code, message, fields } });
function fail(
  res: Response,
  status: number,
  code: string,
  message: string,
  fields: Record<string, unknown> = {}
) {
  res.status(status).json(errorBody(code, message, fields));
}
function parse<T>(
  schema: { safeParse: (v: unknown) => any },
  body: unknown,
  res: Response
): T | undefined {
  const result = schema.safeParse(body);
  if (!result.success) {
    fail(
      res,
      400,
      "VALIDATION_ERROR",
      "Please check the highlighted fields.",
      result.error.flatten?.().fieldErrors ?? {}
    );
    return undefined;
  }
  return result.data as T;
}
function cookie(req: Request, name: string) {
  const value = req.headers.cookie
    ?.split(";")
    .map(x => x.trim())
    .find(x => x.startsWith(`${name}=`));
  return value ? decodeURIComponent(value.slice(name.length + 1)) : undefined;
}
function cookieSecure(req: Request) {
  return (
    req.headers["x-forwarded-proto"] === "https" ||
    String(req.headers.origin || "").startsWith("https://")
  );
}
function setCookie(
  res: Response,
  req: Request,
  name: string,
  value: string,
  maxAge: number
) {
  const sameSite = cookieSecure(req) ? "None" : "Lax";
  const secure = cookieSecure(req) ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${name}=${encodeURIComponent(value)}; Max-Age=${maxAge}; Path=/; HttpOnly; SameSite=${sameSite}${secure}`
  );
}
function clearCookie(res: Response, req: Request, name: string) {
  setCookie(res, req, name, "", 0);
}
async function getAuth(req: AuthRequest) {
  const token = cookie(req, "kr_session");
  if (!token) return;
  const rows = await sql<Row[]>(
    "SELECT u.*,s.id session_id FROM kr_sessions s JOIN kr_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP() LIMIT 1",
    [hash(token)]
  );
  if (rows[0]) {
    req.user = rows[0];
    req.token = token;
    await sql(
      "UPDATE kr_sessions SET last_seen_at=UTC_TIMESTAMP(),expires_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 14 DAY) WHERE token_hash=?",
      [hash(token)]
    );
  }
}
const auth = asyncRoute(async (req, _res, next) => {
  await getAuth(req);
  next();
});
const required = asyncRoute(async (req, res, next) => {
  await getAuth(req);
  if (!req.user) {
    fail(res, 401, "UNAUTHENTICATED", "Please sign in to continue.");
    return;
  }
  next();
});
const orgRequired = asyncRoute(async (req, res, next) => {
  const memberships = await sql<Row[]>(
    "SELECT m.*,o.name,o.slug,o.type,o.is_demo,o.timezone,o.sender_name,o.created_at org_created_at FROM kr_memberships m JOIN kr_organizations o ON o.id=m.org_id WHERE m.user_id=? AND m.status='active' ORDER BY o.created_at",
    [req.user!.id]
  );
  if (!memberships.length && !req.user!.is_platform_admin) {
    fail(
      res,
      403,
      "NO_ORGANIZATION",
      "Your account is not assigned to an organization."
    );
    return;
  }
  const selected = cookie(req, "kr_org");
  const domain = String(req.user!.email || "").split("@")[1] || "";
  const preferredSlug =
    domain === "coolbreeze.demo"
      ? "coolbreeze"
      : domain === "suryakiran.demo"
        ? "suryakiran-solar"
        : domain === "mane.demo"
          ? "mane-interiors"
          : undefined;
  req.membership = memberships.find(x => x.org_id === selected) ??
    (preferredSlug
      ? memberships.find(x => x.slug === preferredSlug)
      : undefined) ??
    memberships[0] ?? { org_id: "org_coolbreeze", role: "owner" };
  const selectedMembership = memberships.find(
    x => x.org_id === req.membership!.org_id
  );
  req.org = selectedMembership
    ? { ...selectedMembership, id: selectedMembership.org_id }
    : (
        await sql<Row[]>("SELECT * FROM kr_organizations WHERE id=?", [
          req.membership!.org_id,
        ])
      )[0];
  if (!req.org) {
    fail(res, 404, "ORGANIZATION_NOT_FOUND", "Organization not found.");
    return;
  }
  if (
    req.user!.is_platform_admin &&
    !req.path.startsWith("/auth/") &&
    !req.path.startsWith("/admin")
  ) {
    fail(
      res,
      403,
      "FORBIDDEN",
      "Platform admins use the admin console for organization data."
    );
    return;
  }
  next();
});
const role = (...roles: string[]) =>
  asyncRoute(async (req, res, next) => {
    if (req.user?.is_platform_admin || roles.includes(req.membership?.role)) {
      next();
      return;
    }
    fail(res, 403, "FORBIDDEN", "Your role cannot perform this action.");
  });
const csrf = (req: Request, res: Response, next: NextFunction) => {
  if (
    ["POST", "PATCH", "PUT", "DELETE"].includes(req.method) &&
    !req.path.startsWith("/public/") &&
    req.headers["x-requested-with"] !== "XMLHttpRequest"
  ) {
    fail(
      res,
      403,
      "CSRF_REQUIRED",
      "State-changing requests require X-Requested-With: XMLHttpRequest."
    );
    return;
  }
  next();
};
const repWhere = (req: AuthRequest, alias = "e") =>
  req.membership?.role === "sales_rep"
    ? ` AND ${alias}.owner_id=${JSON.stringify(req.user!.id)}`
    : "";
const repParam = (req: AuthRequest): unknown[] =>
  req.membership?.role === "sales_rep" ? [req.user!.id] : [];
const conversationScope = (req: AuthRequest, alias = "c") =>
  req.membership?.role === "sales_rep"
    ? ` AND EXISTS (SELECT 1 FROM kr_estimates se WHERE se.org_id=${alias}.org_id AND se.id=${alias}.estimate_id AND se.owner_id=?)`
    : req.membership?.role === "dispatcher"
      ? ` AND EXISTS (SELECT 1 FROM kr_visits sv WHERE sv.org_id=${alias}.org_id AND sv.estimate_id=${alias}.estimate_id)`
      : "";
const customerOut = (r: Row) => ({
  id: r.id,
  name: r.name,
  phone: r.phone,
  email: r.email ?? undefined,
  area: r.area ?? undefined,
  language: r.language,
  source: r.source,
  optedOut: !!r.opted_out,
  lastServiceAt: iso(r.last_service_at),
});
const estimateOut = (r: Row) => ({
  id: r.id,
  number: r.number,
  customerId: r.customer_id,
  customerName: r.customer_name,
  title: r.title,
  jobType: r.job_type,
  amount: Number(r.amount),
  status: r.status,
  temperature: r.temperature,
  ownerId: r.owner_id ?? undefined,
  ownerName: r.owner_name ?? undefined,
  createdAt: iso(r.created_at),
  sentAt: iso(r.sent_at),
  lastTouchAt: iso(r.last_touch_at),
  lastReplyAt: iso(r.last_reply_at),
  area: r.area ?? undefined,
  phone: r.phone ?? undefined,
  language: r.language,
  items: json(r.items, []),
  events: json(r.events, []),
  validUntil: iso(r.valid_until),
  attributed: r.attributed === null ? undefined : !!r.attributed,
  attributionReason: r.attribution_reason ?? undefined,
  wonAt: iso(r.won_at),
  nextStep: r.next_step ?? undefined,
});
async function estimates(orgId: string, req?: AuthRequest) {
  const rows = await sql<Row[]>(
    `SELECT e.*,c.name customer_name,c.phone,c.language,u.name owner_name FROM kr_estimates e JOIN kr_customers c ON c.id=e.customer_id LEFT JOIN kr_users u ON u.id=e.owner_id WHERE e.org_id=?${req ? repWhere(req) : ""} ORDER BY e.created_at DESC LIMIT 1000`,
    [orgId]
  );
  return rows.map(estimateOut);
}
async function findEstimate(req: AuthRequest, estimateId: string) {
  const rows = await sql<Row[]>(
    `SELECT e.*,c.name customer_name,c.phone,c.language,c.opted_out,u.name owner_name FROM kr_estimates e JOIN kr_customers c ON c.id=e.customer_id LEFT JOIN kr_users u ON u.id=e.owner_id WHERE e.org_id=? AND e.id=?${repWhere(req)}`,
    [req.org!.id, estimateId]
  );
  return rows[0];
}
async function addActivity(
  orgId: string,
  action: string,
  detail: string,
  actor: string
) {
  await sql(
    "INSERT INTO kr_activity (id,org_id,action,detail,actor) VALUES (?,?,?,?,?)",
    [id("act"), orgId, action, detail, actor]
  );
}
async function conversationFor(
  orgId: string,
  customerId: string,
  estimateId?: string
) {
  let rows = await sql<Row[]>(
    "SELECT * FROM kr_conversations WHERE org_id=? AND customer_id=? AND (estimate_id=? OR ? IS NULL) ORDER BY updated_at DESC LIMIT 1",
    [orgId, customerId, estimateId ?? null, estimateId ?? null]
  );
  if (!rows[0]) {
    const cid = id("conv");
    await sql(
      "INSERT INTO kr_conversations (id,org_id,customer_id,estimate_id,last_message) VALUES (?,?,?,?,?)",
      [cid, orgId, customerId, estimateId ?? null, ""]
    );
    rows = await sql<Row[]>("SELECT * FROM kr_conversations WHERE id=?", [cid]);
  }
  return rows[0];
}
async function bookVisit(
  req: AuthRequest,
  e: Row,
  startsAt: string,
  crewId?: string,
  bookedBy = "user"
) {
  return persistVisit({
    orgId: req.org!.id,
    estimateId: e.id,
    startsAt,
    crewId,
    bookedBy,
  });
}
async function markWon(req: AuthRequest, e: Row) {
  return markEstimateWon(req.org!.id, e.id, req.user!.name, Number(e.amount));
}

export function createApiRouter() {
  const router = express.Router();
  router.use(express.json({ limit: "6mb" }));
  router.use(express.urlencoded({ extended: true, limit: "6mb" }));
  router.use(csrf);
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
  });
  const publicLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: req => {
      const token = req.path.split("/")[2] || "";
      return /^[a-f0-9]{64}$/i.test(token)
        ? `public:${hash(token)}`
        : `invalid:${ipKeyGenerator(req.ip || "unknown")}`;
    },
  });
  router.get("/health", (_req, res) =>
    res.json({ status: "ok", app: APP_NAME })
  );
  router.get(
    "/health/ready",
    asyncRoute(async (_req, res) => {
      await sql("SELECT 1");
      res.json({ status: "ready" });
    })
  );

  router.post(
    "/auth/login",
    authLimiter,
    asyncRoute(async (req, res) => {
      const input = parse<{ email: string; password: string }>(
        authLoginSchema,
        req.body,
        res
      );
      if (!input) return;
      const outcome: Row = await transaction(async connection => {
        const [rows] = await connection.execute<any[]>(
          "SELECT * FROM kr_users WHERE email=? LIMIT 1 FOR UPDATE",
          [input.email.toLowerCase()]
        );
        const user = rows[0];
        if (!user)
          return {
            status: 401,
            code: "INVALID_CREDENTIALS",
            message: "Email or password is incorrect.",
          };
        if (
          user.locked_until &&
          new Date(user.locked_until).getTime() > Date.now()
        )
          return {
            status: 429,
            code: "ACCOUNT_LOCKED",
            message: "Too many attempts. Try again in 15 minutes.",
          };
        if (!(await bcrypt.compare(input.password, user.password_hash))) {
          const expiredLock =
            user.locked_until &&
            new Date(user.locked_until).getTime() <= Date.now();
          const failed =
            (expiredLock ? 0 : Number(user.failed_login_count)) + 1;
          await connection.execute(
            "UPDATE kr_users SET failed_login_count=?,locked_until=? WHERE id=?",
            [
              failed,
              failed >= 5 ? new Date(Date.now() + 15 * 60000) : null,
              user.id,
            ]
          );
          return {
            status: failed >= 5 ? 429 : 401,
            code: failed >= 5 ? "ACCOUNT_LOCKED" : "INVALID_CREDENTIALS",
            message:
              failed >= 5
                ? "Too many attempts. Try again in 15 minutes."
                : "Email or password is incorrect.",
          };
        }
        const raw = randomBytes(32).toString("hex");
        await connection.execute(
          "UPDATE kr_users SET failed_login_count=0,locked_until=NULL,last_login_at=UTC_TIMESTAMP() WHERE id=?",
          [user.id]
        );
        await connection.execute(
          "INSERT INTO kr_sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 14 DAY))",
          [id("sess"), user.id, hash(raw)]
        );
        return { status: 200, user, raw };
      });
      if (outcome.status !== 200) {
        fail(res, outcome.status, outcome.code, outcome.message);
        return;
      }
      const { user, raw } = outcome;
      setCookie(res, req, "kr_session", raw, 14 * 86400);
      res.json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.is_platform_admin ? "platform_admin" : undefined,
          isPlatformAdmin: !!user.is_platform_admin,
        },
      });
    })
  );
  router.post(
    "/auth/signup",
    authLimiter,
    asyncRoute(async (req, res) => {
      const input = parse<any>(authSignupSchema, req.body, res);
      if (!input) return;
      const exists = await sql<Row[]>("SELECT id FROM kr_users WHERE email=?", [
        input.email.toLowerCase(),
      ]);
      if (exists[0]) {
        fail(
          res,
          409,
          "EMAIL_EXISTS",
          "An account with this email already exists."
        );
        return;
      }
      const userId = id("user"),
        orgId = id("org");
      const passwordHash = await bcrypt.hash(input.password, 12);
      await transaction(async connection => {
        await connection.execute(
          "INSERT INTO kr_users (id,email,name,password_hash) VALUES (?,?,?,?)",
          [userId, input.email.toLowerCase(), input.name, passwordHash]
        );
        await connection.execute(
          "INSERT INTO kr_organizations (id,name,slug,type,timezone,sender_name,is_demo,settings) VALUES (?,?,?,?,?,?,0,?)",
          [
            orgId,
            input.businessName,
            `${input.businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${userId.slice(-5)}`,
            input.type,
            DEFAULT_TIMEZONE,
            `${input.name.split(" ")[0]} from ${input.businessName}`,
            JSON.stringify({ onboarding: true }),
          ]
        );
        await connection.execute(
          "INSERT INTO kr_memberships (id,org_id,user_id,role) VALUES (?,?,?,'owner')",
          [id("mem"), orgId, userId]
        );
      });
      await createDefaultSequences(orgId, input.type);
      const raw = randomBytes(32).toString("hex");
      await sql(
        "INSERT INTO kr_sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 14 DAY))",
        [id("sess"), userId, hash(raw)]
      );
      setCookie(res, req, "kr_session", raw, 14 * 86400);
      res.status(201).json({
        user: {
          id: userId,
          name: input.name,
          email: input.email.toLowerCase(),
          isPlatformAdmin: false,
        },
        org: {
          id: orgId,
          name: input.businessName,
          type: input.type,
          isDemo: false,
        },
      });
    })
  );
  router.post(
    "/auth/logout",
    auth,
    asyncRoute(async (req, res) => {
      if (req.token)
        await sql("DELETE FROM kr_sessions WHERE token_hash=?", [
          hash(req.token),
        ]);
      clearCookie(res, req, "kr_session");
      res.json({ success: true });
    })
  );
  router.post(
    "/auth/forgot-password",
    authLimiter,
    asyncRoute(async (req, res) => {
      const input = parse<{ email: string }>(
        z.object({ email: z.string().email().max(320) }),
        req.body,
        res
      );
      if (!input) return;
      const user = (
        await sql<Row[]>(
          `SELECT u.id,u.email,EXISTS(SELECT 1 FROM kr_memberships m JOIN kr_organizations o ON o.id=m.org_id WHERE m.user_id=u.id AND o.is_demo=1) demo_reset FROM kr_users u WHERE u.email=?`,
          [input.email.toLowerCase()]
        )
      )[0];
      const response: Row = { success: true };
      if (user) {
        const raw = randomBytes(32).toString("hex");
        await sql(
          "INSERT INTO kr_password_reset_tokens(id,user_id,token_hash,expires_at) VALUES(?,?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 30 MINUTE))",
          [id("reset"), user.id, hash(raw)]
        );
        if (
          [
            "admin@kaayaka.demo",
            "owner@coolbreeze.demo",
            "manager@coolbreeze.demo",
            "arun@coolbreeze.demo",
            "dispatch@coolbreeze.demo",
            "owner@suryakiran.demo",
            "deepa@suryakiran.demo",
            "owner@mane.demo",
          ].includes(user.email) &&
          process.env.DEMO_MODE !== "false"
        )
          response.demoLink = `/reset-password/${raw}`;
      }
      res.json(response);
    })
  );
  router.post(
    "/auth/reset-password",
    authLimiter,
    asyncRoute(async (req, res) => {
      const input = parse<any>(resetPasswordSchema, req.body, res);
      if (!input) return;
      const passwordHash = await bcrypt.hash(input.password, 12);
      const updated = await transaction(async connection => {
        const [rows] = await connection.execute<any[]>(
          "SELECT * FROM kr_password_reset_tokens WHERE token_hash=? AND used_at IS NULL AND expires_at>UTC_TIMESTAMP() FOR UPDATE",
          [hash(input.token)]
        );
        if (!rows[0]) return false;
        await connection.execute(
          "UPDATE kr_users SET password_hash=?,failed_login_count=0,locked_until=NULL WHERE id=?",
          [passwordHash, rows[0].user_id]
        );
        await connection.execute(
          "UPDATE kr_password_reset_tokens SET used_at=UTC_TIMESTAMP() WHERE id=?",
          [rows[0].id]
        );
        await connection.execute("DELETE FROM kr_sessions WHERE user_id=?", [
          rows[0].user_id,
        ]);
        return true;
      });
      if (!updated) {
        fail(
          res,
          400,
          "RESET_TOKEN_INVALID",
          "This reset link is invalid or expired."
        );
        return;
      }
      clearCookie(res, req, "kr_session");
      res.json({ success: true });
    })
  );

  router.post(
    "/auth/accept-invitation",
    authLimiter,
    asyncRoute(async (req, res) => {
      const token = String(req.body?.token ?? "");
      const name = String(req.body?.name ?? "").trim();
      const password = String(req.body?.password ?? "");
      if (
        token.length < 32 ||
        name.length < 2 ||
        password.length < 8 ||
        !/[A-Za-z]/.test(password) ||
        !/[0-9]/.test(password)
      ) {
        fail(
          res,
          400,
          "VALIDATION_ERROR",
          "Invitation details or password are invalid."
        );
        return;
      }
      const rows = await sql<Row[]>(
        "SELECT * FROM kr_invitations WHERE token_hash=? AND used_at IS NULL AND expires_at>UTC_TIMESTAMP() LIMIT 1",
        [hash(token)]
      );
      const invitation = rows[0];
      if (!invitation) {
        fail(
          res,
          400,
          "INVITATION_INVALID",
          "This invitation link is invalid or expired."
        );
        return;
      }
      const existing = await sql<Row[]>(
        "SELECT id FROM kr_users WHERE email=? LIMIT 1",
        [String(invitation.email).toLowerCase()]
      );
      if (existing[0]) {
        fail(
          res,
          409,
          "INVITATION_ACCOUNT_EXISTS",
          "An account already exists for this email. Sign in and ask an owner to add the workspace."
        );
        return;
      }
      const userId = id("user");
      await sql(
        "INSERT INTO kr_users (id,email,name,password_hash) VALUES (?,?,?,?)",
        [
          userId,
          String(invitation.email).toLowerCase(),
          name,
          await bcrypt.hash(password, 12),
        ]
      );
      await sql(
        "INSERT INTO kr_memberships (id,org_id,user_id,role) VALUES (?,?,?,?)",
        [id("mem"), invitation.org_id, userId, invitation.role]
      );
      const used = await sql<any>(
        "UPDATE kr_invitations SET used_at=UTC_TIMESTAMP() WHERE id=? AND used_at IS NULL",
        [invitation.id]
      );
      if (!used.affectedRows) {
        fail(
          res,
          409,
          "INVITATION_USED",
          "This invitation has already been accepted."
        );
        return;
      }
      const raw = randomBytes(32).toString("hex");
      await sql(
        "INSERT INTO kr_sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 14 DAY))",
        [id("sess"), userId, hash(raw)]
      );
      setCookie(res, req, "kr_session", raw, 14 * 86400);
      const org = (
        await sql<Row[]>("SELECT * FROM kr_organizations WHERE id=?", [
          invitation.org_id,
        ])
      )[0];
      res.status(201).json({
        success: true,
        user: {
          id: userId,
          name,
          email: invitation.email,
          isPlatformAdmin: false,
        },
        org: {
          id: org.id,
          name: org.name,
          type: org.type,
          isDemo: !!org.is_demo,
        },
      });
    })
  );
  const publicRouter = express.Router();
  publicRouter.use(publicLimiter);
  router.use("/public", publicRouter);
  router.use("/", required, orgRequired);
  router.use(
    asyncRoute(async (req, res, next) => {
      res.setHeader("Cache-Control", "private, no-store");
      const parts = req.path.split("/").filter(Boolean),
        resource = parts[0],
        entityId = parts[1],
        r = req.membership?.role;
      if (
        entityId &&
        [
          "estimates",
          "inbox",
          "customers",
          "visits",
          "calls",
          "sequences",
          "imports",
        ].includes(resource) &&
        !["simulate", "run"].includes(entityId) &&
        !z
          .string()
          .max(64)
          .regex(/^[a-zA-Z0-9_-]+$/)
          .safeParse(entityId).success
      ) {
        fail(res, 400, "VALIDATION_ERROR", "Invalid record identifier.");
        return;
      }
      if (
        [
          "sequences",
          "campaigns",
          "imports",
          "connectors",
          "activity",
        ].includes(resource) &&
        !["owner", "sales_manager"].includes(r)
      ) {
        fail(res, 403, "FORBIDDEN", "Your role cannot access this resource.");
        return;
      }
      if (resource === "calls" && r === "dispatcher") {
        fail(
          res,
          403,
          "FORBIDDEN",
          "Dispatchers use visit-related conversations and the schedule."
        );
        return;
      }
      if (
        resource === "settings" &&
        req.method !== "GET" &&
        entityId !== "account" &&
        r !== "owner"
      ) {
        fail(
          res,
          403,
          "FORBIDDEN",
          "Only the owner can change business settings."
        );
        return;
      }
      if (
        r === "sales_rep" &&
        entityId &&
        ["inbox", "customers", "visits", "calls"].includes(resource) &&
        entityId !== "simulate"
      ) {
        const query =
          resource === "inbox"
            ? "SELECT c.id FROM kr_conversations c JOIN kr_estimates e ON e.id=c.estimate_id AND e.org_id=c.org_id WHERE c.org_id=? AND c.id=? AND e.owner_id=?"
            : resource === "customers"
              ? "SELECT c.id FROM kr_customers c JOIN kr_estimates e ON e.customer_id=c.id AND e.org_id=c.org_id WHERE c.org_id=? AND c.id=? AND e.owner_id=?"
              : resource === "visits"
                ? "SELECT v.id FROM kr_visits v JOIN kr_estimates e ON e.id=v.estimate_id AND e.org_id=v.org_id WHERE v.org_id=? AND v.id=? AND e.owner_id=?"
                : "SELECT c.id FROM kr_calls c JOIN kr_estimates e ON e.id=c.estimate_id AND e.org_id=c.org_id WHERE c.org_id=? AND c.id=? AND e.owner_id=?";
        if (
          !(await sql<Row[]>(query, [req.org!.id, entityId, req.user!.id]))[0]
        ) {
          fail(res, 404, "NOT_FOUND", "Record not found.");
          return;
        }
      }
      if (r === "dispatcher" && resource === "inbox" && entityId) {
        if (
          !(
            await sql<Row[]>(
              "SELECT c.id FROM kr_conversations c WHERE c.org_id=? AND c.id=? AND EXISTS(SELECT 1 FROM kr_visits v WHERE v.org_id=c.org_id AND v.estimate_id=c.estimate_id)",
              [req.org!.id, entityId]
            )
          )[0]
        ) {
          fail(res, 404, "NOT_FOUND", "Visit-related conversation not found.");
          return;
        }
      }
      next();
    })
  );
  router.get(
    "/auth/me",
    asyncRoute(async (req, res) => {
      const memberships = await sql<Row[]>(
        "SELECT DISTINCT o.id,o.name,o.type,m.role FROM kr_memberships m JOIN kr_organizations o ON o.id=m.org_id WHERE m.user_id=? AND m.status='active'",
        [req.user!.id]
      );
      res.json({
        user: {
          id: req.user!.id,
          name: req.user!.name,
          email: req.user!.email,
          role: req.membership?.role,
          isPlatformAdmin: !!req.user!.is_platform_admin,
        },
        org: {
          id: req.org!.id,
          name: req.org!.name,
          type: req.org!.type,
          isDemo: !!req.org!.is_demo,
        },
        organizations: memberships,
      });
    })
  );
  router.post(
    "/auth/switch-organization",
    asyncRoute(async (req, res) => {
      const input = parse<any>(switchOrganizationSchema, req.body, res);
      if (!input) return;
      const rows = await sql<Row[]>(
        "SELECT o.* FROM kr_memberships m JOIN kr_organizations o ON o.id=m.org_id WHERE m.user_id=? AND m.org_id=? AND m.status='active'",
        [req.user!.id, input.orgId]
      );
      if (!rows[0] && !req.user!.is_platform_admin) {
        fail(
          res,
          404,
          "ORGANIZATION_NOT_FOUND",
          "You do not belong to that organization."
        );
        return;
      }
      setCookie(res, req, "kr_org", input.orgId, 14 * 86400);
      res.json({ success: true, org: rows[0] ?? { id: input.orgId } });
    })
  );
  router.post(
    "/auth/sessions/others",
    asyncRoute(async (req, res) => {
      await sql("DELETE FROM kr_sessions WHERE user_id=? AND token_hash<>?", [
        req.user!.id,
        hash(req.token ?? ""),
      ]);
      res.json({ success: true });
    })
  );
  router.get(
    "/workspace",
    asyncRoute(async (req, res) => {
      res.json(
        await getWorkspace(req.org!.id, req.user!.id, req.membership!.role)
      );
    })
  );

  router.get(
    "/estimates",
    asyncRoute(async (req, res) => {
      const data = await estimates(req.org!.id, req);
      res.json({
        data,
        page: Number(req.query.page ?? 1),
        pageSize: Math.min(100, Number(req.query.pageSize ?? data.length)),
        total: data.length,
      });
    })
  );
  router.post(
    "/estimates",
    role("owner", "sales_manager", "sales_rep"),
    asyncRoute(async (req, res) => {
      const input = parse<any>(estimateCreateSchema, req.body, res);
      if (!input) return;
      if (
        req.membership!.role === "sales_rep" &&
        input.ownerId &&
        input.ownerId !== req.user!.id
      ) {
        fail(
          res,
          403,
          "FORBIDDEN",
          "Sales reps can only own their own estimates."
        );
        return;
      }
      const customerRows = await sql<Row[]>(
        "SELECT * FROM kr_customers WHERE org_id=? AND phone=? LIMIT 1",
        [req.org!.id, input.phone]
      );
      const customerId = customerRows[0]?.id ?? id("cust");
      if (!customerRows[0])
        await sql(
          "INSERT INTO kr_customers (id,org_id,name,phone,area,language,source) VALUES (?,?,?,?,?,'en','manual')",
          [
            customerId,
            req.org!.id,
            input.customerName,
            input.phone,
            input.area ?? null,
          ]
        );
      const token = randomBytes(24).toString("hex"),
        estimateId = id("est"),
        number = estimateNumber(req.org!.slug),
        amount = input.amount;
      const item = [
        {
          description: input.title,
          quantity: 1,
          unitPrice: amount,
          total: amount,
        },
      ];
      await sql(
        "INSERT INTO kr_estimates (id,org_id,number,customer_id,owner_id,title,job_type,amount,temperature,area,sent_at,public_token_hash,public_token,items,events,next_step) VALUES (?,?,?,?,?,?,?,?,? ,?,UTC_TIMESTAMP(),?,?,?,?,?)",
        [
          estimateId,
          req.org!.id,
          number,
          customerId,
          req.user!.id,
          input.title,
          input.jobType ?? input.title,
          amount,
          "warm",
          input.area ?? null,
          hash(token),
          "",
          JSON.stringify(item),
          JSON.stringify([
            {
              id: id("event"),
              type: "created",
              body: "Estimate created",
              actor: req.user!.name,
              createdAt: now().toISOString(),
            },
          ]),
          "Start follow-up",
        ]
      );
      await addActivity(
        req.org!.id,
        "estimate_created",
        `${number} created`,
        req.user!.name
      );
      res
        .status(201)
        .json(
          estimateOut(
            (
              await sql<Row[]>(
                "SELECT e.*,c.name customer_name,c.phone,c.language,u.name owner_name FROM kr_estimates e JOIN kr_customers c ON c.id=e.customer_id LEFT JOIN kr_users u ON u.id=e.owner_id WHERE e.id=?",
                [estimateId]
              )
            )[0]
          )
        );
    })
  );
  router.patch(
    "/estimates/:id",
    role("owner", "sales_manager", "sales_rep"),
    asyncRoute(async (req, res) => {
      const input = parse<any>(estimatePatchSchema, req.body, res);
      if (!input) return;
      const estimate = await findEstimate(req, req.params.id);
      if (!estimate) {
        fail(res, 404, "NOT_FOUND", "Estimate not found.");
        return;
      }
      const changes: string[] = [],
        params: unknown[] = [];
      if (input.ownerId !== undefined) {
        if (
          req.membership!.role === "sales_rep" &&
          input.ownerId !== req.user!.id
        ) {
          fail(res, 403, "FORBIDDEN", "Sales reps cannot reassign estimates.");
          return;
        }
        changes.push("owner_id=?");
        params.push(input.ownerId);
      }
      if (input.status) {
        if (input.status === "won") {
          await markEstimateWon(
            req.org!.id,
            estimate.id,
            req.user!.name,
            input.amount ?? Number(estimate.amount)
          );
        } else {
          changes.push("status=?");
          params.push(input.status);
        }
        if (input.status === "lost" && input.lostReason) {
          changes.push("next_step=?");
          params.push(`Lost: ${input.lostReason}`);
        }
      }
      if (input.amount !== undefined && input.status !== "won") {
        changes.push("amount=?");
        params.push(input.amount);
      }
      if (changes.length) {
        params.push(req.org!.id, req.params.id);
        await sql(
          `UPDATE kr_estimates SET ${changes.join(",")} WHERE org_id=? AND id=?`,
          params
        );
      }
      if (input.note) {
        const events = json(estimate.events, []);
        events.push({
          id: id("event"),
          type: "note",
          body: input.note,
          actor: req.user!.name,
          createdAt: now().toISOString(),
        });
        await sql("UPDATE kr_estimates SET events=? WHERE org_id=? AND id=?", [
          JSON.stringify(events),
          req.org!.id,
          req.params.id,
        ]);
      }
      res.json(estimateOut(await findEstimate(req, req.params.id)));
    })
  );
  router.post(
    "/estimates/:id/action",
    role("owner", "sales_manager", "sales_rep"),
    asyncRoute(async (req, res) => {
      const input = parse<any>(estimateActionSchema, req.body, res);
      if (!input) return;
      const e = await findEstimate(req, req.params.id);
      if (!e) {
        fail(res, 404, "NOT_FOUND", "Estimate not found.");
        return;
      }
      if (input.action === "simulate_reply") {
        res.json({
          success: true,
          ...(await simulateReply(req, e, input.body ?? "Yes interested")),
        });
        return;
      }
      if (input.action === "book_visit") {
        const slots = await getVisitSlots({
          orgId: req.org!.id,
          estimateId: e.id,
        });
        await bookVisit(
          req,
          e,
          input.startsAt ?? slots[0]?.startsAt,
          input.crewId ?? slots[0]?.crewId
        );
      } else if (input.action === "start_follow_up") {
        await enrollEstimate(req.org!.id, e.id);
        void runSequenceBatch().catch(error =>
          console.error("Sequence run failed", error)
        );
      } else if (input.action === "pause") {
        await stopEnrollments(req.org!.id, e.id);
        await sql(
          "UPDATE kr_estimates SET next_step='Paused by user' WHERE org_id=? AND id=?",
          [req.org!.id, e.id]
        );
        await appendEvent(
          req.org!.id,
          e.id,
          "follow_up_paused",
          "Paused by user",
          req.user!.name
        );
      } else if (input.action === "send_now") {
        const result = await dispatchAutomated({
          orgId: req.org!.id,
          estimateId: e.id,
          body:
            input.body ??
            `Hi ${firstName(e.customer_name)}, this is ${req.org!.sender_name}. Any questions about your estimate?`,
          automated: false,
        });
        await appendEvent(
          req.org!.id,
          e.id,
          result.status === "queued" ? "touch_queued" : "touch_sent",
          result.reason,
          req.user!.name
        );
        res.json({ success: true, ...result });
        return;
      }
      res.json({
        success: true,
        estimate: estimateOut(await findEstimate(req, e.id)),
      });
    })
  );
  router.post(
    "/estimates/:id/public-link",
    role("owner", "sales_manager", "sales_rep"),
    asyncRoute(async (req, res) => {
      const e = await findEstimate(req, req.params.id);
      if (!e) {
        fail(res, 404, "NOT_FOUND", "Estimate not found.");
        return;
      }
      res.json(await mintPublicLink(req.org!.id, e.id));
    })
  );
  router.patch(
    "/estimates/:id/attribution-override",
    role("owner", "sales_manager"),
    asyncRoute(async (req, res) => {
      const input = parse<any>(attributionOverrideSchema, req.body, res);
      if (!input) return;
      const estimate = await findEstimate(req, req.params.id);
      if (!estimate) {
        fail(res, 404, "NOT_FOUND", "Estimate not found.");
        return;
      }
      await overrideAttribution(
        req.org!.id,
        estimate.id,
        req.user!.name,
        input.attributed,
        input.note
      );
      res.json(estimateOut(await findEstimate(req, estimate.id)));
    })
  );
  router.post(
    "/sequences/run",
    role("owner", "sales_manager"),
    asyncRoute(async (_req, res) => {
      res.json(await runSequenceBatch());
    })
  );

  async function simulateReply(
    req: AuthRequest,
    e: Row,
    body: string,
    forcedIntent?: string
  ) {
    const c = classify(body);
    if (forcedIntent) c.intent = forcedIntent as any;
    await stopEnrollments(req.org!.id, e.id);
    const conv = await conversationFor(req.org!.id, e.customer_id, e.id);
    await sql(
      "INSERT INTO kr_messages(id,org_id,conversation_id,direction,body,author,intent,confidence) VALUES(?,?,?,?,?,?,?,?)",
      [
        id("msg"),
        req.org!.id,
        conv.id,
        "inbound",
        body,
        e.customer_name,
        c.intent,
        c.confidence,
      ]
    );
    await recordEngagement(req.org!.id, e.id, "reply");
    await appendEvent(
      req.org!.id,
      e.id,
      "reply_received",
      body,
      e.customer_name
    );
    let needsHuman = ["human", "unknown", "question"].includes(c.intent);
    let response: string;
    const language = c.language as Language;
    const copy = {
      en: {
        general: "Thanks for writing. Our team will help with the next step.",
        price:
          "Our team can review the scope with you. I cannot promise a discount or a different price.",
        revised:
          "Our team will prepare a revised quote from your requested scope.",
        later:
          "Understood. We will follow up at the requested time, or in 30 days if no date was given.",
        human:
          "A team member will contact you. We will not guess at an answer.",
        wrong: "Sorry, we have stopped messages to this number.",
      },
      kn: {
        general:
          "ನಿಮ್ಮ ಸಂದೇಶಕ್ಕೆ ಧನ್ಯವಾದಗಳು. ಮುಂದಿನ ಹಂತಕ್ಕೆ ನಮ್ಮ ತಂಡ ಸಹಾಯ ಮಾಡುತ್ತದೆ.",
        price:
          "ನಮ್ಮ ತಂಡ ಕೆಲಸದ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸುತ್ತದೆ. ರಿಯಾಯಿತಿ ಅಥವಾ ಬೇರೆ ಬೆಲೆಯನ್ನು ಭರವಸೆ ನೀಡಲು ಸಾಧ್ಯವಿಲ್ಲ.",
        revised:
          "ನೀವು ಕೇಳಿದ ಕೆಲಸದ ವಿವರಗಳ ಪ್ರಕಾರ ನಮ್ಮ ತಂಡ ಹೊಸ ಅಂದಾಜನ್ನು ತಯಾರಿಸುತ್ತದೆ.",
        later: "ಸರಿ. ನೀವು ತಿಳಿಸಿದ ಸಮಯದಲ್ಲಿ ಅಥವಾ 30 ದಿನಗಳ ನಂತರ ಸಂಪರ್ಕಿಸುತ್ತೇವೆ.",
        human: "ನಮ್ಮ ತಂಡದ ಸದಸ್ಯರು ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತಾರೆ.",
        wrong: "ಕ್ಷಮಿಸಿ. ಈ ಸಂಖ್ಯೆಗೆ ಸಂದೇಶಗಳನ್ನು ನಿಲ್ಲಿಸಿದ್ದೇವೆ.",
      },
      hi: {
        general: "आपके संदेश के लिए धन्यवाद। हमारी टीम अगले कदम में मदद करेगी।",
        price:
          "हमारी टीम काम के दायरे की समीक्षा करेगी। मैं छूट या बदली हुई कीमत का वादा नहीं कर सकता।",
        revised:
          "आपके बताए काम के अनुसार हमारी टीम संशोधित अनुमान तैयार करेगी।",
        later: "ठीक है। बताए समय पर या 30 दिनों के बाद संपर्क करेंगे।",
        human:
          "हमारी टीम का सदस्य आपसे संपर्क करेगा। हम अनुमान लगाकर उत्तर नहीं देंगे।",
        wrong: "क्षमा करें। इस नंबर पर संदेश बंद कर दिए हैं।",
      },
    }[language];
    response = copy.general;
    if (c.intent === "opt_out") {
      await optOutCustomer(req.org!.id, e.customer_id);
      response = optOutConfirmation(language);
      await appendEvent(
        req.org!.id,
        e.id,
        "opted_out",
        "All automation stopped"
      );
    } else if (c.intent === "wrong_number") {
      await optOutCustomer(req.org!.id, e.customer_id);
      await addTask(req.org!.id, e.id, "Verify contact", body);
      response = copy.wrong;
    } else {
      await sql(
        "UPDATE kr_estimates SET status='replied',last_reply_at=UTC_TIMESTAMP() WHERE org_id=? AND id=? AND status NOT IN('won','lost','expired')",
        [req.org!.id, e.id]
      );
      if (c.intent === "book_visit" || c.intent === "interested") {
        const from = c.entities.date
          ? new Date(c.entities.date + "T00:00:00+05:30").toISOString()
          : new Date().toISOString();
        const slots = await getVisitSlots({
          orgId: req.org!.id,
          estimateId: e.id,
          from,
          preferredWindow: c.entities.preferredWindow,
          limit: 3,
        });
        const requestedSlot = selectRequestedVisitSlot(
          slots,
          c.entities,
          req.org!.timezone || DEFAULT_TIMEZONE
        );
        if (c.intent === "book_visit" && requestedSlot) {
          try {
            await bookVisit(
              req,
              e,
              requestedSlot.startsAt,
              requestedSlot.crewId,
              "ai"
            );
            response =
              language === "kn"
                ? `ಭೇಟಿಯನ್ನು ನಿಗದಿಪಡಿಸಲಾಗಿದೆ: ${new Date(requestedSlot.startsAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`
                : language === "hi"
                  ? `मुलाकात तय है: ${new Date(requestedSlot.startsAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`
                  : `Your visit is booked for ${new Date(requestedSlot.startsAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}.`;
          } catch {
            needsHuman = true;
            await addTask(req.org!.id, e.id, "Arrange requested visit", body);
            response = copy.human;
          }
        } else if (slots.length) {
          let introduction = copy.general;
          if (c.intent === "book_visit") {
            needsHuman = true;
            await addTask(
              req.org!.id,
              e.id,
              "Confirm alternative visit time",
              body
            );
            introduction =
              language === "kn"
                ? "ನೀವು ಕೇಳಿದ ಸಮಯ ಲಭ್ಯವಿಲ್ಲ. ಈ ಪರ್ಯಾಯ ಸಮಯಗಳು ಇನ್ನೂ ಕಾಯ್ದಿರಿಸಿಲ್ಲ:"
                : language === "hi"
                  ? "अनुरोधित समय उपलब्ध नहीं है। ये विकल्प अभी बुक नहीं हुए हैं:"
                  : "The requested time is unavailable. These alternatives are not booked:";
          }
          response =
            introduction +
            " " +
            slots
              .map(s =>
                new Date(s.startsAt).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })
              )
              .join("; ");
        } else {
          needsHuman = true;
          response = copy.human;
          await addTask(req.org!.id, e.id, "Arrange requested visit", body);
        }
      }
      if (c.intent === "price_objection") {
        response = copy.price;
        await addTask(
          req.org!.id,
          e.id,
          "Price discussion",
          body +
            (c.entities.amountInr
              ? ` Requested amount: ₹${c.entities.amountInr}`
              : "")
        );
      }
      if (c.intent === "revised_quote") {
        response = copy.revised;
        await addTask(req.org!.id, e.id, "Send revised quote", body);
      }
      if (c.intent === "timing_later") {
        response = copy.later;
        const at = c.entities.date
          ? new Date(c.entities.date + "T09:00:00+05:30")
          : new Date(Date.now() + 30 * 86400000);
        await enrollEstimate(req.org!.id, e.id, undefined, at);
      }
      if (c.intent === "decision_maker") {
        await addTask(req.org!.id, e.id, "Arrange a joint call or visit", body);
        response = copy.human;
      }
      if (c.intent === "competitor") {
        if (/already|done|elsewhere|ಮಾಡಿ|कर लिया/i.test(body)) {
          await sql(
            "UPDATE kr_estimates SET status='lost',next_step='Lost: competitor',attributed=0 WHERE org_id=? AND id=?",
            [req.org!.id, e.id]
          );
          await stopEnrollments(req.org!.id, e.id, "stopped");
        } else await addTask(req.org!.id, e.id, "Review competing quote", body);
        response = copy.human;
      }
      if (needsHuman) {
        response = copy.human;
        await addTask(
          req.org!.id,
          e.id,
          c.intent === "question"
            ? "Answer customer question"
            : "Call back customer",
          body
        );
        await sql(
          "INSERT INTO kr_notifications(id,org_id,user_id,title,body) VALUES(?,?,?,?,?)",
          [id("note"), req.org!.id, e.owner_id, "Customer needs a person", body]
        );
      }
    }
    await sql(
      "UPDATE kr_conversations SET last_message=?,updated_at=UTC_TIMESTAMP(),unread_count=unread_count+1,status=?,classification=? WHERE org_id=? AND id=?",
      [
        body,
        needsHuman ? "needs_human" : "open",
        JSON.stringify(c),
        req.org!.id,
        conv.id,
      ]
    );
    if (c.intent === "opt_out" || c.intent === "wrong_number") {
      await sql(
        "INSERT INTO kr_messages(id,org_id,conversation_id,direction,body,author,intent,confidence) VALUES(?,?,?,?,?,?,?,?)",
        [
          id("msg"),
          req.org!.id,
          conv.id,
          "outbound",
          response,
          "Kaayaka",
          c.intent,
          c.confidence,
        ]
      );
    } else if (!needsHuman) {
      try {
        const out = await dispatchAutomated({
          orgId: req.org!.id,
          estimateId: e.id,
          body: response,
          kind: "ai_reply",
        });
        await sql(
          "INSERT INTO kr_messages(id,org_id,conversation_id,direction,body,author,intent,confidence) VALUES(?,?,?,?,?,?,?,?)",
          [
            id("msg"),
            req.org!.id,
            conv.id,
            "outbound",
            out.body,
            out.status === "queued" ? "Kaayaka AI · queued" : "Kaayaka AI",
            c.intent,
            c.confidence,
          ]
        );
      } catch {
        await addTask(req.org!.id, e.id, "Review unsent reply", response);
      }
    }
    await addActivity(
      req.org!.id,
      "customer_reply",
      `${c.intent} on ${e.number}`,
      "Kaayaka AI"
    );
    return { classification: c, response };
  }
  router.get(
    "/inbox",
    asyncRoute(async (req, res) => {
      const scope = conversationScope(req);
      const rows = await sql<Row[]>(
        `SELECT c.*,cu.name customer_name FROM kr_conversations c JOIN kr_customers cu ON cu.id=c.customer_id WHERE c.org_id=?${scope} ORDER BY c.updated_at DESC`,
        [req.org!.id, ...repParam(req)]
      );
      res.json({
        data: rows.map(r => ({
          id: r.id,
          customerId: r.customer_id,
          customerName: r.customer_name,
          estimateId: r.estimate_id,
          channel: r.channel,
          status: r.status,
          unreadCount: r.unread_count,
          lastMessage: r.last_message,
          updatedAt: iso(r.updated_at),
          aiPaused: !!r.ai_paused,
          classification: json(r.classification, undefined),
        })),
        page: 1,
        pageSize: rows.length,
        total: rows.length,
      });
    })
  );
  router.post(
    "/inbox/:id/messages",
    asyncRoute(async (req, res) => {
      const input = parse<any>(messageSchema, req.body, res);
      if (!input) return;
      const rows = await sql<Row[]>(
        "SELECT c.*,e.id estimate_id,e.status estimate_status,cu.opted_out FROM kr_conversations c LEFT JOIN kr_estimates e ON e.id=c.estimate_id LEFT JOIN kr_customers cu ON cu.id=c.customer_id WHERE c.org_id=? AND c.id=?",
        [req.org!.id, req.params.id]
      );
      if (!rows[0]) {
        fail(res, 404, "NOT_FOUND", "Conversation not found.");
        return;
      }
      if (rows[0].opted_out && !input.internal) {
        fail(
          res,
          409,
          "OPTED_OUT",
          "This customer has opted out; staff messages are blocked."
        );
        return;
      }
      await sql(
        "INSERT INTO kr_messages (id,org_id,conversation_id,direction,body,author) VALUES (?,?,?,?,?,?)",
        [
          id("msg"),
          req.org!.id,
          req.params.id,
          input.internal ? "internal" : "outbound",
          input.body,
          req.user!.name,
        ]
      );
      await sql(
        "UPDATE kr_conversations SET last_message=?,updated_at=UTC_TIMESTAMP(),ai_paused=1 WHERE id=?",
        [input.body, req.params.id]
      );
      res.status(201).json({ success: true });
    })
  );
  router.patch(
    "/inbox/:id",
    asyncRoute(async (req, res) => {
      const input = parse<any>(inboxPatchSchema, req.body, res);
      if (!input) return;
      const sets: string[] = [],
        params: unknown[] = [];
      if (input.status) {
        sets.push("status=?");
        params.push(input.status);
      }
      if (input.aiPaused !== undefined) {
        sets.push("ai_paused=?");
        params.push(input.aiPaused ? 1 : 0);
      }
      if (input.assignedUserId) {
        /* assignment is represented by the conversation state in this compact schema */
      }
      if (!sets.length) {
        res.json({ success: true });
        return;
      }
      params.push(req.org!.id, req.params.id);
      await sql(
        `UPDATE kr_conversations SET ${sets.join(",")} WHERE org_id=? AND id=?`,
        params
      );
      res.json({ success: true });
    })
  );
  router.post(
    "/inbox/:id/simulate",
    asyncRoute(async (req, res) => {
      const rows = await sql<Row[]>(
        "SELECT c.*,e.* FROM kr_conversations c JOIN kr_estimates e ON e.id=c.estimate_id WHERE c.org_id=? AND c.id=?",
        [req.org!.id, req.params.id]
      );
      if (!rows[0]) {
        fail(res, 404, "NOT_FOUND", "Conversation not found.");
        return;
      }
      const body = String(req.body?.body ?? "Yes, I am interested");
      await simulateReply(req, rows[0], body);
      res.json({ success: true, classification: classify(body) });
    })
  );

  router.get(
    "/visit-slots",
    asyncRoute(async (req, res) => {
      const estimateId = String(req.query.estimateId ?? "");
      if (!estimateId || !(await findEstimate(req, estimateId))) {
        fail(res, 404, "NOT_FOUND", "Estimate not found.");
        return;
      }
      res.json({
        slots: await getVisitSlots({
          orgId: req.org!.id,
          estimateId,
          limit: 3,
        }),
      });
    })
  );
  router.get(
    "/visits",
    asyncRoute(async (req, res) => {
      const rows = await sql<Row[]>(
        `SELECT v.*,c.name customer_name,cr.name crew_name,c.area FROM kr_visits v JOIN kr_customers c ON c.id=v.customer_id JOIN kr_estimates e ON e.id=v.estimate_id AND e.org_id=v.org_id LEFT JOIN kr_crew cr ON cr.id=v.crew_id WHERE v.org_id=?${repWhere(req)} ORDER BY v.starts_at`,
        [req.org!.id]
      );
      res.json(
        rows.map(r => ({
          id: r.id,
          estimateId: r.estimate_id,
          customerId: r.customer_id,
          customerName: r.customer_name,
          title: r.type,
          crewId: r.crew_id,
          crewName: r.crew_name,
          startsAt: iso(r.starts_at),
          endsAt: iso(r.ends_at),
          status: r.status,
          area: r.area,
          type: r.type,
          bookedBy: r.booked_by,
        }))
      );
    })
  );
  router.post(
    "/visits",
    role("owner", "sales_manager", "sales_rep", "dispatcher"),
    asyncRoute(async (req, res) => {
      const input = parse<any>(visitCreateSchema, req.body, res);
      if (!input) return;
      const e = await findEstimate(req, input.estimateId);
      if (!e) {
        fail(res, 404, "NOT_FOUND", "Estimate not found.");
        return;
      }
      try {
        const visitId = await bookVisit(req, e, input.startsAt, input.crewId);
        res.status(201).json({ id: visitId });
      } catch (error: any) {
        fail(
          res,
          error.code === "VISIT_SLOT_TAKEN" ? 409 : 400,
          error.code ?? "BOOKING_FAILED",
          error.message
        );
      }
    })
  );
  router.patch(
    "/visits/:id",
    role("owner", "sales_manager", "sales_rep", "dispatcher"),
    asyncRoute(async (req, res) => {
      const input = parse<any>(visitPatchSchema, req.body, res);
      if (!input) return;
      const old = (
        await sql<Row[]>("SELECT * FROM kr_visits WHERE id=? AND org_id=?", [
          req.params.id,
          req.org!.id,
        ])
      )[0];
      if (!old) {
        fail(res, 404, "NOT_FOUND", "Visit not found.");
        return;
      }
      if (input.startsAt || input.crewId) {
        await persistVisit({
          orgId: req.org!.id,
          estimateId: old.estimate_id,
          startsAt: input.startsAt ?? new Date(old.starts_at).toISOString(),
          crewId: input.crewId ?? old.crew_id,
          moveVisitId: old.id,
        });
      }
      if (input.status) {
        await sql("UPDATE kr_visits SET status=? WHERE org_id=? AND id=?", [
          input.status,
          req.org!.id,
          old.id,
        ]);
        await appendEvent(
          req.org!.id,
          old.estimate_id,
          "visit_" + input.status,
          "Visit " + input.status,
          req.user!.name
        );
      }
      res.json({ success: true });
    })
  );

  router.get(
    "/customers",
    asyncRoute(async (req, res) => {
      const scope =
        req.membership?.role === "sales_rep"
          ? " AND EXISTS (SELECT 1 FROM kr_estimates e WHERE e.org_id=c.org_id AND e.customer_id=c.id AND e.owner_id=?)"
          : req.membership?.role === "dispatcher"
            ? " AND EXISTS (SELECT 1 FROM kr_visits v WHERE v.org_id=c.org_id AND v.customer_id=c.id)"
            : "";
      const rows = await sql<Row[]>(
        `SELECT c.* FROM kr_customers c WHERE c.org_id=?${scope} ORDER BY c.created_at DESC`,
        [req.org!.id, ...repParam(req)]
      );
      res.json({
        data: rows.map(customerOut),
        page: 1,
        pageSize: rows.length,
        total: rows.length,
      });
    })
  );
  router.post(
    "/customers",
    role("owner", "sales_manager", "sales_rep"),
    asyncRoute(async (req, res) => {
      const input = parse<any>(customerSchema, req.body, res);
      if (!input) return;
      const customerId = id("cust");
      await sql(
        "INSERT INTO kr_customers (id,org_id,name,phone,email,area,language,source) VALUES (?,?,?,?,?,?,?,'manual')",
        [
          customerId,
          req.org!.id,
          input.name,
          input.phone,
          input.email ?? null,
          input.area ?? null,
          input.language ?? "en",
        ]
      );
      res
        .status(201)
        .json(
          customerOut(
            (
              await sql<Row[]>("SELECT * FROM kr_customers WHERE id=?", [
                customerId,
              ])
            )[0]
          )
        );
    })
  );
  router.patch(
    "/customers/:id",
    role("owner", "sales_manager"),
    asyncRoute(async (req, res) => {
      const input = parse<any>(customerPatchSchema, req.body, res);
      if (!input) return;
      const customer = (
        await sql<Row[]>(
          "SELECT * FROM kr_customers WHERE org_id=? AND id=? LIMIT 1",
          [req.org!.id, req.params.id]
        )
      )[0];
      if (!customer) {
        fail(res, 404, "NOT_FOUND", "Customer not found.");
        return;
      }
      if (input.optedOut) await optOutCustomer(req.org!.id, req.params.id);
      else
        await sql(
          "UPDATE kr_customers SET opted_out=0 WHERE org_id=? AND id=?",
          [req.org!.id, req.params.id]
        );
      res.json(
        customerOut(
          (
            await sql<Row[]>(
              "SELECT * FROM kr_customers WHERE org_id=? AND id=?",
              [req.org!.id, req.params.id]
            )
          )[0]
        )
      );
    })
  );

  router.get(
    "/sequences",
    asyncRoute(async (req, res) => {
      const rows = await sql<Row[]>(
        "SELECT * FROM kr_sequences WHERE org_id=?",
        [req.org!.id]
      );
      res.json(
        rows.map(r => ({
          id: r.id,
          name: r.name,
          purpose: r.purpose,
          active: !!r.active,
          enrolled: r.enrolled,
          replyRate: r.reply_rate,
          recovered: r.recovered,
          steps: json(r.steps, []),
        }))
      );
    })
  );
  router.post(
    "/sequences",
    role("owner", "sales_manager"),
    asyncRoute(async (req, res) => {
      const input = parse<any>(sequenceCreateSchema, req.body, res);
      if (!input) return;
      const sequenceId = id("seq");
      await sql(
        "INSERT INTO kr_sequences (id,org_id,name,purpose,steps) VALUES (?,?,?,?,?)",
        [sequenceId, req.org!.id, input.name, input.purpose, "[]"]
      );
      res.status(201).json({
        id: sequenceId,
        name: input.name,
        purpose: input.purpose,
        active: false,
        enrolled: 0,
        replyRate: 0,
        recovered: 0,
        steps: [],
      });
    })
  );
  router.patch(
    "/sequences/:id",
    role("owner", "sales_manager"),
    asyncRoute(async (req, res) => {
      const input = parse<any>(sequencePatchSchema, req.body, res);
      if (!input) return;
      const sets: string[] = [],
        params: unknown[] = [];
      if (input.name !== undefined) {
        sets.push("name=?");
        params.push(input.name);
      }
      if (input.active !== undefined) {
        sets.push("active=?");
        params.push(input.active ? 1 : 0);
      }
      if (input.steps) {
        sets.push("steps=?");
        params.push(JSON.stringify(input.steps));
      }
      if (!sets.length) {
        res.json({ success: true });
        return;
      }
      params.push(req.org!.id, req.params.id);
      await sql(
        `UPDATE kr_sequences SET ${sets.join(",")} WHERE org_id=? AND id=?`,
        params
      );
      res.json({ success: true });
    })
  );

  router.get(
    "/calls",
    asyncRoute(async (req, res) => {
      const rows = await sql<Row[]>(
        `SELECT ca.* FROM kr_calls ca LEFT JOIN kr_estimates e ON e.id=ca.estimate_id AND e.org_id=ca.org_id WHERE ca.org_id=?${repWhere(req, "e")} ORDER BY ca.created_at DESC`,
        [req.org!.id]
      );
      res.json(
        rows.map(r => ({
          id: r.id,
          customerName: r.customer_name,
          customerId: r.customer_id,
          estimateId: r.estimate_id,
          kind: r.kind,
          direction: r.direction,
          outcome: r.outcome,
          duration: r.duration,
          createdAt: iso(r.created_at),
          summary: r.summary,
          turns: json(r.turns, []),
        }))
      );
    })
  );
  router.post(
    "/calls/simulate",
    asyncRoute(async (req, res) => {
      const input = parse<any>(callSimulateSchema, req.body, res);
      if (!input) return;
      let e: Row | undefined;
      if (input.estimateId) e = await findEstimate(req, input.estimateId);
      const scenario = input.scenario ?? "interested";
      const turns =
        input.kind === "voice"
          ? [
              {
                speaker: "ai",
                text: "Hello, this is a quick follow-up about your estimate.",
              },
              {
                speaker: "customer",
                text:
                  scenario === "book_visit"
                    ? "Come Saturday morning."
                    : scenario === "price_objection"
                      ? "It is a little costly."
                      : "Yes, I am interested.",
              },
            ]
          : [];
      const callId = id("call");
      await sql(
        "INSERT INTO kr_calls (id,org_id,customer_name,estimate_id,kind,direction,outcome,duration,summary,turns) VALUES (?,?,?,?,?,?,?,?,?,?)",
        [
          callId,
          req.org!.id,
          e?.customer_name ?? "Unknown caller",
          e?.id ?? null,
          input.kind,
          "inbound",
          scenario === "book_visit"
            ? "visit_booked"
            : input.kind === "missed"
              ? "callback_requested"
              : "interested",
          input.kind === "voice" ? 84 : 0,
          input.kind === "missed"
            ? "Missed call text-back queued"
            : "Simulated AI call completed",
          JSON.stringify(turns),
        ]
      );
      let textBack: Row | undefined;
      if (e && input.kind === "missed") {
        try {
          textBack = await dispatchAutomated({
            orgId: req.org!.id,
            estimateId: e.id,
            channel: "sms",
            kind: "missed_call",
            body: "Sorry we missed your call. How can we help?",
          });
        } catch (error: any) {
          textBack = {
            status: "blocked",
            reason: error.message,
            code: error.code,
          };
        }
      }
      if (e && input.kind === "voice")
        await simulateReply(
          req,
          e,
          scenario === "price_objection"
            ? "too costly"
            : scenario === "book_visit"
              ? "come Saturday"
              : "yes interested"
        );
      res.status(201).json({ id: callId, textBack });
    })
  );
  router.get(
    "/campaigns",
    asyncRoute(async (req, res) => {
      const rows = await sql<Row[]>(
        "SELECT * FROM kr_campaigns WHERE org_id=? ORDER BY created_at DESC",
        [req.org!.id]
      );
      res.json(
        rows.map(r => ({
          id: r.id,
          name: r.name,
          audience: r.audience,
          status: r.status,
          sent: r.sent,
          replies: r.replies,
          visits: r.visits,
          recovered: r.recovered,
        }))
      );
    })
  );
  router.post(
    "/campaigns",
    role("owner", "sales_manager"),
    asyncRoute(async (req, res) => {
      const input = parse<any>(campaignCreateSchema, req.body, res);
      if (!input) return;
      res
        .status(201)
        .json(await launchCampaign(req.org!.id, req.user!.id, input));
    })
  );

  router.get(
    "/imports",
    asyncRoute(async (req, res) => {
      const rows = await sql<Row[]>(
        "SELECT * FROM kr_imports WHERE org_id=? ORDER BY created_at DESC",
        [req.org!.id]
      );
      res.json(
        rows.map(r => ({
          id: r.id,
          filename: r.filename,
          status: r.status,
          total: r.total,
          created: r.created,
          skipped: r.skipped,
          errors: r.errors,
          createdAt: iso(r.created_at),
        }))
      );
    })
  );
  router.post(
    "/imports",
    role("owner", "sales_manager"),
    rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 }),
    asyncRoute(async (req, res) => {
      const input = parse<any>(importSchema, req.body, res);
      if (!input) return;
      const result = await importCsv({
        ...input,
        orgId: req.org!.id,
        userId: req.user!.id,
      });
      res.status(201).json(result);
    })
  );
  router.post(
    "/connectors/:key",
    role("owner", "sales_manager"),
    asyncRoute(async (req, res) => {
      const input = parse<any>(connectorSchema, req.body, res);
      if (!input) return;

      const connectorKeys = ["google_sheets", "zoho_crm", "tally", "jobber"];
      const key = req.params.key;
      if (!connectorKeys.includes(key)) {
        fail(
          res,
          400,
          "INVALID_CONNECTOR_KEY",
          "That connector is not supported."
        );
        return;
      }
      const fixtures: Record<
        string,
        { title: string; jobType: string; amount: number }[]
      > = {
        hvac: [
          {
            title: "Split AC installation",
            jobType: "installation",
            amount: 48500,
          },
          { title: "Annual AC service", jobType: "service", amount: 7500 },
        ],
        solar: [
          {
            title: "3 kW rooftop solar",
            jobType: "installation",
            amount: 225000,
          },
          {
            title: "Solar panel health check",
            jobType: "survey",
            amount: 3500,
          },
        ],
        interiors: [
          {
            title: "Modular kitchen consultation",
            jobType: "measurement",
            amount: 285000,
          },
          { title: "Wardrobe design", jobType: "carpentry", amount: 145000 },
        ],
        plumbing_electrical: [
          { title: "Bathroom fitting", jobType: "plumbing", amount: 28000 },
          {
            title: "Electrical safety check",
            jobType: "service",
            amount: 5500,
          },
        ],
      };
      const profile = {
        rows: (fixtures[req.org!.type] || fixtures.hvac).map((row, index) => ({
          ...row,
          name: `Simulated ${key} contact ${index + 1}`,
          title: `Simulated ${row.title} — ${key}`,
          site: `Simulated site ${index + 1}`,
        })),
      };
      const current = (
        await sql<Row[]>(
          "SELECT status,last_sync_at FROM kr_connectors WHERE org_id=? AND connector_key=? LIMIT 1",
          [req.org!.id, key]
        )
      )[0];

      if (input.action === "sync") {
        if (current?.status !== "connected_simulated") {
          fail(
            res,
            409,
            "CONNECTOR_NOT_CONNECTED",
            "Connect this simulated connector before syncing."
          );
          return;
        }

        const seed = 9800 + connectorKeys.indexOf(key) * 2;
        const simulatedRows = profile.rows.map((row, index) => {
          const suffix = String((seed + index) % 10000).padStart(4, "0");
          return {
            ...row,
            phone: `+91900001${suffix}`,
            email: `simulated.${key}.${suffix}@kaayaka.demo`,
          };
        });
        const csvCell = (value: string | number) =>
          `"${String(value).replaceAll('"', '""')}"`;
        const csv = [
          "name,phone,title,amount,email,job_type,site",
          ...simulatedRows.map(row =>
            [
              row.name,
              row.phone,
              row.title,
              row.amount,
              row.email,
              row.jobType,
              row.site,
            ]
              .map(csvCell)
              .join(",")
          ),
        ].join("\n");
        const result = await importCsv({
          orgId: req.org!.id,
          userId: req.user!.id,
          filename: `simulated-${key}-sync.csv`,
          csv,
          duplicateMode: "skip",
        });
        const syncedAt = now();
        await sql(
          "UPDATE kr_connectors SET status='connected_simulated',last_sync_at=? WHERE org_id=? AND connector_key=? AND status='connected_simulated'",
          [syncedAt, req.org!.id, key]
        );
        res.json({
          key,
          status: "connected_simulated",
          lastSyncAt: syncedAt.toISOString(),
          importId: result.importId,
          filename: result.filename,
          total: result.total,
          created: result.created,
          updated: result.updated,
          skipped: result.skipped,
          errorCount: result.errorCount,
          counts: result.counts,
        });
        return;
      }

      const status =
        input.action === "connect" ? "connected_simulated" : "disconnected";
      await sql(
        "INSERT INTO kr_connectors (id,org_id,connector_key,status,last_sync_at) VALUES (?,?,?,?,NULL) ON DUPLICATE KEY UPDATE status=VALUES(status)",
        [id("conn"), req.org!.id, key, status]
      );
      res.json({
        key,
        status,
        lastSyncAt: iso(current?.last_sync_at),
      });
    })
  );
  router.patch(
    "/settings/account",
    asyncRoute(async (req, res) => {
      if (req.body?.revokeOtherSessions === true) {
        await sql("DELETE FROM kr_sessions WHERE user_id=? AND token_hash<>?", [
          req.user!.id,
          hash(req.token ?? ""),
        ]);
      }
      res.json({ success: true });
    })
  );
  router.patch(
    "/settings/:section",
    role("owner", "sales_manager"),
    asyncRoute(async (req, res) => {
      if (
        !req.body ||
        typeof req.body !== "object" ||
        Array.isArray(req.body)
      ) {
        fail(res, 400, "VALIDATION_ERROR", "Settings must be an object.");
        return;
      }
      await sql(
        "INSERT INTO kr_settings (id,org_id,section,value) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE value=VALUES(value)",
        [
          id("setting"),
          req.org!.id,
          req.params.section,
          JSON.stringify(req.body),
        ]
      );
      res.json({ section: req.params.section, value: req.body });
    })
  );
  router.post(
    "/team/invite",
    role("owner", "sales_manager"),
    asyncRoute(async (req, res) => {
      const input = parse<any>(inviteSchema, req.body, res);
      if (!input) return;
      if (req.membership?.role !== "owner" && input.role === "owner") {
        fail(res, 403, "FORBIDDEN", "Only an owner can invite another owner.");
        return;
      }
      const normalizedEmail = input.email.toLowerCase();
      const existing = await sql<Row[]>(
        "SELECT id FROM kr_users WHERE email=?",
        [normalizedEmail]
      );
      if (existing[0]) {
        await sql(
          "INSERT IGNORE INTO kr_memberships (id,org_id,user_id,role) VALUES (?,?,?,?)",
          [id("mem"), req.org!.id, existing[0].id, input.role]
        );
        res.status(201).json({ success: true, email: normalizedEmail });
        return;
      }
      const raw = randomBytes(32).toString("hex");
      await sql(
        "INSERT INTO kr_invitations (id,org_id,email,name,role,token_hash,expires_at) VALUES (?,?,?,?,?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 7 DAY))",
        [
          id("invite"),
          req.org!.id,
          normalizedEmail,
          input.name,
          input.role,
          hash(raw),
        ]
      );
      const link = `/invite/${raw}`;
      res.status(201).json({
        success: true,
        email: normalizedEmail,
        link,
        demoLink: process.env.DEMO_MODE !== "false" ? link : undefined,
      });
    })
  );
  router.post(
    "/settings/reset-demo",
    role("owner"),
    asyncRoute(async (req, res) => {
      const input = z
        .object({ confirmation: z.literal("RESET") })
        .safeParse(req.body);
      if (!input.success) {
        fail(
          res,
          400,
          "CONFIRMATION_REQUIRED",
          "Type RESET to confirm restoring this fictional workspace."
        );
        return;
      }
      await resetDemoOrg(req.org!.id);
      await addActivity(
        req.org!.id,
        "demo_reset",
        "Fictional workspace restored; other organizations unchanged",
        req.user!.name
      );
      res.json({ success: true });
    })
  );
  router.post(
    "/notifications/read",
    asyncRoute(async (req, res) => {
      await sql(
        "UPDATE kr_notifications SET read_at=UTC_TIMESTAMP() WHERE org_id=? AND (user_id IS NULL OR user_id=?)",
        [req.org!.id, req.user!.id]
      );
      res.json({ success: true });
    })
  );
  router.get(
    [
      "/admin",
      "/admin/organizations",
      "/admin/organizations/:id",
      "/admin/users",
      "/admin/system",
    ],
    asyncRoute(async (req, res) => {
      if (!req.user!.is_platform_admin) {
        fail(res, 403, "FORBIDDEN", "Platform admin access is required.");
        return;
      }
      const organizationSelect = `
        SELECT o.id,o.name,o.slug,o.type,o.timezone,o.sender_name,o.is_demo,
          o.created_at,o.updated_at,
          (SELECT COUNT(*) FROM kr_memberships m WHERE m.org_id=o.id) user_count,
          (SELECT COUNT(*) FROM kr_estimates e WHERE e.org_id=o.id) estimate_count
        FROM kr_organizations o`;
      const organizationOut = (row: Row) => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        type: row.type,
        timezone: row.timezone,
        senderName: row.sender_name ?? undefined,
        isDemo: !!row.is_demo,
        createdAt: iso(row.created_at),
        updatedAt: iso(row.updated_at),
        userCount: Number(row.user_count || 0),
        estimateCount: Number(row.estimate_count || 0),
      });
      const organizationRows = async (where = "", params: unknown[] = []) =>
        (
          await sql<Row[]>(
            `${organizationSelect}${where} ORDER BY o.created_at DESC LIMIT 100`,
            params
          )
        ).map(organizationOut);
      const adminPath = req.path.replace(/\/+$/, "") || "/admin";

      if (adminPath === "/admin/organizations/:id" || req.params.id) {
        const organizationId = String(req.params.id || "");
        const organizations = await organizationRows(" WHERE o.id=?", [
          organizationId,
        ]);
        if (!organizations[0]) {
          fail(res, 404, "NOT_FOUND", "Organisation not found.");
          return;
        }
        const members = await sql<Row[]>(
          `SELECT m.id membership_id,m.user_id,m.role,m.status,m.created_at joined_at,
             u.name,u.email,u.is_platform_admin,u.last_login_at
           FROM kr_memberships m JOIN kr_users u ON u.id=m.user_id
           WHERE m.org_id=? ORDER BY m.created_at LIMIT 100`,
          [organizationId]
        );
        res.json({
          view: "organization",
          organization: organizations[0],
          members: members.map(member => ({
            id: member.membership_id,
            userId: member.user_id,
            name: member.name,
            email: member.email,
            role: member.role,
            status: member.status,
            joinedAt: iso(member.joined_at),
            isPlatformAdmin: !!member.is_platform_admin,
            lastLoginAt: iso(member.last_login_at),
          })),
        });
        return;
      }

      if (adminPath === "/admin/organizations") {
        res.json({
          view: "organizations",
          organizations: await organizationRows(),
        });
        return;
      }

      if (adminPath === "/admin/users") {
        const users = await sql<Row[]>(
          `SELECT u.id,u.name,u.email,u.is_platform_admin,u.last_login_at,u.created_at,
             (SELECT COUNT(*) FROM kr_memberships m WHERE m.user_id=u.id) organization_count
           FROM kr_users u ORDER BY u.created_at DESC LIMIT 100`
        );
        res.json({
          view: "users",
          users: users.map(user => ({
            id: user.id,
            name: user.name,
            email: user.email,
            isPlatformAdmin: !!user.is_platform_admin,
            lastLoginAt: iso(user.last_login_at),
            createdAt: iso(user.created_at),
            organizationCount: Number(user.organization_count || 0),
          })),
        });
        return;
      }

      if (adminPath === "/admin/system") {
        const checkedAt = now().toISOString();
        const started = Date.now();
        let databaseStatus = "healthy";
        try {
          await sql("SELECT 1");
        } catch {
          databaseStatus = "unavailable";
        }
        const jobRuns = await sql<Row[]>(
          `SELECT r.id,r.org_id,r.job,r.started_at,r.finished_at,r.sent,r.delayed,r.stopped,r.items,
             r.error,o.name organization_name
           FROM kr_job_runs r LEFT JOIN kr_organizations o ON o.id=r.org_id
           ORDER BY r.started_at DESC LIMIT 100`
        );
        const outbox = await sql<Row[]>(
          `SELECT b.id,b.org_id,b.estimate_id,b.channel,b.status,b.created_at,b.send_at,o.name organization_name
           FROM kr_outbox b LEFT JOIN kr_organizations o ON o.id=b.org_id
           ORDER BY b.created_at DESC LIMIT 100`
        );
        const lastJob = jobRuns[0];
        const lastRunAge = lastJob?.started_at
          ? Date.now() - new Date(lastJob.started_at).getTime()
          : Number.POSITIVE_INFINITY;
        res.json({
          view: "system",
          health: {
            database: {
              status: databaseStatus,
              checkedAt,
              latencyMs: Date.now() - started,
            },
            scheduler: {
              status:
                lastJob && lastRunAge <= 15 * 60 * 1000 ? "healthy" : "waiting",
              lastRunAt: iso(lastJob?.started_at),
            },
          },
          jobRuns: jobRuns.map(run => ({
            id: run.id,
            organizationName: run.organization_name ?? undefined,
            job: run.job || "Scheduled recovery work",
            status: run.error
              ? "failed"
              : run.finished_at
                ? "completed"
                : "running",
            startedAt: iso(run.started_at),
            finishedAt: iso(run.finished_at),
            items: Number(run.items || 0),
            sent: Number(run.sent || 0),
            delayed: Number(run.delayed || 0),
            stopped: Number(run.stopped || 0),
            hasError: Boolean(run.error),
          })),
          outbox: outbox.map(record => ({
            id: record.id,
            organizationName: record.organization_name ?? undefined,
            estimateId: record.estimate_id ?? undefined,
            channel: record.channel,
            status: record.status,
            createdAt: iso(record.created_at),
            sendAt: iso(record.send_at),
          })),
        });
        return;
      }

      const organizations = await organizationRows();
      const counts = (
        await sql<Row[]>(
          `SELECT
             (SELECT COUNT(*) FROM kr_organizations) organization_count,
             (SELECT COUNT(*) FROM kr_users) user_count,
             (SELECT COUNT(*) FROM kr_organizations WHERE is_demo=1) demo_organization_count`
        )
      )[0];
      res.json({
        view: "overview",
        summary: {
          organizationCount: Number(counts?.organization_count || 0),
          userCount: Number(counts?.user_count || 0),
          demoOrganizationCount: Number(counts?.demo_organization_count || 0),
        },
        organizations,
      });
    })
  );

  async function publicEstimate(req: Request) {
    const token = req.params.token;
    if (
      !z
        .string()
        .min(20)
        .max(128)
        .regex(/^[a-f0-9]+$/)
        .safeParse(token).success
    )
      return undefined;
    return (
      await sql<Row[]>(
        "SELECT e.*,o.name org_name,o.type org_type,o.sender_name,o.timezone,c.name customer_name,c.phone,c.email,c.area,c.language,c.opted_out FROM kr_estimates e JOIN kr_organizations o ON o.id=e.org_id JOIN kr_customers c ON c.id=e.customer_id AND c.org_id=e.org_id WHERE (e.public_token_hash=? OR EXISTS(SELECT 1 FROM kr_public_links p WHERE p.estimate_id=e.id AND p.org_id=e.org_id AND p.token_hash=? AND p.expires_at>UTC_TIMESTAMP())) AND COALESCE(e.valid_until,DATE_ADD(e.created_at,INTERVAL 30 DAY))>DATE_SUB(UTC_TIMESTAMP(),INTERVAL 30 DAY) LIMIT 1",
        [hash(token), hash(token)]
      )
    )[0];
  }
  publicRouter.get(
    "/estimates/:token",
    asyncRoute(async (req, res) => {
      const e = await publicEstimate(req);
      if (!e) {
        fail(res, 404, "NOT_FOUND", "Estimate link not found or expired.");
        return;
      }
      await recordEngagement(e.org_id, e.id, "viewed");
      if (!json(e.events, []).some((v: Row) => v.type === "viewed"))
        await appendEvent(
          e.org_id,
          e.id,
          "viewed",
          "Customer viewed the estimate",
          "Customer"
        );
      res.json({
        estimate: { ...estimateOut(e), validUntil: iso(e.valid_until) },
        org: {
          id: e.org_id,
          name: e.org_name,
          type: e.org_type,
          senderName: e.sender_name,
        },
        customer: {
          name: e.customer_name,
          email: e.email,
          area: e.area,
          language: e.language,
        },
        slots: await getVisitSlots({
          orgId: e.org_id,
          estimateId: e.id,
          limit: 3,
        }),
      });
    })
  );
  publicRouter.post(
    "/estimates/:token/accept",
    asyncRoute(async (req, res) => {
      const input = parse<any>(publicAcceptSchema, req.body, res);
      if (!input) return;
      const e = await publicEstimate(req);
      if (!e) {
        fail(res, 404, "NOT_FOUND", "Estimate link not found.");
        return;
      }
      if (e.opted_out) {
        fail(
          res,
          409,
          "OPTED_OUT",
          "This customer has opted out of automated communication."
        );
        return;
      }
      if (["lost", "expired"].includes(e.status)) {
        fail(res, 409, "ESTIMATE_CLOSED", "This estimate is already closed.");
        return;
      }
      if (e.status === "won") {
        const decision = await markEstimateWon(e.org_id, e.id, input.name);
        res.json({ success: true, status: "won", attribution: decision });
        return;
      }
      await recordEngagement(e.org_id, e.id, "reply");
      const decision = await markEstimateWon(e.org_id, e.id, input.name);
      if ((decision as Row).alreadyWon) {
        res.json({ success: true, status: "won", attribution: decision });
        return;
      }
      await appendEvent(
        e.org_id,
        e.id,
        "accepted",
        `${input.name} accepted the estimate scope. No payment collected.`,
        input.name
      );
      const c = await conversationFor(e.org_id, e.customer_id, e.id);
      await sql(
        "INSERT INTO kr_messages(id,org_id,conversation_id,direction,body,author) VALUES(?,?,?,?,?,?)",
        [
          id("msg"),
          e.org_id,
          c.id,
          "inbound",
          `${input.name} accepted the estimate scope. No payment collected.`,
          input.name,
        ]
      );
      res.json({ success: true, status: "won", attribution: decision });
    })
  );
  publicRouter.post(
    "/estimates/:token/changes",
    asyncRoute(async (req, res) => {
      const input = parse<any>(publicBodySchema, req.body, res);
      if (!input) return;
      const e = await publicEstimate(req);
      if (!e) {
        fail(res, 404, "NOT_FOUND", "Estimate link not found.");
        return;
      }
      if (e.opted_out || ["won", "lost", "expired"].includes(e.status)) {
        fail(
          res,
          409,
          e.opted_out ? "OPTED_OUT" : "ESTIMATE_CLOSED",
          "This estimate is closed or the customer has opted out."
        );
        return;
      }
      const fake = Object.assign(req as AuthRequest, {
        org: { id: e.org_id, type: e.org_type },
        user: { name: e.customer_name },
        membership: { role: "owner" },
      });
      res.json({
        success: true,
        ...(await simulateReply(fake, e, input.body, "revised_quote")),
      });
    })
  );
  publicRouter.post(
    "/estimates/:token/question",
    asyncRoute(async (req, res) => {
      const input = parse<any>(publicBodySchema, req.body, res);
      if (!input) return;
      const e = await publicEstimate(req);
      if (!e) {
        fail(res, 404, "NOT_FOUND", "Estimate link not found.");
        return;
      }
      if (e.opted_out || ["won", "lost", "expired"].includes(e.status)) {
        fail(
          res,
          409,
          e.opted_out ? "OPTED_OUT" : "ESTIMATE_CLOSED",
          "This estimate is closed or the customer has opted out."
        );
        return;
      }
      const fake = Object.assign(req as AuthRequest, {
        org: { id: e.org_id, type: e.org_type },
        user: { name: e.customer_name },
        membership: { role: "owner" },
      });
      res.json({
        success: true,
        ...(await simulateReply(fake, e, input.body)),
      });
    })
  );
  publicRouter.post(
    "/estimates/:token/book",
    asyncRoute(async (req, res) => {
      const input = parse<any>(publicBookSchema, req.body, res);
      if (!input) return;
      const e = await publicEstimate(req);
      if (!e) {
        fail(res, 404, "NOT_FOUND", "Estimate link not found.");
        return;
      }
      if (e.opted_out || ["won", "lost", "expired"].includes(e.status)) {
        fail(
          res,
          409,
          "BOOKING_BLOCKED",
          "This estimate is closed or the customer has opted out."
        );
        return;
      }
      const fake = Object.assign(req as AuthRequest, {
        org: { id: e.org_id, type: e.org_type },
        user: { name: e.customer_name },
        membership: { role: "owner" },
      });
      try {
        const visitId = await bookVisit(
          fake,
          e,
          input.startsAt,
          input.crewId,
          "customer"
        );
        res.status(201).json({ success: true, visitId });
      } catch (error: any) {
        fail(res, 409, error.code ?? "BOOKING_FAILED", error.message);
      }
    })
  );
  publicRouter.get(
    "/unsubscribe/:token",
    asyncRoute(async (req, res) => {
      const e = await publicEstimate(req);
      if (!e) {
        fail(res, 404, "NOT_FOUND", "Unsubscribe link not found.");
        return;
      }
      res.json({
        success: true,
        optedOut: !!e.opted_out,
        message: "Confirm to stop further automated messages.",
      });
    })
  );
  publicRouter.post(
    "/unsubscribe/:token",
    asyncRoute(async (req, res) => {
      const e = await publicEstimate(req);
      if (!e) {
        fail(res, 404, "NOT_FOUND", "Unsubscribe link not found.");
        return;
      }
      await optOutCustomer(e.org_id, e.customer_id);
      res.json({ success: true });
    })
  );

  return router;
}

export { getAuth };
