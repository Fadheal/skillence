import { sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { createdAt, pk, ref } from "./_helpers";
import { importStatus, importType } from "./enums";
import { classes, periods, subjects, teachers } from "./master";

export const importBatches = pgTable(
  "import_batches",
  {
    id: pk(),
    teacherId: ref("teacher_id", () => teachers.id).notNull(),
    classId: ref("class_id", () => classes.id),
    subjectId: ref("subject_id", () => subjects.id),
    periodId: ref("period_id", () => periods.id),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    filePath: text("file_path"),
    importType: importType("import_type").notNull(),
    status: importStatus("status").notNull().default("processing"),
    totalRows: integer("total_rows").notNull().default(0),
    successRows: integer("success_rows").notNull().default(0),
    failedRows: integer("failed_rows").notNull().default(0),
    errorDetails: jsonb("error_details"),
    createdAt: createdAt(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    check("import_batches_rows_ck", sql`${t.successRows} + ${t.failedRows} <= ${t.totalRows}`),
    index("idx_import_batches_teacher_created").on(t.teacherId, t.createdAt.desc()),
  ],
);
