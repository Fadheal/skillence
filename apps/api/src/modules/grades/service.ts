import {
  and,
  asc,
  assignmentScores,
  assignments,
  classes,
  count,
  db,
  eq,
  grades,
  ilike,
  inArray,
  or,
  periods,
  students,
  subjects,
} from "@skillence/db";
import type {
  createGradeSchema,
  createTaskSchema,
  gradeListQuerySchema,
  taskScoresQuerySchema,
  updateGradeSchema,
  upsertGradesSchema,
  upsertTaskScoresSchema,
} from "@skillence/validators";
import type { z } from "zod";
import { accessibleClassIds } from "../../lib/access";
import { writeAudit } from "../../lib/audit";
import { forbidden, notFound } from "../../lib/http";
import type { AuthUser } from "../../types";

type ListQuery = z.infer<typeof gradeListQuerySchema>;
type TaskScoresQuery = z.infer<typeof taskScoresQuerySchema>;
type UpsertTaskScoresInput = z.infer<typeof upsertTaskScoresSchema>;
type CreateTaskInput = z.infer<typeof createTaskSchema>;
type CreateInput = z.infer<typeof createGradeSchema>;
type UpsertInput = z.infer<typeof upsertGradesSchema>;
type UpdateInput = z.infer<typeof updateGradeSchema>;

export type GradeRow = {
  id: number;
  studentId: number;
  studentName: string;
  nis: string;
  classId: number | null;
  className: string | null;
  subjectId: number;
  subjectName: string;
  periodId: number;
  periodName: string;
  academicYear: string;
  gradeType: string;
  score: number;
};

function toRow(row: {
  id: number;
  studentId: number;
  subjectId: number;
  periodId: number;
  gradeType: string;
  score: string | number;
  studentName: string;
  nis: string;
  classId: number | null;
  className: string | null;
  subjectName: string;
  periodName: string;
  academicYear: string;
}): GradeRow {
  return { ...row, score: Number(row.score) };
}

async function assertStudentAccessible(studentId: number, allowed: number[] | null) {
  const [student] = await db
    .select({ id: students.id, classId: students.classId })
    .from(students)
    .where(eq(students.id, studentId));
  if (!student) throw notFound("Siswa");
  if (allowed && (student.classId === null || !allowed.includes(student.classId))) {
    throw forbidden("Anda tidak memiliki akses ke siswa ini");
  }
  return student;
}

export async function listGrades(user: AuthUser, q: ListQuery) {
  const allowed = await accessibleClassIds(user);
  const meta = { page: q.page, limit: q.limit, total: 0 };
  if (allowed && allowed.length === 0) return { data: [], meta };
  const conditions = [];
  if (allowed) conditions.push(inArray(students.classId, allowed));
  if (q.classId) conditions.push(eq(students.classId, q.classId));
  if (q.studentId) conditions.push(eq(grades.studentId, q.studentId));
  if (q.subjectId) conditions.push(eq(grades.subjectId, q.subjectId));
  if (q.periodId) conditions.push(eq(grades.periodId, q.periodId));
  if (q.gradeType) conditions.push(eq(grades.gradeType, q.gradeType));
  if (q.search) {
    const pattern = `%${q.search}%`;
    conditions.push(
      or(
        ilike(students.name, pattern),
        ilike(students.nis, pattern),
        ilike(subjects.subjectName, pattern),
      ),
    );
  }
  const where = conditions.length ? and(...conditions) : undefined;
  const [rows, totals] = await Promise.all([
    db
      .select({
        id: grades.id,
        studentId: grades.studentId,
        subjectId: grades.subjectId,
        periodId: grades.periodId,
        gradeType: grades.gradeType,
        score: grades.score,
        studentName: students.name,
        nis: students.nis,
        classId: students.classId,
        className: classes.className,
        subjectName: subjects.subjectName,
        periodName: periods.periodName,
        academicYear: periods.academicYear,
      })
      .from(grades)
      .innerJoin(students, eq(grades.studentId, students.id))
      .innerJoin(subjects, eq(grades.subjectId, subjects.id))
      .innerJoin(periods, eq(grades.periodId, periods.id))
      .leftJoin(classes, eq(students.classId, classes.id))
      .where(where)
      .orderBy(asc(students.name), asc(subjects.subjectName), asc(grades.gradeType))
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    db
      .select({ total: count() })
      .from(grades)
      .innerJoin(students, eq(grades.studentId, students.id))
      .innerJoin(subjects, eq(grades.subjectId, subjects.id))
      .where(where),
  ]);
  return {
    data: rows.map(toRow),
    meta: { ...meta, total: totals[0]?.total ?? 0 },
  };
}

export async function getGrade(user: AuthUser, id: number) {
  const allowed = await accessibleClassIds(user);
  const [row] = await db
    .select({
      id: grades.id,
      studentId: grades.studentId,
      subjectId: grades.subjectId,
      periodId: grades.periodId,
      gradeType: grades.gradeType,
      score: grades.score,
      studentName: students.name,
      nis: students.nis,
      classId: students.classId,
      className: classes.className,
      subjectName: subjects.subjectName,
      periodName: periods.periodName,
      academicYear: periods.academicYear,
    })
    .from(grades)
    .innerJoin(students, eq(grades.studentId, students.id))
    .innerJoin(subjects, eq(grades.subjectId, subjects.id))
    .innerJoin(periods, eq(grades.periodId, periods.id))
    .leftJoin(classes, eq(students.classId, classes.id))
    .where(eq(grades.id, id));
  if (!row) throw notFound("Nilai");
  if (allowed && (row.classId === null || !allowed.includes(row.classId))) {
    throw forbidden("Anda tidak memiliki akses ke nilai ini");
  }
  return toRow(row);
}

export async function upsertGrades(user: AuthUser, input: UpsertInput) {
  const allowed = await accessibleClassIds(user);
  if (allowed && allowed.length === 0) {
    throw forbidden("Anda tidak mengajar kelas manapun");
  }
  return db.transaction(async (tx) => {
    const out: GradeRow[] = [];
    for (const g of input.grades) {
      const student = await assertStudentAccessible(g.studentId, allowed);
      const [subject] = await tx
        .select({ id: subjects.id, subjectName: subjects.subjectName })
        .from(subjects)
        .where(eq(subjects.id, g.subjectId));
      if (!subject) throw notFound("Mata pelajaran");
      const [period] = await tx
        .select({
          id: periods.id,
          periodName: periods.periodName,
          academicYear: periods.academicYear,
        })
        .from(periods)
        .where(eq(periods.id, g.periodId));
      if (!period) throw notFound("Periode");
      const [before] = await tx
        .select()
        .from(grades)
        .where(
          and(
            eq(grades.studentId, g.studentId),
            eq(grades.subjectId, g.subjectId),
            eq(grades.periodId, g.periodId),
            eq(grades.gradeType, g.gradeType),
          ),
        );
      const [row] = await tx
        .insert(grades)
        .values({ ...g, score: String(g.score) })
        .onConflictDoUpdate({
          target: [grades.studentId, grades.subjectId, grades.periodId, grades.gradeType],
          set: { score: String(g.score) },
        })
        .returning();
      await writeAudit(tx, {
        userId: user.id,
        action: before ? "update" : "create",
        entity: "grades",
        entityId: row.id,
        oldValue: before ?? null,
        newValue: row,
      });
      const [studentRow] = await tx
        .select({ name: students.name, nis: students.nis })
        .from(students)
        .where(eq(students.id, g.studentId));
      const [classRow] = student.classId
        ? await tx
            .select({ className: classes.className })
            .from(classes)
            .where(eq(classes.id, student.classId))
        : [undefined];
      out.push(
        toRow({
          id: row.id,
          studentId: row.studentId,
          subjectId: row.subjectId,
          periodId: row.periodId,
          gradeType: row.gradeType,
          score: row.score,
          studentName: studentRow?.name ?? "",
          nis: studentRow?.nis ?? "",
          classId: student.classId,
          className: classRow?.className ?? null,
          subjectName: subject.subjectName,
          periodName: period.periodName,
          academicYear: period.academicYear,
        }),
      );
    }
    return out;
  });
}

export async function updateGrade(user: AuthUser, id: number, input: UpdateInput) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(grades).where(eq(grades.id, id));
    if (!before) throw notFound("Nilai");
    const allowed = await accessibleClassIds(user);
    await assertStudentAccessible(before.studentId, allowed);
    const nextStudentId = input.studentId ?? before.studentId;
    if (nextStudentId !== before.studentId) {
      await assertStudentAccessible(nextStudentId, allowed);
    }
    const [row] = await tx
      .update(grades)
      .set({
        ...input,
        score: input.score === undefined ? undefined : String(input.score),
      })
      .where(eq(grades.id, id))
      .returning();
    await writeAudit(tx, {
      userId: user.id,
      action: "update",
      entity: "grades",
      entityId: id,
      oldValue: before,
      newValue: row,
    });
    return row;
  });
}

export async function deleteGrade(user: AuthUser, id: number) {
  const [before] = await db.select().from(grades).where(eq(grades.id, id));
  if (!before) throw notFound("Nilai");
  const allowed = await accessibleClassIds(user);
  await assertStudentAccessible(before.studentId, allowed);
  await db.transaction(async (tx) => {
    await tx.delete(grades).where(eq(grades.id, id));
    await writeAudit(tx, {
      userId: user.id,
      action: "delete",
      entity: "grades",
      entityId: id,
      oldValue: before,
    });
  });
}

export type TaskScoreCell = {
  assignmentId: number;
  score: number | null;
  submissionStatus: string;
};

export type TaskScoresRow = {
  studentId: number;
  nis: string;
  studentName: string;
  classId: number | null;
  className: string | null;
  scores: Record<number, TaskScoreCell>;
};

export type TaskScoresResult = {
  tasks: { id: number; title: string }[];
  rows: TaskScoresRow[];
  meta: { page: number; limit: number; total: number };
};

/**
 * Nilai Tugas untuk dashboard/nilai: pivot dari assignment_scores.
 * Tiap kolom tugas di XLSX jadi satu kolom di sini (judul = nama tugas),
 * tiap siswa satu baris, tiap sel = skor tugas itu — tanpa rata-rata,
 * tanpa digabung ke UH/UTS/UAS. Sumbernya adalah data yang sudah
 * ditulis import XLSX, jadi begitu import selesai, Nilai Tugas
 * langsung tampil tanpa sync tambahan.
 */
export async function listTaskScores(
  user: AuthUser,
  q: TaskScoresQuery,
): Promise<TaskScoresResult> {
  const allowed = await accessibleClassIds(user);
  if (allowed && !allowed.includes(q.classId)) {
    return { tasks: [], rows: [], meta: { page: q.page, limit: q.limit, total: 0 } };
  }
  const [tasks, studentRows, scoreRows, totals] = await Promise.all([
    db
      .select({ id: assignments.id, title: assignments.title })
      .from(assignments)
      .where(
        and(
          eq(assignments.classId, q.classId),
          eq(assignments.subjectId, q.subjectId),
          eq(assignments.periodId, q.periodId),
        ),
      )
      .orderBy(asc(assignments.id)),
    db
      .select({
        id: students.id,
        nis: students.nis,
        name: students.name,
        classId: students.classId,
        className: classes.className,
      })
      .from(students)
      .leftJoin(classes, eq(students.classId, classes.id))
      .where(
        and(
          eq(students.classId, q.classId),
          q.search
            ? or(ilike(students.name, `%${q.search}%`), ilike(students.nis, `%${q.search}%`))
            : undefined,
        ),
      )
      .orderBy(asc(students.name))
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    db
      .select({
        assignmentId: assignmentScores.assignmentId,
        studentId: assignmentScores.studentId,
        score: assignmentScores.score,
        submissionStatus: assignmentScores.submissionStatus,
      })
      .from(assignmentScores)
      .innerJoin(assignments, eq(assignmentScores.assignmentId, assignments.id))
      .innerJoin(students, eq(assignmentScores.studentId, students.id))
      .where(
        and(
          eq(assignments.classId, q.classId),
          eq(assignments.subjectId, q.subjectId),
          eq(assignments.periodId, q.periodId),
          eq(students.classId, q.classId),
        ),
      ),
    db
      .select({ total: count() })
      .from(students)
      .where(
        and(
          eq(students.classId, q.classId),
          q.search
            ? or(ilike(students.name, `%${q.search}%`), ilike(students.nis, `%${q.search}%`))
            : undefined,
        ),
      ),
  ]);
  const byStudent = new Map<number, Record<number, TaskScoreCell>>();
  for (const s of scoreRows) {
    const map = byStudent.get(s.studentId) ?? {};
    map[s.assignmentId] = {
      assignmentId: s.assignmentId,
      score: s.score === null ? null : Number(s.score),
      submissionStatus: s.submissionStatus,
    };
    byStudent.set(s.studentId, map);
  }
  return {
    tasks,
    rows: studentRows.map((s) => ({
      studentId: s.id,
      nis: s.nis,
      studentName: s.name,
      classId: s.classId,
      className: s.className,
      scores: byStudent.get(s.id) ?? {},
    })),
    meta: { page: q.page, limit: q.limit, total: totals[0]?.total ?? 0 },
  };
}

function slugCode(title: string, fallback: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  return slug || fallback;
}

function toSubmissionStatus(status: string) {
  return status === "scored" || status === "submitted"
    ? ("dikumpulkan" as const)
    : status === "unclear"
      ? ("tidak_dikumpulkan" as const)
      : ("belum_dikumpulkan" as const);
}

/** Buat satu kolom tugas baru untuk Input Nilai Tugas. */
export async function createTask(user: AuthUser, input: CreateTaskInput) {
  const allowed = await accessibleClassIds(user);
  if (allowed && !allowed.includes(input.classId)) throw forbidden("Kelas ini di luar akses Anda.");
  const existing = await db
    .select()
    .from(assignments)
    .where(
      and(
        eq(assignments.classId, input.classId),
        eq(assignments.subjectId, input.subjectId),
        eq(assignments.periodId, input.periodId),
      ),
    );
  if (existing.some((a) => a.title.toLowerCase() === input.title.toLowerCase())) {
    throw forbidden("Nama tugas sudah ada di kelas/mapel/periode ini.");
  }
  const used = new Set(existing.map((a) => a.code));
  let code = slugCode(input.title, `tugas-${existing.length + 1}`);
  let suffix = 2;
  while (used.has(code))
    code = `${slugCode(input.title, `tugas-${existing.length + 1}`)}-${suffix++}`.slice(0, 30);
  const [row] = await db
    .insert(assignments)
    .values({
      code,
      subjectId: input.subjectId,
      teacherId: user.id,
      periodId: input.periodId,
      classId: input.classId,
      title: input.title,
      maxScore: "100",
    })
    .returning();
  return row;
}

/** Simpan grid Input Nilai Tugas: tiap sel satu tugas satu siswa, upsert. */
export async function upsertTaskScores(user: AuthUser, input: UpsertTaskScoresInput) {
  const allowed = await accessibleClassIds(user);
  if (allowed && !allowed.includes(input.classId)) throw forbidden("Kelas ini di luar akses Anda.");
  const validAssignments = await db
    .select({ id: assignments.id })
    .from(assignments)
    .where(
      and(
        eq(assignments.classId, input.classId),
        eq(assignments.subjectId, input.subjectId),
        eq(assignments.periodId, input.periodId),
      ),
    );
  const validIds = new Set(validAssignments.map((a) => a.id));
  const validStudents = await db
    .select({ id: students.id })
    .from(students)
    .where(eq(students.classId, input.classId));
  const validStudentIds = new Set(validStudents.map((s) => s.id));
  const rows = input.scores.filter(
    (s) => validIds.has(s.assignmentId) && validStudentIds.has(s.studentId),
  );
  if (rows.length === 0) throw forbidden("Tidak ada sel tugas yang valid untuk disimpan.");
  await db.transaction(async (tx) => {
    for (const s of rows) {
      await tx
        .insert(assignmentScores)
        .values({
          assignmentId: s.assignmentId,
          studentId: s.studentId,
          score: s.score == null ? null : String(s.score),
          submissionStatus: toSubmissionStatus(s.status),
        })
        .onConflictDoUpdate({
          target: [assignmentScores.assignmentId, assignmentScores.studentId],
          set: {
            score: s.score == null ? null : String(s.score),
            submissionStatus: toSubmissionStatus(s.status),
          },
        });
    }
  });
  return { saved: rows.length };
}

export type { CreateInput };
