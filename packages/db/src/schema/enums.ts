import { pgEnum } from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["admin", "teacher"]);
export const gender = pgEnum("gender", ["Laki-laki", "Perempuan"]);
export const importType = pgEnum("import_type", [
  "assignment_scores",
  "grades",
  "skills",
  "competency_results",
  "attendance",
  "attitudes",
  "participations",
]);
export const importStatus = pgEnum("import_status", [
  "processing",
  "completed",
  "partial",
  "failed",
]);
export const submissionStatus = pgEnum("submission_status", [
  "belum_dikumpulkan",
  "dikumpulkan",
  "terlambat",
  "tidak_dikumpulkan",
]);
export const gradeType = pgEnum("grade_type", ["UH", "UTS", "UAS", "Praktik", "Proyek"]);
export const achievementStatus = pgEnum("achievement_status", [
  "belum_tercapai",
  "mulai_berkembang",
  "tercapai",
  "sangat_baik",
]);
export const attendanceStatus = pgEnum("attendance_status", ["hadir", "izin", "sakit", "alpa"]);
export const runStatus = pgEnum("run_status", ["queued", "processing", "completed", "failed"]);
export const alertStatus = pgEnum("alert_status", ["baru", "ditinjau", "ditindaklanjuti", "ditutup"]);
export const alertPriority = pgEnum("alert_priority", ["rendah", "sedang", "tinggi"]);
export const followUpStatus = pgEnum("follow_up_status", [
  "belum_dilakukan",
  "sedang_dilakukan",
  "selesai",
]);
export const reviewStatus = pgEnum("review_status", [
  "diusulkan",
  "diterima",
  "diubah",
  "ditolak",
]);
