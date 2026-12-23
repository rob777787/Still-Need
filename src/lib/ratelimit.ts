import { db } from "./db";
import { sha256 } from "./crypto";

/**
 * Fixed-window rate limiter stored in Postgres so it works across instances.
 * Returns true when the action is allowed.
 */
export async function rateLimit(bucket: string, id: string, limit: number, windowSeconds: number): Promise<boolean> {
  const key = sha256(`${bucket}:${id}`);
  const now = new Date();
  const windowStart = new Date(Math.floor(now.getTime() / (windowSeconds * 1000)) * windowSeconds * 1000);
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "windowStart", "count") VALUES (${key}, ${windowStart}, 1)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."windowStart" = ${windowStart} THEN "RateLimit"."count" + 1 ELSE 1 END,
      "windowStart" = ${windowStart}
    RETURNING "count"`;
  return (rows[0]?.count ?? 1) <= limit;
}

export const limits = {
  login: { limit: 10, window: 15 * 60 },
  signup: { limit: 10, window: 60 * 60 },
  forgot: { limit: 5, window: 60 * 60 },
  upload: { limit: 120, window: 60 * 60 },
  job: { limit: 20, window: 60 * 60 },
  draft: { limit: 40, window: 60 * 60 },
  share: { limit: 120, window: 15 * 60 },
};
