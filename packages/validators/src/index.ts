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
    password: z.string().min(8, "Password minimal 8 karakter").max(72, "Password maksimal 72 karakter"),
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
