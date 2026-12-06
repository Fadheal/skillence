import { zValidator } from "@hono/zod-validator";
import { db, desc, eq, periods } from "@skillence/db";
import { createPeriodSchema, idParamSchema, updatePeriodSchema } from "@skillence/validators";
import { Hono } from "hono";
import { writeAudit } from "../../lib/audit";
import { assertNotEmpty, badRequest, notFound } from "../../lib/http";
import { requireAuth, requireRole } from "../../middleware/auth";
import type { AppEnv } from "../../types";

export const periodsRoute = new Hono<AppEnv>()
  .use(requireAuth)
  .get("/", async (c) => {
    const rows = await db.select().from(periods).orderBy(desc(periods.startDate));
    return c.json({ data: rows });
  })
  .get("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const [row] = await db.select().from(periods).where(eq(periods.id, id));
    if (!row) throw notFound("Periode");
    return c.json({ data: row });
  })
  .post("/", requireRole("admin"), zValidator("json", createPeriodSchema), async (c) => {
    const [row] = await db.insert(periods).values(c.req.valid("json")).returning();
    await writeAudit(db, {
      userId: c.get("user").id,
      action: "create",
      entity: "periods",
      entityId: row.id,
      newValue: row,
    });
    return c.json({ data: row }, 201);
  })
  .patch(
    "/:id",
    requireRole("admin"),
    zValidator("param", idParamSchema),
    zValidator("json", updatePeriodSchema),
    async (c) => {
      const { id } = c.req.valid("param");
      const body = c.req.valid("json");
      assertNotEmpty(body);

      const [before] = await db.select().from(periods).where(eq(periods.id, id));
      if (!before) throw notFound("Periode");

      const start = body.startDate ?? before.startDate;
      const end = body.endDate ?? before.endDate;
      if (end < start) throw badRequest("Tanggal selesai tidak boleh sebelum tanggal mulai");

      const [row] = await db.update(periods).set(body).where(eq(periods.id, id)).returning();
      await writeAudit(db, {
        userId: c.get("user").id,
        action: "update",
        entity: "periods",
        entityId: id,
        oldValue: before,
        newValue: row,
      });
      return c.json({ data: row });
    },
  )
  .delete("/:id", requireRole("admin"), zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const [before] = await db.select().from(periods).where(eq(periods.id, id));
    if (!before) throw notFound("Periode");

    await db.delete(periods).where(eq(periods.id, id));
    await writeAudit(db, {
      userId: c.get("user").id,
      action: "delete",
      entity: "periods",
      entityId: id,
      oldValue: before,
    });
    return c.json({ data: { id } });
  });
