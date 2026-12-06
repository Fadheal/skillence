-- ============================================================
-- DATABASE SKILLENCE
-- Student Skill, Competency & Learning Analytics System
-- DBMS: PostgreSQL
-- Rancangan awal: 19 tabel
--
-- Cara pakai:
-- 1. Buat database bernama skillence melalui pgAdmin atau:
--      CREATE DATABASE skillence;
-- 2. Hubungkan/koneksi ke database skillence.
-- 3. Jalankan seluruh isi file SQL ini.
--
-- Catatan:
-- - Script ini membuat tabel di schema public.
-- - Jika tabel dengan nama yang sama sudah ada, periksa dahulu
--   sebelum menjalankan ulang script.
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. MASTER DATA
-- ------------------------------------------------------------

CREATE TABLE classes (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    class_name      VARCHAR(50) NOT NULL,
    major           VARCHAR(100),
    grade_level     SMALLINT NOT NULL CHECK (grade_level BETWEEN 10 AND 12),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (class_name, grade_level)
);

CREATE TABLE teachers (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name            VARCHAR(150) NOT NULL,
    email           VARCHAR(255) NOT NULL UNIQUE,
    password_hash   TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE subjects (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subject_name    VARCHAR(150) NOT NULL UNIQUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE periods (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    period_name     VARCHAR(50) NOT NULL,
    academic_year   VARCHAR(20) NOT NULL,
    start_date      DATE NOT NULL,
    end_date        DATE NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (end_date >= start_date),
    UNIQUE (period_name, academic_year)
);

CREATE TABLE students (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nis             VARCHAR(40) NOT NULL UNIQUE,
    name            VARCHAR(150) NOT NULL,
    gender          VARCHAR(20),
    class_id        BIGINT REFERENCES classes(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (gender IS NULL OR gender IN ('Laki-laki', 'Perempuan'))
);

-- ------------------------------------------------------------
-- 2. RIWAYAT IMPORT EXCEL / CSV
-- Dibuat sebelum tabel penilaian agar bisa direferensikan.
-- ------------------------------------------------------------

CREATE TABLE import_batches (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    teacher_id      BIGINT NOT NULL REFERENCES teachers(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    class_id        BIGINT REFERENCES classes(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    subject_id      BIGINT REFERENCES subjects(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    period_id       BIGINT REFERENCES periods(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    file_name       VARCHAR(255) NOT NULL,
    file_path       TEXT,
    import_type     VARCHAR(40) NOT NULL CHECK (
        import_type IN (
            'assignment_scores',
            'grades',
            'skills',
            'competency_results',
            'attendance',
            'attitudes',
            'participations'
        )
    ),
    status          VARCHAR(20) NOT NULL DEFAULT 'processing' CHECK (
        status IN ('processing', 'completed', 'partial', 'failed')
    ),
    total_rows      INTEGER NOT NULL DEFAULT 0 CHECK (total_rows >= 0),
    success_rows    INTEGER NOT NULL DEFAULT 0 CHECK (success_rows >= 0),
    failed_rows     INTEGER NOT NULL DEFAULT 0 CHECK (failed_rows >= 0),
    error_details   JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (success_rows + failed_rows <= total_rows)
);

-- ------------------------------------------------------------
-- 3. EVALUASI SISWA
-- ------------------------------------------------------------

CREATE TABLE assignments (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subject_id      BIGINT NOT NULL REFERENCES subjects(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    teacher_id      BIGINT NOT NULL REFERENCES teachers(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    period_id       BIGINT NOT NULL REFERENCES periods(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    class_id        BIGINT NOT NULL REFERENCES classes(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    title           VARCHAR(200) NOT NULL,
    description     TEXT,
    max_score       NUMERIC(7,2) NOT NULL DEFAULT 100 CHECK (max_score > 0),
    deadline        TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE assignment_scores (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    assignment_id       BIGINT NOT NULL REFERENCES assignments(id) ON UPDATE CASCADE ON DELETE CASCADE,
    student_id          BIGINT NOT NULL REFERENCES students(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    import_batch_id     BIGINT REFERENCES import_batches(id) ON UPDATE CASCADE ON DELETE SET NULL,
    score               NUMERIC(7,2) CHECK (score IS NULL OR score >= 0),
    feedback            TEXT,
    submission_status   VARCHAR(20) NOT NULL DEFAULT 'belum_dikumpulkan' CHECK (
        submission_status IN ('belum_dikumpulkan', 'dikumpulkan', 'terlambat', 'tidak_dikumpulkan')
    ),
    submitted_at        TIMESTAMPTZ,
    graded_at           TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (assignment_id, student_id)
);

CREATE TABLE grades (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id          BIGINT NOT NULL REFERENCES students(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    subject_id          BIGINT NOT NULL REFERENCES subjects(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    period_id           BIGINT NOT NULL REFERENCES periods(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    import_batch_id     BIGINT REFERENCES import_batches(id) ON UPDATE CASCADE ON DELETE SET NULL,
    grade_type          VARCHAR(80) NOT NULL,
    score               NUMERIC(7,2) NOT NULL CHECK (score BETWEEN 0 AND 100),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (student_id, subject_id, period_id, grade_type)
);

CREATE TABLE skills (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id          BIGINT NOT NULL REFERENCES students(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    period_id           BIGINT NOT NULL REFERENCES periods(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    import_batch_id     BIGINT REFERENCES import_batches(id) ON UPDATE CASCADE ON DELETE SET NULL,
    skill_name          VARCHAR(150) NOT NULL,
    score               NUMERIC(7,2) CHECK (score IS NULL OR score BETWEEN 0 AND 100),
    description         TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE competencies (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subject_id          BIGINT NOT NULL REFERENCES subjects(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    competency_name     VARCHAR(200) NOT NULL,
    description         TEXT,
    UNIQUE (subject_id, competency_name)
);

CREATE TABLE competency_results (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id          BIGINT NOT NULL REFERENCES students(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    competency_id       BIGINT NOT NULL REFERENCES competencies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    period_id           BIGINT NOT NULL REFERENCES periods(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    import_batch_id     BIGINT REFERENCES import_batches(id) ON UPDATE CASCADE ON DELETE SET NULL,
    achievement_status  VARCHAR(30) NOT NULL CHECK (
        achievement_status IN ('belum_tercapai', 'mulai_berkembang', 'tercapai', 'sangat_baik')
    ),
    score               NUMERIC(7,2) CHECK (score IS NULL OR score BETWEEN 0 AND 100),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (student_id, competency_id, period_id)
);

CREATE TABLE attendance (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id          BIGINT NOT NULL REFERENCES students(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    period_id           BIGINT NOT NULL REFERENCES periods(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    import_batch_id     BIGINT REFERENCES import_batches(id) ON UPDATE CASCADE ON DELETE SET NULL,
    attendance_date     DATE NOT NULL,
    status              VARCHAR(20) NOT NULL CHECK (
        status IN ('hadir', 'izin', 'sakit', 'alpa')
    ),
    notes               TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (student_id, attendance_date)
);

CREATE TABLE attitudes (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id          BIGINT NOT NULL REFERENCES students(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    period_id           BIGINT NOT NULL REFERENCES periods(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    import_batch_id     BIGINT REFERENCES import_batches(id) ON UPDATE CASCADE ON DELETE SET NULL,
    discipline          NUMERIC(5,2) CHECK (discipline IS NULL OR discipline BETWEEN 0 AND 100),
    responsibility     NUMERIC(5,2) CHECK (responsibility IS NULL OR responsibility BETWEEN 0 AND 100),
    teamwork            NUMERIC(5,2) CHECK (teamwork IS NULL OR teamwork BETWEEN 0 AND 100),
    notes               TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (student_id, period_id)
);

CREATE TABLE participations (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id          BIGINT NOT NULL REFERENCES students(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    period_id           BIGINT NOT NULL REFERENCES periods(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    import_batch_id     BIGINT REFERENCES import_batches(id) ON UPDATE CASCADE ON DELETE SET NULL,
    participation_type  VARCHAR(100) NOT NULL,
    score               NUMERIC(7,2) CHECK (score IS NULL OR score BETWEEN 0 AND 100),
    participation_date  DATE NOT NULL,
    notes               TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------
-- 4. MACHINE LEARNING
-- ------------------------------------------------------------

CREATE TABLE ml_runs (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    period_id       BIGINT NOT NULL REFERENCES periods(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    teacher_id      BIGINT REFERENCES teachers(id) ON UPDATE CASCADE ON DELETE SET NULL,
    algorithm       VARCHAR(100) NOT NULL,
    model_version   VARCHAR(50),
    run_status      VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (
        run_status IN ('queued', 'processing', 'completed', 'failed')
    ),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE ml_results (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    run_id              BIGINT NOT NULL REFERENCES ml_runs(id) ON UPDATE CASCADE ON DELETE CASCADE,
    student_id          BIGINT NOT NULL REFERENCES students(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    cluster             INTEGER,
    analysis_result     JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (run_id, student_id)
);

-- ------------------------------------------------------------
-- 5. MONITORING & REKOMENDASI
-- ------------------------------------------------------------

CREATE TABLE early_alerts (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id      BIGINT NOT NULL REFERENCES students(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    run_id          BIGINT REFERENCES ml_runs(id) ON UPDATE CASCADE ON DELETE SET NULL,
    alert_reason    TEXT NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'baru' CHECK (
        status IN ('baru', 'ditinjau', 'ditindaklanjuti', 'ditutup')
    ),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE recommendations (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id          BIGINT NOT NULL REFERENCES students(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    alert_id            BIGINT REFERENCES early_alerts(id) ON UPDATE CASCADE ON DELETE SET NULL,
    recommendation      TEXT NOT NULL,
    teacher_feedback    TEXT,
    follow_up_status    VARCHAR(25) NOT NULL DEFAULT 'belum_dilakukan' CHECK (
        follow_up_status IN ('belum_dilakukan', 'sedang_dilakukan', 'selesai')
    ),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------
-- 6. INDEX UNTUK MEMBANTU PENCARIAN DATA
-- ------------------------------------------------------------

CREATE INDEX idx_students_class_id
    ON students(class_id);

CREATE INDEX idx_assignments_class_period
    ON assignments(class_id, period_id);

CREATE INDEX idx_assignment_scores_student
    ON assignment_scores(student_id);

CREATE INDEX idx_assignment_scores_assignment
    ON assignment_scores(assignment_id);

CREATE INDEX idx_grades_student_period
    ON grades(student_id, period_id);

CREATE INDEX idx_skills_student_period
    ON skills(student_id, period_id);

CREATE INDEX idx_competency_results_student_period
    ON competency_results(student_id, period_id);

CREATE INDEX idx_attendance_student_date
    ON attendance(student_id, attendance_date);

CREATE INDEX idx_participations_student_period
    ON participations(student_id, period_id);

CREATE INDEX idx_ml_results_student
    ON ml_results(student_id);

CREATE INDEX idx_early_alerts_student_status
    ON early_alerts(student_id, status);

CREATE INDEX idx_import_batches_teacher_created
    ON import_batches(teacher_id, created_at DESC);

COMMIT;

-- ============================================================
-- SELESAI
-- Cek tabel yang berhasil dibuat dengan:
--   SELECT table_name
--   FROM information_schema.tables
--   WHERE table_schema = 'public'
--   ORDER BY table_name;
-- ============================================================
