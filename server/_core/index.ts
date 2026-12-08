import "dotenv/config";
import { readRuntimeConfig } from "../config";
import express from "express";
import compression from "compression";
import helmet from "helmet";
import pino from "pino";
import cron from "node-cron";
import { randomUUID } from "node:crypto";
import { createServer } from "http";
import { createApiRouter } from "../api";
import { migrate } from "../migrate";
import { seedIfNeeded } from "../seed";
import { runSequenceBatch, finishRunningBatch } from "../recoveryService";
import { getPool } from "../db";
import { publicPlatformScript } from "./publicConfig";
import { serveStatic, setupVite } from "./vite";

const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });
const requestId = (req: express.Request): string =>
  /^[A-Za-z0-9_-]{1,80}$/.test(String(req.headers["x-request-id"] ?? ""))
    ? String(req.headers["x-request-id"])
    : randomUUID();

export function buildApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use((req, res, next) => {
    const id = requestId(req);
    res.setHeader("X-Request-ID", id);
    res.locals.requestId = id;
    const started = Date.now();
    const requestPath = req.path.replace(
      /\/(public\/(?:estimates|unsubscribe)|reset-password|q|invite)\/[^/]+/g,
      "/$1/[redacted]"
    );
    res.on("finish", () =>
      logger.info(
        {
          requestId: id,
          method: req.method,
          path: requestPath,
          status: res.statusCode,
          durationMs: Date.now() - started,
        },
        "request completed"
      )
    );
    next();
  });
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          baseUri: ["'self'"],
          objectSrc: ["'none'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "blob:"],
          fontSrc: ["'self'", "data:"],
          connectSrc: ["'self'", "ws:", "wss:"],
          formAction: ["'self'"],
          frameAncestors: [
            "https://*.manus.computer",
            "https://*.manus.space",
            "https://*.manus.im",
            "https://*.manus.com",
          ],
        },
      },
      frameguard: false,
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(compression());
  app.get("/api/health", (_req, res) =>
    res.json({ status: "ok", app: "Kaayaka Revive" })
  );
  app.get("/api/platform/config.js", (_req, res) =>
    res
      .set("Cache-Control", "no-store")
      .type("application/javascript")
      .send(publicPlatformScript())
  );
  app.use("/api/v1", createApiRouter());
  app.use(
    (
      error: unknown,
      req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (res.headersSent) return;
      const candidate = error as {
        status?: number;
        statusCode?: number;
        code?: string;
        message?: string;
      };
      const status = Number.isInteger(candidate.statusCode)
        ? candidate.statusCode!
        : Number.isInteger(candidate.status)
          ? candidate.status!
          : 500;
      const safeStatus = status >= 400 && status < 600 ? status : 500;
      const code =
        typeof candidate.code === "string" &&
        /^[A-Z0-9_]+$/.test(candidate.code)
          ? candidate.code
          : "INTERNAL_ERROR";
      const message =
        safeStatus >= 500
          ? "The server could not complete this request."
          : candidate.message || "The request could not be completed.";
      const id = String(
        res.locals.requestId ?? req.headers["x-request-id"] ?? randomUUID()
      );
      logger.error(
        {
          requestId: id,
          err: error,
          method: req.method,
          path: req.path.replace(
            /\/(public\/(?:estimates|unsubscribe)|reset-password|q|invite)\/[^/]+/g,
            "/$1/[redacted]"
          ),
          status: safeStatus,
        },
        "request failed"
      );
      res
        .status(safeStatus)
        .json({ error: { code, message, fields: {}, requestId: id } });
    }
  );
  return app;
}

async function startServer() {
  const config = readRuntimeConfig();
  const app = buildApp();
  if (process.env.DATABASE_URL) {
    await migrate();
    await seedIfNeeded();
  }
  const server = createServer(app);
  const schedule = cron.schedule("* * * * *", () => {
    void runSequenceBatch()
      .then(result => logger.debug({ result }, "sequence runner completed"))
      .catch(error => logger.error({ error }, "sequence runner failed"));
  });
  if (config.NODE_ENV === "development") await setupVite(app, server);
  else serveStatic(app);
  const port = config.PORT;
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid PORT");
  server.on("error", error => logger.error({ error }, "Server failed"));
  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    schedule.stop();
    logger.info({ signal }, "Graceful shutdown started");
    void finishRunningBatch()
      .catch(error =>
        logger.error({ error }, "Current sequence batch failed during shutdown")
      )
      .finally(async () => {
        await new Promise<void>(resolve => server.close(() => resolve()));
        await (await getPool())?.end();
        process.exit(0);
      });
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
  server.listen(port, "0.0.0.0", () =>
    logger.info({ port }, "Kaayaka server listening")
  );
}

if (import.meta.url === `file://${process.argv[1]}`)
  startServer().catch(error => {
    logger.error({ error }, "Startup failed");
    process.exit(1);
  });
