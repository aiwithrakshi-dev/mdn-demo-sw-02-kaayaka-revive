import express, { type Express } from "express";
import fs from "fs";
import { type Server } from "http";
import { nanoid } from "nanoid";
import path from "path";
import { createServer as createViteServer } from "vite";
import viteConfig from "../../vite.config";
import { landingSnapshot } from "../landingSnapshot";

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    // Keep the file-serving limits of vite.config.ts; only the options above differ here.
    server: { ...viteConfig.server, ...serverOptions },
    appType: "custom",
  });

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "../..",
        "client",
        "index.html"
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  const distPath =
    process.env.NODE_ENV === "development"
      ? path.resolve(import.meta.dirname, "../..", "dist", "public")
      : path.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    console.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }

  const indexHtml = fs.readFileSync(
    path.resolve(distPath, "index.html"),
    "utf8"
  );
  app.get("/", (_req, res) =>
    res
      .type("html")
      .send(
        indexHtml.replace(
          '<div id="root"></div>',
          `<div id="root">${landingSnapshot}</div>`
        )
      )
  );
  app.use(express.static(distPath, { index: false }));

  // the app's not-found page keeps a real 404 status for crawlers
  app.get("/404", (_req, res) => {
    res.status(404).sendFile(path.resolve(distPath, "index.html"));
  });

  // fall through to index.html if the file doesn't exist
  const manifest = JSON.parse(
    fs.readFileSync(path.resolve(distPath, "manus-routes.json"), "utf8")
  );
  const knownRoutes: RegExp[] = manifest.routes.map(
    (route: { path: string }) =>
      new RegExp(
        "^" +
          route.path
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
            .replace(/:[A-Za-z]+/g, "[^/]+") +
          "/?$"
      )
  );
  app.use("*", (req, res) => {
    const known = knownRoutes.some(pattern =>
      pattern.test(req.originalUrl.split("?")[0])
    );
    res
      .status(known ? 200 : 404)
      .type("html")
      .send(indexHtml);
  });
}
