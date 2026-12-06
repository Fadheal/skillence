# SKILLENCE Backend

Student Skill, Competency & Learning Analytics System.
Stack: Bun, Hono, PostgreSQL, Drizzle ORM, Zod, Turborepo.

## Struktur

```
apps/api              API Hono (auth, teachers, classes, subjects, periods, students)
packages/db           Schema Drizzle (24 tabel), migrasi, seed
packages/validators   Schema Zod bersama (API dan nanti frontend)
services/             Tempat service ML Python (belum dibuat)
```

## Setup

1. Pasang PostgreSQL (atau jalankan `docker compose up -d`) lalu buat database `skillence`.
   Pakai database kosong. Jangan jalankan `skillence_database.sql` lama, karena schema sudah
   dipindah ke Drizzle dan ada perbaikan.
2. Salin `.env.example` menjadi `.env`, lalu isi `DATABASE_URL` dan `JWT_SECRET`.
3. Jalankan dari folder root:

```powershell
bun install
bun run db:generate   # membuat file migrasi di packages/db/drizzle
bun run db:migrate    # menerapkan migrasi ke database
bun run db:seed       # data contoh: admin, guru, kelas, 10 siswa
bun run dev           # API di http://localhost:3001
```

Alternatif cepat saat development: `bun run db:push` menggantikan generate + migrate.

## Coba API

```powershell
curl http://localhost:3001/health

curl -X POST http://localhost:3001/auth/login -H "Content-Type: application/json" `
  -d '{\"email\":\"admin@skillence.local\",\"password\":\"admin12345\"}'
```

Pakai `token` dari respons sebagai header `Authorization: Bearer <token>`.

| Endpoint | Akses |
|---|---|
| `POST /auth/register` | publik, selalu membuat akun **guru** |
| `POST /auth/login` | publik |
| `GET /auth/me`, `POST /auth/change-password` | login |
| `GET /classes`, `/subjects`, `/periods` | semua user |
| `POST/PATCH/DELETE` pada classes, subjects, periods, students | admin |
| `/teachers` (CRUD) | admin |
| `GET /students`, `/students/:id`, `/students/:id/class-history` | admin: semua; guru: hanya kelas yang diajar (`teaching_assignments`) |

Daftar siswa mendukung `?search=&classId=&page=&limit=`.

## Akun dan role

Seed membuat dua akun:

| Role | Email | Password |
|---|---|---|
| admin | `admin@skillence.local` | `admin12345` |
| guru (teacher) | `guru@skillence.local` | `guru12345` |

Ubah lewat `SEED_*` di `.env`, dan ganti password setelah login pertama.

Register publik (`POST /auth/register`) hanya membuat role `teacher`; field `role` diabaikan.
Akun admin baru hanya bisa dibuat lewat seed atau oleh admin di `POST /teachers`.
Guru yang baru register belum punya kelas sampai admin menambahkan `teaching_assignments`.
Login dan register dibatasi 10 percobaan per 15 menit per IP.

```powershell
curl -X POST http://localhost:3001/auth/register -H "Content-Type: application/json" `
  -d '{\"name\":\"Budi\",\"email\":\"budi@sekolah.id\",\"password\":\"rahasia123\",\"confirmPassword\":\"rahasia123\"}'
```

## Perubahan dari SQL awal

Role guru/admin, `teaching_assignments`, `student_class_history`, `audit_logs`, kolom `code` pada
`assignments`, prioritas dan indikator pada `early_alerts`, `review_status` pada
`recommendations`, `params`/`metrics`/`class_id` pada `ml_runs`, enum `grade_type`, dan UNIQUE
pada `skills`.

## Yang belum ada

Modul tugas dan input nilai, import Excel/CSV, monitoring kehadiran dan sikap, Student
Development Profile, service ML (K-Means), Early Warning, rekomendasi, reports, dan frontend.
