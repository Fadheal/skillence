import { z } from "zod";

export const roleSchema = z.enum(["admin", "teacher"]);
export type Role = z.infer<typeof roleSchema>;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD");

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });

// ---------- Auth ----------
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});
// Register publik hanya membuat akun guru. Role sengaja tidak ada di schema ini.
export const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Nama wajib diisi").max(150),
    email: z.string().trim().toLowerCase().email().max(255),
    password: z
      .string()
      .min(8, "Password minimal 8 karakter")
      .max(72, "Password maksimal 72 karakter"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Konfirmasi password tidak cocok",
    path: ["confirmPassword"],
  });
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, "Password baru minimal 8 karakter"),
});

// ---------- Teachers ----------
export const createTeacherSchema = z.object({
  name: z.string().trim().min(1).max(150),
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(8, "Password minimal 8 karakter"),
  role: roleSchema.default("teacher"),
});
export const updateTeacherSchema = createTeacherSchema.partial();

// ---------- Classes ----------
export const createClassSchema = z.object({
  className: z.string().trim().min(1).max(50),
  major: z.string().trim().max(100).nullish(),
  gradeLevel: z.number().int().min(10).max(12),
});
export const updateClassSchema = createClassSchema.partial();

// ---------- Subjects ----------
export const createSubjectSchema = z.object({
  subjectName: z.string().trim().min(1).max(150),
});
export const updateSubjectSchema = createSubjectSchema.partial();

// ---------- Periods ----------
const periodBase = z.object({
  periodName: z.string().trim().min(1).max(50),
  academicYear: z.string().trim().min(1).max(20),
  startDate: isoDate,
  endDate: isoDate,
});
export const createPeriodSchema = periodBase.refine((v) => v.endDate >= v.startDate, {
  message: "Tanggal selesai tidak boleh sebelum tanggal mulai",
  path: ["endDate"],
});
export const updatePeriodSchema = periodBase.partial();

// ---------- Students ----------
export const genderSchema = z.enum(["Laki-laki", "Perempuan"]);
export const createStudentSchema = z.object({
  nis: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(150),
  gender: genderSchema.nullish(),
  classId: z.number().int().positive().nullish(),
});
export const updateStudentSchema = createStudentSchema.partial();
// ---------- Import kelas + siswa + tugas (dari dialog Tambah Kelas) ----------
// Satu request import menyimpan: kelas, siswa (upsert per NIS), penugasan
// mengajar guru, satu assignment per judul tugas, dan satu
// assignment_scores per siswa per tugas, plus satu import_batches.
export const importTaskSchema = z.object({
  task: z.string().trim().min(1).max(200),
  score: z.number().min(0).max(100).nullish(),
  status: z.enum(["scored", "submitted", "missing", "unclear"]),
});
export const importStudentSchema = z.object({
  nis: z.string().trim().max(40).nullish(),
  name: z.string().trim().min(1).max(150),
  gender: genderSchema.nullish(),
  tasks: z.array(importTaskSchema).default([]),
});
export const importClassSchema = z.object({
  className: z.string().trim().min(1).max(50),
  major: z.string().trim().max(100).nullish(),
  gradeLevel: z.number().int().min(10).max(12).optional(),
  subjectName: z.string().trim().min(1).max(150),
  periodName: z.string().trim().min(1).max(50),
  academicYear: z.string().trim().min(1).max(20),
  fileName: z.string().trim().min(1).max(255).optional(),
  students: z.array(importStudentSchema).min(1).max(1000),
  skipped: z.array(z.object({ row: z.number().int(), reason: z.string() })).default([]),
});
export const studentListQuerySchema = z.object({
  search: z.string().trim().optional(),
  classId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ---------- Grades ----------
export const gradeTypeSchema = z.enum(["UH", "UTS", "UAS", "Praktik", "Proyek"]);
export type GradeType = z.infer<typeof gradeTypeSchema>;
export const gradeListQuerySchema = z.object({
  search: z.string().trim().optional(),
  classId: z.coerce.number().int().positive().optional(),
  subjectId: z.coerce.number().int().positive().optional(),
  periodId: z.coerce.number().int().positive().optional(),
  studentId: z.coerce.number().int().positive().optional(),
  gradeType: gradeTypeSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
// ---------- Nilai Tugas (pivot dari assignment_scores) ----------
// Satu kolom per tugas di XLSX, judul kolom = nama tugas. Tidak ada agregasi:
// tiap tugas tetap punya skornya sendiri per siswa.
export const taskScoresQuerySchema = z.object({
  search: z.string().trim().optional(),
  classId: z.coerce.number().int().positive(),
  subjectId: z.coerce.number().int().positive(),
  periodId: z.coerce.number().int().positive(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(100),
});
export const createGradeSchema = z.object({
  studentId: z.number().int().positive(),
  subjectId: z.number().int().positive(),
  periodId: z.number().int().positive(),
  gradeType: gradeTypeSchema,
  score: z.number().min(0).max(100),
});
export const upsertGradesSchema = z.object({
  grades: z.array(createGradeSchema).min(1).max(1000),
});
export const updateGradeSchema = createGradeSchema.partial();
// ---------- Input Nilai Tugas (grid per-tugas) ----------
// Satu sel = satu tugas satu siswa. score null + status menjelaskan sel kosong:
// submitted -> "v", unclear -> "?", missing -> "-".
export const taskScoreInputSchema = z.object({
  studentId: z.number().int().positive(),
  assignmentId: z.number().int().positive(),
  score: z.number().min(0).max(100).nullish(),
  status: z.enum(["scored", "submitted", "missing", "unclear"]),
});
export const upsertTaskScoresSchema = z.object({
  classId: z.number().int().positive(),
  subjectId: z.number().int().positive(),
  periodId: z.number().int().positive(),
  scores: z.array(taskScoreInputSchema).min(1).max(10000),
});
export const createTaskSchema = z.object({
  classId: z.number().int().positive(),
  subjectId: z.number().int().positive(),
  periodId: z.number().int().positive(),
  title: z.string().trim().min(1).max(200),
});

// ---------- Machine Learning (K-Means via skillence.py) ----------
// API memanggil skillence.py --json lalu menyimpan hasilnya ke ml_runs + ml_results.
// Jumlah kelompok OTOMATIS: nClusters kosong = sistem mencoba k=2-5 dan memilih
// yang pengelompokannya paling jelas terpisah. Nilai manual (kalau ada) dibatasi 2-5.
export const createMlRunSchema = z.object({
  periodId: z.number().int().positive(),
  classId: z.number().int().positive().nullish(),
  nClusters: z.number().int().min(2).max(5).nullish(),
});
export const mlRunListQuerySchema = z.object({
  periodId: z.coerce.number().int().positive().optional(),
  classId: z.coerce.number().int().positive().optional(),
  status: z.enum(["queued", "processing", "completed", "failed"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export const mlLatestQuerySchema = z.object({
  periodId: z.coerce.number().int().positive(),
  classId: z.coerce.number().int().positive().optional(),
});
