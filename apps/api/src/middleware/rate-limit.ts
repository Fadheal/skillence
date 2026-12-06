import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";

/**
 * Pembatas sederhana di memori: maksimal `max` request per `windowMs` per IP.
 * Cukup untuk satu instance server. Untuk beberapa instance, pindahkan ke Redis.
 */
export const rateLimit = (max: number, windowMs: number) => {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return createMiddleware(async (c, next) => {
    const ip =
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
      c.req.header("x-real-ip") ??
      "local";
    const now = Date.now();

    for (const [key, v] of hits) if (v.resetAt <= now) hits.delete(key);

    const entry = hits.get(ip) ?? { count: 0, resetAt: now + windowMs };
    entry.count += 1;
    hits.set(ip, entry);

    if (entry.count > max) {
      c.header("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      throw new HTTPException(429, { message: "Terlalu banyak percobaan, coba lagi nanti" });
    }
    await next();
  });
};
