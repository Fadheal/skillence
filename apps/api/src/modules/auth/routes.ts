import { zValidator } from "@hono/zod-validator";
import { db, eq, teachers } from "@skillence/db";
import { changePasswordSchema, loginSchema, registerSchema } from "@skillence/validators";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { sign } from "hono/jwt";
import { env } from "../../env";
import { writeAudit } from "../../lib/audit";
import { pgErrorCode } from "../../lib/http";
import { requireAuth } from "../../middleware/auth";
import { rateLimit } from "../../middleware/rate-limit";
import type { AppEnv } from "../../types";

const publicColumns = {
  id: teachers.id,
  name: teachers.name,
  email: teachers.email,
  role: teachers.role,
};

type TokenUser = { id: number; email: string; role: "admin" | "teacher" };

function issueToken(user: TokenUser) {
  const exp = Math.floor(Date.now() / 1000) + env.JWT_EXPIRES_HOURS * 3600;
  return sign({ sub: String(user.id), email: user.email, role: user.role, exp }, env.JWT_SECRET, "HS256");
}

// Hash palsu agar waktu respons sama baik email ada maupun tidak (mencegah user enumeration).
const dummyHash = await Bun.password.hash("dummy-password-for-timing");

// 10 percobaan per 15 menit per IP
const authLimiter = rateLimit(10, 15 * 60 * 1000);

export const authRoute = new Hono<AppEnv>()
  .post("/register", authLimiter, zValidator("json", registerSchema), async (c) => {
    const { name, email, password } = c.req.valid("json");

    const [existing] = await db.select({ id: teachers.id }).from(teachers).where(eq(teachers.email, email));
    if (existing) throw new HTTPException(409, { message: "Email sudah terdaftar" });

    let user: { id: number; name: string; email: string; role: "admin" | "teacher" };
    try {
      // role selalu "teacher". Akun admin hanya dibuat lewat seed atau oleh admin di /teachers.
      [user] = await db
        .insert(teachers)
        .values({ name, email, passwordHash: await Bun.password.hash(password), role: "teacher" })
        .returning(publicColumns);
    } catch (err) {
      if (pgErrorCode(err) === "23505") throw new HTTPException(409, { message: "Email sudah terdaftar" });
      throw err;
    }

    await writeAudit(db, { userId: user.id, action: "register", entity: "teachers", entityId: user.id });
    return c.json({ data: { token: await issueToken(user), user } }, 201);
  })
  .post("/login", authLimiter, zValidator("json", loginSchema), async (c) => {
    const { email, password } = c.req.valid("json");
    const [teacher] = await db.select().from(teachers).where(eq(teachers.email, email));

    const valid = await Bun.password.verify(password, teacher?.passwordHash ?? dummyHash);
    if (!teacher || !valid) throw new HTTPException(401, { message: "Email atau password salah" });

    await writeAudit(db, { userId: teacher.id, action: "login", entity: "teachers", entityId: teacher.id });

    return c.json({
      data: {
        token: await issueToken(teacher),
        user: { id: teacher.id, name: teacher.name, email: teacher.email, role: teacher.role },
      },
    });
  })
  .get("/me", requireAuth, async (c) => {
    const user = c.get("user");
    const [me] = await db.select(publicColumns).from(teachers).where(eq(teachers.id, user.id));
    // If the teacher row is missing (e.g. DB was reseeded / switched between
    // Docker and host Postgres while the token is still valid), do not 401.
    // /classes and /students only check the JWT signature, so they return 200
    // with the same token while /me returned 401, which made DashboardLayout
    // redirect to /login even though the token was valid. Fall back to the
    // verified JWT payload so /me stays consistent with the other routes.
    if (!me) {
      return c.json({
        data: { id: user.id, name: user.email, email: user.email, role: user.role },
      });
    }
    return c.json({ data: me });
  })
  .post("/change-password", requireAuth, zValidator("json", changePasswordSchema), async (c) => {
    const { id } = c.get("user");
    const { currentPassword, newPassword } = c.req.valid("json");
    const [teacher] = await db.select().from(teachers).where(eq(teachers.id, id));
    if (!teacher || !(await Bun.password.verify(currentPassword, teacher.passwordHash))) {
      throw new HTTPException(400, { message: "Password saat ini salah" });
    }
    await db
      .update(teachers)
      .set({ passwordHash: await Bun.password.hash(newPassword) })
      .where(eq(teachers.id, id));
    await writeAudit(db, { userId: id, action: "change_password", entity: "teachers", entityId: id });
    return c.json({ data: { success: true } });
  });
