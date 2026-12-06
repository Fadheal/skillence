import {
  and,
  asc,
  classes,
  count,
  db,
  eq,
  getTableColumns,
  ilike,
  inArray,
  isNull,
  or,
  studentClassHistory,
  students,
} from "@skillence/db";
import type {
  createStudentSchema,
  studentListQuerySchema,
  updateStudentSchema,
} from "@skillence/validators";
import type { z } from "zod";
import { accessibleClassIds } from "../../lib/access";
import { writeAudit } from "../../lib/audit";
import { forbidden, notFound } from "../../lib/http";
import type { AuthUser } from "../../types";

type ListQuery = z.infer<typeof studentListQuerySchema>;
type CreateInput = z.infer<typeof createStudentSchema>;
type UpdateInput = z.infer<typeof updateStudentSchema>;

const today = () => new Date().toISOString().slice(0, 10);

export async function listStudents(user: AuthUser, q: ListQuery) {
  const allowed = await accessibleClassIds(user);
  const meta = { page: q.page, limit: q.limit, total: 0 };
  if (allowed && allowed.length === 0) return { data: [], meta };

  const conditions = [];
  if (allowed) conditions.push(inArray(students.classId, allowed));
  if (q.classId) conditions.push(eq(students.classId, q.classId));
  if (q.search) {
    const pattern = `%${q.search}%`;
    conditions.push(or(ilike(students.name, pattern), ilike(students.nis, pattern)));
  }
  const where = conditions.length ? and(...conditions) : undefined;

  const [rows, totals] = await Promise.all([
    db
      .select({ ...getTableColumns(students), className: classes.className })
      .from(students)
      .leftJoin(classes, eq(students.classId, classes.id))
      .where(where)
      .orderBy(asc(students.name))
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    db.select({ total: count() }).from(students).where(where),
  ]);

  return { data: rows, meta: { ...meta, total: totals[0]?.total ?? 0 } };
}

export async function getStudent(user: AuthUser, id: number) {
  const [row] = await db
    .select({ ...getTableColumns(students), className: classes.className })
    .from(students)
    .leftJoin(classes, eq(students.classId, classes.id))
    .where(eq(students.id, id));
  if (!row) throw notFound("Siswa");

  const allowed = await accessibleClassIds(user);
  if (allowed && (row.classId === null || !allowed.includes(row.classId))) {
    throw forbidden("Anda tidak memiliki akses ke siswa ini");
  }
  return row;
}

export async function getClassHistory(user: AuthUser, studentId: number) {
  await getStudent(user, studentId); // sekaligus memeriksa akses
  return db
    .select({
      id: studentClassHistory.id,
      classId: studentClassHistory.classId,
      className: classes.className,
      startDate: studentClassHistory.startDate,
      endDate: studentClassHistory.endDate,
    })
    .from(studentClassHistory)
    .innerJoin(classes, eq(studentClassHistory.classId, classes.id))
    .where(eq(studentClassHistory.studentId, studentId))
    .orderBy(asc(studentClassHistory.startDate));
}

export async function createStudent(user: AuthUser, input: CreateInput) {
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(students).values(input).returning();
    if (row.classId) {
      await tx
        .insert(studentClassHistory)
        .values({ studentId: row.id, classId: row.classId, startDate: today() });
    }
    await writeAudit(tx, {
      userId: user.id,
      action: "create",
      entity: "students",
      entityId: row.id,
      newValue: row,
    });
    return row;
  });
}

export async function updateStudent(user: AuthUser, id: number, input: UpdateInput) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(students).where(eq(students.id, id));
    if (!before) throw notFound("Siswa");

    const [row] = await tx.update(students).set(input).where(eq(students.id, id)).returning();

    // Pindah kelas: tutup riwayat lama, buka riwayat baru.
    if (input.classId !== undefined && input.classId !== before.classId) {
      await tx
        .update(studentClassHistory)
        .set({ endDate: today() })
        .where(and(eq(studentClassHistory.studentId, id), isNull(studentClassHistory.endDate)));
      if (input.classId) {
        await tx
          .insert(studentClassHistory)
          .values({ studentId: id, classId: input.classId, startDate: today() });
      }
    }

    await writeAudit(tx, {
      userId: user.id,
      action: "update",
      entity: "students",
      entityId: id,
      oldValue: before,
      newValue: row,
    });
    return row;
  });
}

export async function deleteStudent(user: AuthUser, id: number) {
  const [before] = await db.select().from(students).where(eq(students.id, id));
  if (!before) throw notFound("Siswa");

  await db.transaction(async (tx) => {
    await tx.delete(students).where(eq(students.id, id));
    await writeAudit(tx, {
      userId: user.id,
      action: "delete",
      entity: "students",
      entityId: id,
      oldValue: before,
    });
  });
}
