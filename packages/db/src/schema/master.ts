import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  pgTable,
  smallint,
  text,
  unique,
  varchar,
} from "drizzle-orm/pg-core";
import { createdAt, pk, ref } from "./_helpers";
import { gender, userRole } from "./enums";

export const classes = pgTable(
  "classes",
  {
    id: pk(),
    className: varchar("class_name", { length: 50 }).notNull(),
    major: varchar("major", { length: 100 }),
    gradeLevel: smallint("grade_level").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("classes_name_grade_uq").on(t.className, t.gradeLevel),
    check("classes_grade_level_ck", sql`${t.gradeLevel} BETWEEN 10 AND 12`),
  ],
);

export const teachers = pgTable("teachers", {
  id: pk(),
  name: varchar("name", { length: 150 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: userRole("role").notNull().default("teacher"),
  createdAt: createdAt(),
});

export const subjects = pgTable("subjects", {
  id: pk(),
  subjectName: varchar("subject_name", { length: 150 }).notNull().unique(),
  createdAt: createdAt(),
});

export const periods = pgTable(
  "periods",
  {
    id: pk(),
    periodName: varchar("period_name", { length: 50 }).notNull(),
    academicYear: varchar("academic_year", { length: 20 }).notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("periods_name_year_uq").on(t.periodName, t.academicYear),
    check("periods_date_range_ck", sql`${t.endDate} >= ${t.startDate}`),
  ],
);

export const students = pgTable(
  "students",
  {
    id: pk(),
    nis: varchar("nis", { length: 40 }).notNull().unique(),
    name: varchar("name", { length: 150 }).notNull(),
    gender: gender("gender"),
    classId: ref("class_id", () => classes.id),
    createdAt: createdAt(),
  },
  (t) => [index("idx_students_class_id").on(t.classId)],
);

/** Penugasan mengajar: dasar pembatasan akses guru ke data kelas dan mapel. */
export const teachingAssignments = pgTable(
  "teaching_assignments",
  {
    id: pk(),
    teacherId: ref("teacher_id", () => teachers.id, "cascade").notNull(),
    classId: ref("class_id", () => classes.id, "cascade").notNull(),
    subjectId: ref("subject_id", () => subjects.id, "cascade").notNull(),
    periodId: ref("period_id", () => periods.id, "cascade").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("teaching_assignments_uq").on(t.teacherId, t.classId, t.subjectId, t.periodId),
    index("idx_teaching_assignments_teacher").on(t.teacherId),
  ],
);

/** Riwayat perpindahan kelas. Baris dengan endDate NULL adalah kelas saat ini. */
export const studentClassHistory = pgTable(
  "student_class_history",
  {
    id: pk(),
    studentId: ref("student_id", () => students.id, "cascade").notNull(),
    classId: ref("class_id", () => classes.id).notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }),
    createdAt: createdAt(),
  },
  (t) => [index("idx_student_class_history_student").on(t.studentId)],
);
