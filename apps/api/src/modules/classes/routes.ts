import { zValidator } from "@hono/zod-validator";
import { asc, classes, db, eq } from "@skillence/db";
import { createClassSchema, idParamSchema, updateClassSchema } from "@skillence/validators";
import { Hono } from "hono";
import { writeAudit } from "../../lib/audit";
import { assertNotEmpty, notFound } from "../../lib/http";
import { requireAuth, requireRole } from "../../middleware/auth";
import type { AppEnv } from "../../types";

export const classesRoute = new Hono<AppEnv>()
  .use(requireAuth)
  .get("/", async (c) => {
    const rows = await db
      .select()
      .from(classes)
      .orderBy(asc(classes.gradeLevel), asc(classes.className));
    return c.json({ data: rows });
  })
  .get("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const [row] = await db.select().from(classes).where(eq(classes.id, id));
    if (!row) throw notFound("Kelas");
    return c.json({ data: row });
  })
  .post("/", requireRole("admin"), zValidator("json", createClassSchema), async (c) => {
    const [row] = await db.insert(classes).values(c.req.valid("json")).returning();
    await writeAudit(db, {
      userId: c.get("user").id,
      action: "create",
      entity: "classes",
      entityId: row.id,
      newValue: row,
    });
    return c.json({ data: row }, 201);
  })
  .patch(
    "/:id",
    requireRole("admin"),
    zValidator("param", idParamSchema),
    zValidator("json", updateClassSchema),
    async (c) => {
      const { id } = c.req.valid("param");
      const body = c.req.valid("json");
      assertNotEmpty(body);

      const [before] = await db.select().from(classes).where(eq(classes.id, id));
      if (!before) throw notFound("Kelas");

      const [row] = await db.update(classes).set(body).where(eq(classes.id, id)).returning();
      await writeAudit(db, {
        userId: c.get("user").id,
        action: "update",
        entity: "classes",
        entityId: id,
        oldValue: before,
        newValue: row,
      });
      return c.json({ data: row });
    },
  )
  .delete("/:id", requireRole("admin"), zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const [before] = await db.select().from(classes).where(eq(classes.id, id));
    if (!before) throw notFound("Kelas");

    await db.delete(classes).where(eq(classes.id, id));
    await writeAudit(db, {
      userId: c.get("user").id,
      action: "delete",
      entity: "classes",
      entityId: id,
      oldValue: before,
    });
    return c.json({ data: { id } });
  });
