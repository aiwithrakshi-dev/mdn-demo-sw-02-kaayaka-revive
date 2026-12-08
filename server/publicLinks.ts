import { randomBytes, createHash } from "node:crypto";
import { sql } from "./db";
export async function mintPublicLink(orgId: string, estimateId: string) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await sql(
    `INSERT INTO kr_public_links(token_hash,org_id,estimate_id,expires_at) SELECT ?,org_id,id,DATE_ADD(COALESCE(valid_until,DATE_ADD(created_at,INTERVAL 30 DAY)),INTERVAL 30 DAY) FROM kr_estimates WHERE org_id=? AND id=?`,
    [tokenHash, orgId, estimateId]
  );
  return { token, path: `/q/${token}` };
}
