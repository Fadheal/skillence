import { sql } from "drizzle-orm";
import {
  check,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/pg-core";
import { createdAt, pk, ref } from "./_helpers";
import { achievementStatus, gradeType, submissionStatus } from "./enums";
import { importBatches } from "./imports";
import { classes, periods, students, subjects, teachers } from "./master";

const score = (name: string) => numeric(name, { precision: 7, scale: 2 });

export const assignments = pgTable(
  "assignments",
  {
    id: pk(),
    code: varchar("code", { length: 30 }).notNull(), // dipakai saat validasi import Excel
    subjectId: ref("subject_id", () => subjects.id).notNull(),
    teacherId: ref("teacher_id", () => teachers.id).notNull(),
    periodId: ref("period_id", () => periods.id).notNull(),
    classId: ref("class_id", () => classes.id).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description"),
    maxScore: score("max_score").notNull().default("100"),
    deadline: timestamp("deadline", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("assignments_class_period_code_uq").on(t.classId, t.periodId, t.code),
    check("assignments_max_score_ck", sql`${t.maxScore} > 0`),
    index("idx_assignments_class_period").on(t.classId, t.periodId),
  ],
);

export const assignmentScores = pgTable(
  "assignment_scores",
  {
    id: pk(),
    assignmentId: ref("assignment_id", () => assignments.id, "cascade").notNull(),
    studentId: ref("student_id", () => students.id).notNull(),
    importBatchId: ref("import_batch_id", () => importBatches.id, "set null"),
    score: score("score"),
    feedback: text("feedback"),
    submissionStatus: submissionStatus("submission_status").notNull().default("belum_dikumpulkan"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    gradedAt: timestamp("graded_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("assignment_scores_uq").on(t.assignmentId, t.studentId),
    check("assignment_scores_score_ck", sql`${t.score} IS NULL OR ${t.score} >= 0`),
    index("idx_assignment_scores_student").on(t.studentId),
    index("idx_assignment_scores_assignment").on(t.assignmentId),
  ],
);

export const grades = pgTable(
  "grades",
  {
    id: pk(),
    studentId: ref("student_id", () => students.id).notNull(),
    subjectId: ref("subject_id", () => subjects.id).notNull(),
    periodId: ref("period_id", () => periods.id).notNull(),
    importBatchId: ref("import_batch_id", () => importBatches.id, "set null"),
    gradeType: gradeType("grade_type").notNull(),
    score: score("score").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("grades_uq").on(t.studentId, t.subjectId, t.periodId, t.gradeType),
    check("grades_score_ck", sql`${t.score} BETWEEN 0 AND 100`),
    index("idx_grades_student_period").on(t.studentId, t.periodId),
  ],
);

export const skills = pgTable(
  "skills",
  {
    id: pk(),
    studentId: ref("student_id", () => students.id).notNull(),
    periodId: ref("period_id", () => periods.id).notNull(),
    importBatchId: ref("import_batch_id", () => importBatches.id, "set null"),
    skillName: varchar("skill_name", { length: 150 }).notNull(),
    score: score("score"),
    description: text("description"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("skills_uq").on(t.studentId, t.periodId, t.skillName),
    check("skills_score_ck", sql`${t.score} IS NULL OR ${t.score} BETWEEN 0 AND 100`),
    index("idx_skills_student_period").on(t.studentId, t.periodId),
  ],
);

export const competencies = pgTable(
  "competencies",
  {
    id: pk(),
    subjectId: ref("subject_id", () => subjects.id).notNull(),
    competencyName: varchar("competency_name", { length: 200 }).notNull(),
    description: text("description"),
  },
  (t) => [unique("competencies_uq").on(t.subjectId, t.competencyName)],
);

export const competencyResults = pgTable(
  "competency_results",
  {
    id: pk(),
    studentId: ref("student_id", () => students.id).notNull(),
    competencyId: ref("competency_id", () => competencies.id).notNull(),
    periodId: ref("period_id", () => periods.id).notNull(),
    importBatchId: ref("import_batch_id", () => importBatches.id, "set null"),
    achievementStatus: achievementStatus("achievement_status").notNull(),
    score: score("score"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("competency_results_uq").on(t.studentId, t.competencyId, t.periodId),
    check("competency_results_score_ck", sql`${t.score} IS NULL OR ${t.score} BETWEEN 0 AND 100`),
    index("idx_competency_results_student_period").on(t.studentId, t.periodId),
  ],
);
