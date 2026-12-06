import { zValidator } from "@hono/zod-validator";
import { asc, db, eq, teachers } from "@skillence/db";
import { createTeacherSchema, idParamSchema, updateTeacherSchema } from "@skillence/validators";
import { Hono } from "hono";
import { writeAudit } from "../../lib/audit";
import { assertNotEmpty, badRequest, notFound } from "../../lib/http";
import { requireAuth, requireRole } from "../../middleware/auth";
import type { AppEnv } from "../../types";

const publicColumns = {
  id: teachers.id,
  name: teachers.name,
  email: teachers.email,
  role: teachers.role,
  createdAt: teachers.createdAt,
};

export const teachersRoute = new Hono<AppEnv>()
  .use(requireAuth, requireRole("admin"))
  .get("/", async (c) => {
    const rows = await db.select(publicColumns).from(teachers).orderBy(asc(teachers.name));
    return c.json({ data: rows });
  })
  .get("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const [row] = await db.select(publicColumns).from(teachers).where(eq(teachers.id, id));
    if (!row) throw notFound("Guru");
    return c.json({ data: row });
  })
  .post("/", zValidator("json", createTeacherSchema), async (c) => {
    const { password, ...rest } = c.req.valid("json");
    const [row] = await db
      .insert(teachers)
      .values({ ...rest, passwordHash: await Bun.password.hash(password) })
      .returning(publicColumns);
    await writeAudit(db, {
      userId: c.get("user").id,
      action: "create",
      entity: "teachers",
      entityId: row.id,
      newValue: row,
    });
    return c.json({ data: row }, 201);
  })
  .patch("/:id", zValidator("param", idParamSchema), zValidator("json", updateTeacherSchema), async (c) => {
    const { id } = c.req.valid("param");
    const { password, ...rest } = c.req.valid("json");
    const values = { ...rest, ...(password ? { passwordHash: await Bun.password.hash(password) } : {}) };
    assertNotEmpty(values);

    const [before] = await db.select(publicColumns).from(teachers).where(eq(teachers.id, id));
    if (!before) throw notFound("Guru");

    const [row] = await db.update(teachers).set(values).where(eq(teachers.id, id)).returning(publicColumns);
    await writeAudit(db, {
      userId: c.get("user").id,
      action: "update",
      entity: "teachers",
      entityId: id,
      oldValue: before,
      newValue: row,
    });
    return c.json({ data: row });
  })
  .delete("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    if (id === c.get("user").id) throw badRequest("Tidak bisa menghapus akun sendiri");

    const [before] = await db.select(publicColumns).from(teachers).where(eq(teachers.id, id));
    if (!before) throw notFound("Guru");

    await db.delete(teachers).where(eq(teachers.id, id));
    await writeAudit(db, {
      userId: c.get("user").id,
      action: "delete",
      entity: "teachers",
      entityId: id,
      oldValue: before,
    });
    return c.json({ data: { id } });
  });
