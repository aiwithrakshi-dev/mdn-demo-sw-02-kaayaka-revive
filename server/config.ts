import { z } from "zod";
const runtimeSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().min(1),
  DEMO_MODE: z.enum(["true", "false"]).default("true"),
  AI_PROVIDER: z.enum(["rules", "llm"]).default("rules"),
  DEFAULT_TIMEZONE: z
    .string()
    .default("Asia/Kolkata")
    .refine(value => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, "Unsupported timezone"),
  APP_URL: z.string().url().optional(),
  // Opaque, randomly generated sessions do not depend on a signing secret.
  SESSION_SECRET: z.string().min(32).optional(),
});
export function readRuntimeConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = runtimeSchema.safeParse(env);
  if (!parsed.success)
    throw new Error(
      `Invalid runtime configuration: ${[...new Set(parsed.error.issues.map(issue => issue.path.join(".")))].join(", ")}`
    );
  return parsed.data;
}
