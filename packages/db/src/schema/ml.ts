import { index, integer, jsonb, pgTable, text, timestamp, unique, varchar } from "drizzle-orm/pg-core";
import { createdAt, pk, ref } from "./_helpers";
import {
  alertPriority,
  alertStatus,
  followUpStatus,
  reviewStatus,
  runStatus,
} from "./enums";
import { classes, periods, students, teachers } from "./master";

export const mlRuns = pgTable("ml_runs", {
  id: pk(),
  periodId: ref("period_id", () => periods.id).notNull(),
  classId: ref("class_id", () => classes.id, "set null"),
  teacherId: ref("teacher_id", () => teachers.id, "set null"),
  algorithm: varchar("algorithm", { length: 100 }).notNull(),
  modelVersion: varchar("model_version", { length: 50 }),
  runStatus: runStatus("run_status").notNull().default("queued"),
  params: jsonb("params"), // fitur, jumlah k, scaler
  metrics: jsonb("metrics"), // silhouette score per k
  errorMessage: text("error_message"),
  createdAt: createdAt(),
});

export const mlResults = pgTable(
  "ml_results",
  {
    id: pk(),
    runId: ref("run_id", () => mlRuns.id, "cascade").notNull(),
    studentId: ref("student_id", () => students.id).notNull(),
    cluster: integer("cluster"),
    analysisResult: jsonb("analysis_result"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("ml_results_run_student_uq").on(t.runId, t.studentId),
    index("idx_ml_results_student").on(t.studentId),
  ],
);

export const earlyAlerts = pgTable(
  "early_alerts",
  {
    id: pk(),
    studentId: ref("student_id", () => students.id).notNull(),
    runId: ref("run_id", () => mlRuns.id, "set null"),
    ruleCode: varchar("rule_code", { length: 50 }).notNull(),
    priority: alertPriority("priority").notNull().default("sedang"),
    indicators: jsonb("indicators"),
    alertReason: text("alert_reason").notNull(),
    status: alertStatus("status").notNull().default("baru"),
    reviewedBy: ref("reviewed_by", () => teachers.id, "set null"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("idx_early_alerts_student_status").on(t.studentId, t.status)],
);

export const recommendations = pgTable("recommendations", {
  id: pk(),
  studentId: ref("student_id", () => students.id).notNull(),
  alertId: ref("alert_id", () => earlyAlerts.id, "set null"),
  recommendation: text("recommendation").notNull(),
  reason: text("reason"),
  reviewStatus: reviewStatus("review_status").notNull().default("diusulkan"),
  teacherFeedback: text("teacher_feedback"),
  followUpStatus: followUpStatus("follow_up_status").notNull().default("belum_dilakukan"),
  createdAt: createdAt(),
});
