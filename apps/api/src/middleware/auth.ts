import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { verify } from "hono/jwt";
import { env } from "../env";
import type { AppEnv } from "../types";
import type { Role } from "@skillence/validators";

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const header = c.req.header("Authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  if (!token) throw new HTTPException(401, { message: "Token tidak ditemukan" });

  try {
    const payload = await verify(token, env.JWT_SECRET, "HS256");
    c.set("user", {
      id: Number(payload.sub),
      role: payload.role as Role,
      email: String(payload.email),
    });
  } catch {
    throw new HTTPException(401, { message: "Token tidak valid atau sudah kedaluwarsa" });
  }
  await next();
});

export const requireRole = (...roles: Role[]) =>
  createMiddleware<AppEnv>(async (c, next) => {
    if (!roles.includes(c.get("user").role)) {
      throw new HTTPException(403, { message: "Anda tidak memiliki akses" });
    }
    await next();
  });
