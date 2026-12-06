import {
  and,
  assignmentScores,
  assignments,
  classes,
  db,
  eq,
  ilike,
  importBatches,
  isNull,
  periods,
  studentClassHistory,
  students,
  subjects,
  teachingAssignments,
} from "@skillence/db";
import type { importClassSchema } from "@skillence/validators";
import type { z } from "zod";
import { writeAudit } from "../../lib/audit";
import { badRequest } from "../../lib/http";
import type { AuthUser } from "../../types";

type ImportInput = z.infer<typeof importClassSchema>;

const today = () => new Date().toISOString().slice(0, 10);

/** "XI PPLG 1" -> 11, "X RPL 1" -> 10, "XII ..." -> 12. */
function parseGradeLevel(className: string): number | null {
  // X{1,3} itu artinya XXX, bukan XI/XII — dulu XI/XII selalu gagal.
  // Urutan XII dulu biar tidak kepotong jadi X.
  const m = className.trim().match(/^(XII|XI|X|10|11|12)\b/i); 
  if (!m) return null;
  const token = m[1].toUpperCase();
  if (token === "X") return 10;
  if (token === "XI") return 11;
  if (token === "XII") return 12;
  return Number(token);
}

function slugCode(title: string, fallback: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  return slug || fallback;
}

/** Siswa tanpa NIS tetap bisa disimpan: NIS sintetis deterministik dari nama,
 *  jadi import ulang file yang sama tidak menduplikasi siswa. */
function nisFor(input: { nis?: string | null; name: string }): string {
  const nis = (input.nis ?? "").trim();
  if (nis) return nis;
  const slug = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  return `TANPA-NIS-${slug || "siswa"}`;
}

function periodDates(periodName: string, academicYear: string) {
  const years = academicYear.match(/^(\d{4})\s*\/\s*(\d{4})$/);
  const startYear = years ? Number(years[1]) : new Date().getFullYear();
  const endYear = years ? Number(years[2]) : startYear + 1;
  const genap = /genap|semester\s*2|\b2\b/.test(periodName.toLowerCase());
  return genap
    ? { startDate: `${endYear}-01-01`, endDate: `${endYear}-06-30` }
    : { startDate: `${startYear}-07-01`, endDate: `${startYear}-12-31` };
}

const toSubmissionStatus = (status: string) =>
  // scored/submitted -> dikumpulkan, missing -> belum_dikumpulkan.
  // unclear ("?"/"ragu" di XLSX) dipetakan ke tidak_dikumpulkan agar tidak
  // hilang jadi "-" — nilai ini tidak pernah ditulis import untuk status
  // lain, jadi Nilai Tugas bisa membedakannya sebagai "?".
  status === "scored" || status === "submitted"
    ? ("dikumpulkan" as const)
    : status === "unclear"
      ? ("tidak_dikumpulkan" as const)
      : ("belum_dikumpulkan" as const); 

export async function importClass(user: AuthUser, input: ImportInput) {
  const gradeLevel = input.gradeLevel ?? parseGradeLevel(input.className);
  if (!gradeLevel) {
    throw badRequest(
      "Nama kelas harus diawali tingkat, mis. XI PPLG 1 (X / XI / XII).",
    );
  }
  const periodName =
    input.periodName.charAt(0).toUpperCase() +
    input.periodName.slice(1).toLowerCase();

  return db.transaction(async (tx) => {
    // Kelas: pakai yang sudah ada (berdasarkan nama + tingkat), bukan duplikat.
    let [kelas] = await tx
      .select()
      .from(classes)
      .where(
        and(eq(classes.className, input.className), eq(classes.gradeLevel, gradeLevel)),
      );
    const classIsNew = !kelas;
    if (!kelas) {
      [kelas] = await tx
        .insert(classes)
        .values({
          className: input.className,
          major: input.major ?? null,
          gradeLevel,
        })
        .returning();
    }

    // Mapel + periode: pakai yang sudah ada, buat bila belum ada.
    let [mapel] = await tx
      .select()
      .from(subjects)
      .where(ilike(subjects.subjectName, input.subjectName));
    if (!mapel) {
      [mapel] = await tx
        .insert(subjects)
        .values({ subjectName: input.subjectName })
        .returning();
    }
    let [periode] = await tx
      .select()
      .from(periods)
      .where(
        and(
          eq(periods.periodName, periodName),
          eq(periods.academicYear, input.academicYear),
        ),
      );
    if (!periode) {
      [periode] = await tx
        .insert(periods)
        .values({
          periodName,
          academicYear: input.academicYear,
          ...periodDates(periodName, input.academicYear),
        })
        .returning();
    }

    // Penugasan mengajar: tanpa ini, guru tidak bisa melihat kelasnya
    // sendiri (daftar siswa dibatasi ke kelas yang ia ajar).
    await tx
      .insert(teachingAssignments)
      .values({
        teacherId: user.id,
        classId: kelas.id,
        subjectId: mapel.id,
        periodId: periode.id,
      })
      .onConflictDoNothing();

    const [batch] = await tx
      .insert(importBatches)
      .values({
        teacherId: user.id,
        classId: kelas.id,
        subjectId: mapel.id,
        periodId: periode.id,
        fileName: input.fileName ?? "import-siswa",
        importType: "assignment_scores",
        status: "processing",
        totalRows: input.students.length,
        successRows: 0,
        failedRows: input.skipped.length,
        errorDetails: input.skipped.length ? input.skipped : null,
      })
      .returning();

    // Satu assignment per judul tugas, dalam urutan kemunculan pertama.
    const taskTitles: string[] = [];
    for (const s of input.students) {
      for (const t of s.tasks) {
        if (!taskTitles.includes(t.task)) taskTitles.push(t.task);
      }
    }
    const assignmentByTitle = new Map<string, number>();
    const usedCodes = new Set<string>();
    for (let i = 0; i < taskTitles.length; i++) {
      const title = taskTitles[i];
      let code = slugCode(title, `tugas-${i + 1}`);
      let suffix = 2;
      while (usedCodes.has(code)) code = `${slugCode(title, `tugas-${i + 1}`)}-${suffix++}`.slice(0, 30);
      usedCodes.add(code);
      await tx
        .insert(assignments)
        .values({
          code,
          subjectId: mapel.id,
          teacherId: user.id,
          periodId: periode.id,
          classId: kelas.id,
          title,
          maxScore: "100",
        })
        .onConflictDoNothing();
      const [row] = await tx
        .select()
        .from(assignments)
        .where(
          and(
            eq(assignments.classId, kelas.id),
            eq(assignments.periodId, periode.id),
            eq(assignments.code, code),
          ),
        );
      if (row) assignmentByTitle.set(title, row.id);
    }

    // Siswa: upsert per NIS, riwayat kelas ikut diperbarui bila pindah kelas.
    let created = 0;
    let updated = 0;
    for (const s of input.students) {
      const nis = nisFor(s);
      const [existing] = await tx.select().from(students).where(eq(students.nis, nis));
      const moved = !!existing && existing.classId !== kelas.id;
      let studentId: number;
      if (!existing) {
        const [row] = await tx
          .insert(students)
          .values({
            nis,
            name: s.name,
            gender: s.gender ?? null,
            classId: kelas.id,
          })
          .returning();
        studentId = row.id;
        created++;
      } else {
        await tx
          .update(students)
          .set({ name: s.name, gender: s.gender ?? null, classId: kelas.id })
          .where(eq(students.id, existing.id));
        studentId = existing.id;
        updated++;
      }
      if (!existing || moved) {
        await tx
          .update(studentClassHistory)
          .set({ endDate: today() })
          .where(
            and(
              eq(studentClassHistory.studentId, studentId),
              isNull(studentClassHistory.endDate),
            ),
          );
        await tx.insert(studentClassHistory).values({
          studentId,
          classId: kelas.id,
          startDate: today(),
        });
      }

      // Nilai per tugas: import ulang menimpa nilai lama (upsert).
      for (const t of s.tasks) {
        const assignmentId = assignmentByTitle.get(t.task);
        if (!assignmentId) continue;
        await tx
          .insert(assignmentScores)
          .values({
            assignmentId,
            studentId,
            importBatchId: batch.id,
            score: t.score == null ? null : String(t.score),
            submissionStatus: toSubmissionStatus(t.status),
          })
          .onConflictDoUpdate({
            target: [assignmentScores.assignmentId, assignmentScores.studentId],
            set: {
              score: t.score == null ? null : String(t.score),
              submissionStatus: toSubmissionStatus(t.status),
              importBatchId: batch.id,
            },
          });
      }
    }

    await tx
      .update(importBatches)
      .set({
        status: input.skipped.length ? "partial" : "completed",
        successRows: input.students.length,
        finishedAt: new Date(),
      })
      .where(eq(importBatches.id, batch.id));

    if (classIsNew) {
      await writeAudit(tx, {
        userId: user.id,
        action: "create",
        entity: "classes",
        entityId: kelas.id,
        newValue: kelas,
      });
    }
    await writeAudit(tx, {
      userId: user.id,
      action: "create",
      entity: "import_batches",
      entityId: batch.id,
      newValue: {
        classId: kelas.id,
        fileName: batch.fileName,
        students: input.students.length,
        assignments: taskTitles.length,
      },
    });

    return {
      class: kelas,
      subject: mapel,
      period: periode,
      importBatchId: batch.id,
      studentsCreated: created,
      studentsUpdated: updated,
      assignmentsCreated: taskTitles.length,
      skipped: input.skipped,
    };
  });
}
