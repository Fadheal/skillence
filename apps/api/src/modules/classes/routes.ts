import { zValidator } from "@hono/zod-validator";
import {
  and,
  asc,
  assignments,
  classes,
  count,
  db,
  eq,
  importBatches,
  studentClassHistory,
  students,
  teachingAssignments,
} from "@skillence/db";
import { HTTPException } from "hono/http-exception";
import {
  createClassSchema,
  idParamSchema,
  importClassSchema,
  updateClassSchema,
} from "@skillence/validators";
import { importClass } from "./import-service";
import { Hono } from "hono";
import { writeAudit } from "../../lib/audit";
import { assertNotEmpty, forbidden, notFound } from "../../lib/http";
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
  // Import kelas + siswa + nilai tugas. Guru boleh mengimpor kelas yang ia
  // ajar; pembuatan kelas kosong tetap admin-only (POST / di atas).
  .post(
    "/import",
    requireRole("admin", "teacher"),
    zValidator("json", importClassSchema),
    async (c) => {
      const result = await importClass(c.get("user"), c.req.valid("json"));
      return c.json({ data: result }, 201);
    },
  )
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
  .delete("/:id", requireRole("admin", "teacher"), zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const user = c.get("user");
    const [before] = await db.select().from(classes).where(eq(classes.id, id));
    if (!before) throw notFound("Kelas");
    if (user.role !== "admin") {
      const [ta] = await db.select().from(teachingAssignments).where(and(eq(teachingAssignments.teacherId, user.id), eq(teachingAssignments.classId, id)));
      if (!ta) throw forbidden("Anda tidak mengajar kelas ini");
    }
    const [studentRow] = await db.select({ total: count() }).from(students).where(eq(students.classId, id));
    if ((studentRow?.total ?? 0) > 0) {
      throw new HTTPException(409, { message: `Kelas masih dipakai: ${studentRow?.total} siswa. Pindahkan siswa ke kelas lain dulu sebelum menghapus.` });
    }
    await db.transaction(async (tx) => {
      await tx.delete(importBatches).where(eq(importBatches.classId, id));
      await tx.delete(assignments).where(eq(assignments.classId, id));
      await tx.delete(studentClassHistory).where(eq(studentClassHistory.classId, id));
      await tx.delete(classes).where(eq(classes.id, id));
      await writeAudit(tx, { userId: user.id, action: "delete", entity: "classes", entityId: id, oldValue: before });
    });
    return c.json({ data: { id } });
    // old delete replaced by transaction above
  });
