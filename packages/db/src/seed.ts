import { db } from "./client";
import {
  classes,
  periods,
  studentClassHistory,
  students,
  subjects,
  teachers,
  teachingAssignments,
} from "./schema";
import { eq } from "drizzle-orm";

const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@skillence.local";
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "admin12345";
const teacherEmail = process.env.SEED_TEACHER_EMAIL ?? "guru@skillence.local";
const teacherPassword = process.env.SEED_TEACHER_PASSWORD ?? "guru12345";
const today = new Date().toISOString().slice(0, 10);

await db
  .insert(teachers)
  .values([
    {
      name: "Administrator",
      email: adminEmail,
      passwordHash: await Bun.password.hash(adminPassword),
      role: "admin",
    },
    {
      name: "Guru Contoh",
      email: teacherEmail,
      passwordHash: await Bun.password.hash(teacherPassword),
      role: "teacher",
    },
  ])
  .onConflictDoNothing();

await db
  .insert(classes)
  .values({ className: "X RPL 1", major: "Rekayasa Perangkat Lunak", gradeLevel: 10 })
  .onConflictDoNothing();
await db
  .insert(subjects)
  .values([{ subjectName: "Matematika" }, { subjectName: "Informatika" }])
  .onConflictDoNothing();
await db
  .insert(periods)
  .values({
    periodName: "Ganjil",
    academicYear: "2026/2027",
    startDate: "2026-07-13",
    endDate: "2026-12-19",
  })
  .onConflictDoNothing();

const [kelas] = await db.select().from(classes).where(eq(classes.className, "X RPL 1"));
const [guru] = await db.select().from(teachers).where(eq(teachers.email, teacherEmail));
const [mapel] = await db.select().from(subjects).where(eq(subjects.subjectName, "Informatika"));
const [periode] = await db.select().from(periods).where(eq(periods.periodName, "Ganjil"));

if (kelas && guru && mapel && periode) {
  await db
    .insert(teachingAssignments)
    .values({ teacherId: guru.id, classId: kelas.id, subjectId: mapel.id, periodId: periode.id })
    .onConflictDoNothing();

  const names = [
    "Andi Pratama", "Bunga Lestari", "Citra Dewi", "Dimas Saputra", "Eka Wulandari",
    "Fajar Nugroho", "Gita Permata", "Hendra Wijaya", "Intan Maharani", "Joko Santoso",
  ];
  await db
    .insert(students)
    .values(
      names.map((name, i) => ({
        nis: `2026${String(i + 1).padStart(3, "0")}`,
        name,
        gender: i % 2 === 0 ? ("Laki-laki" as const) : ("Perempuan" as const),
        classId: kelas.id,
      })),
    )
    .onConflictDoNothing();

  const inserted = await db.select().from(students).where(eq(students.classId, kelas.id));
  const withHistory = await db.select().from(studentClassHistory);
  const known = new Set(withHistory.map((h) => h.studentId));
  const missing = inserted.filter((s) => !known.has(s.id));
  if (missing.length > 0) {
    await db
      .insert(studentClassHistory)
      .values(missing.map((s) => ({ studentId: s.id, classId: kelas.id, startDate: today })));
  }
}

console.log("Seed selesai.");
console.log(`  Admin : ${adminEmail} / ${adminPassword}`);
console.log(`  Guru  : ${teacherEmail} / ${teacherPassword}`);
process.exit(0);
