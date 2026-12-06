import { zValidator } from "@hono/zod-validator";
import { asc, db, eq, subjects } from "@skillence/db";
import { createSubjectSchema, idParamSchema, updateSubjectSchema } from "@skillence/validators";
import { Hono } from "hono";
import { writeAudit } from "../../lib/audit";
import { assertNotEmpty, notFound } from "../../lib/http";
import { requireAuth, requireRole } from "../../middleware/auth";
import type { AppEnv } from "../../types";

export const subjectsRoute = new Hono<AppEnv>()
  .use(requireAuth)
  .get("/", async (c) => {
    const rows = await db.select().from(subjects).orderBy(asc(subjects.subjectName));
    return c.json({ data: rows });
  })
  .get("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const [row] = await db.select().from(subjects).where(eq(subjects.id, id));
    if (!row) throw notFound("Mata pelajaran");
    return c.json({ data: row });
  })
  .post("/", requireRole("admin"), zValidator("json", createSubjectSchema), async (c) => {
    const [row] = await db.insert(subjects).values(c.req.valid("json")).returning();
    await writeAudit(db, {
      userId: c.get("user").id,
      action: "create",
      entity: "subjects",
      entityId: row.id,
      newValue: row,
    });
    return c.json({ data: row }, 201);
  })
  .patch(
    "/:id",
    requireRole("admin"),
    zValidator("param", idParamSchema),
    zValidator("json", updateSubjectSchema),
    async (c) => {
      const { id } = c.req.valid("param");
      const body = c.req.valid("json");
      assertNotEmpty(body);

      const [before] = await db.select().from(subjects).where(eq(subjects.id, id));
      if (!before) throw notFound("Mata pelajaran");

      const [row] = await db.update(subjects).set(body).where(eq(subjects.id, id)).returning();
      await writeAudit(db, {
        userId: c.get("user").id,
        action: "update",
        entity: "subjects",
        entityId: id,
        oldValue: before,
        newValue: row,
      });
      return c.json({ data: row });
    },
  )
  .delete("/:id", requireRole("admin"), zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const [before] = await db.select().from(subjects).where(eq(subjects.id, id));
    if (!before) throw notFound("Mata pelajaran");

    await db.delete(subjects).where(eq(subjects.id, id));
    await writeAudit(db, {
      userId: c.get("user").id,
      action: "delete",
      entity: "subjects",
      entityId: id,
      oldValue: before,
    });
    return c.json({ data: { id } });
  });
