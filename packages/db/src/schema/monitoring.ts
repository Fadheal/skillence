import { sql } from "drizzle-orm";
import { check, date, index, numeric, pgTable, text, unique, varchar } from "drizzle-orm/pg-core";
import { createdAt, pk, ref } from "./_helpers";
import { attendanceStatus } from "./enums";
import { importBatches } from "./imports";
import { periods, students } from "./master";

export const attendance = pgTable(
  "attendance",
  {
    id: pk(),
    studentId: ref("student_id", () => students.id).notNull(),
    periodId: ref("period_id", () => periods.id).notNull(),
    importBatchId: ref("import_batch_id", () => importBatches.id, "set null"),
    attendanceDate: date("attendance_date", { mode: "string" }).notNull(),
    status: attendanceStatus("status").notNull(),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("attendance_student_date_uq").on(t.studentId, t.attendanceDate),
    index("idx_attendance_student_date").on(t.studentId, t.attendanceDate),
  ],
);

const rating = (name: string) => numeric(name, { precision: 5, scale: 2 });

export const attitudes = pgTable(
  "attitudes",
  {
    id: pk(),
    studentId: ref("student_id", () => students.id).notNull(),
    periodId: ref("period_id", () => periods.id).notNull(),
    importBatchId: ref("import_batch_id", () => importBatches.id, "set null"),
    discipline: rating("discipline"),
    responsibility: rating("responsibility"),
    teamwork: rating("teamwork"),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("attitudes_student_period_uq").on(t.studentId, t.periodId),
    check("attitudes_discipline_ck", sql`${t.discipline} IS NULL OR ${t.discipline} BETWEEN 0 AND 100`),
    check(
      "attitudes_responsibility_ck",
      sql`${t.responsibility} IS NULL OR ${t.responsibility} BETWEEN 0 AND 100`,
    ),
    check("attitudes_teamwork_ck", sql`${t.teamwork} IS NULL OR ${t.teamwork} BETWEEN 0 AND 100`),
  ],
);

export const participations = pgTable(
  "participations",
  {
    id: pk(),
    studentId: ref("student_id", () => students.id).notNull(),
    periodId: ref("period_id", () => periods.id).notNull(),
    importBatchId: ref("import_batch_id", () => importBatches.id, "set null"),
    participationType: varchar("participation_type", { length: 100 }).notNull(),
    score: numeric("score", { precision: 7, scale: 2 }),
    participationDate: date("participation_date", { mode: "string" }).notNull(),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [
    check("participations_score_ck", sql`${t.score} IS NULL OR ${t.score} BETWEEN 0 AND 100`),
    index("idx_participations_student_period").on(t.studentId, t.periodId),
  ],
);
