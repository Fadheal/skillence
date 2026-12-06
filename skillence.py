"""SKILLENCE — K-Means clustering siswa.

Mengelompokkan siswa per periode (opsional per kelas) dari 7 fitur:
assignment_avg, grade_avg, skill_avg, competency_avg, attendance_rate,
attitude_avg, participation_avg.

Contoh pakai:
    pip install -r requirements-ml.txt
    python skillence.py --period-id 1
    python skillence.py --period-id 1 --class-id 2 --clusters 3 --save
    python skillence.py --period-id 1 --output hasil.csv
    python skillence.py --self-test          # tanpa database
    python skillence.py --period-id 1 --json  # JSON ke stdout, dipakai API (tanpa CSV)

DATABASE_URL dibaca dari environment atau file .env di root / cwd.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd
import psycopg2
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

RANDOM_STATE = 42
MODEL_VERSION = "v1"

FEATURE_COLUMNS = [
    "assignment_avg",
    "grade_avg",
    "skill_avg",
    "competency_avg",
    "attendance_rate",
    "attitude_avg",
    "participation_avg",
]


# [STRIPPED 75 bytes]
# 1. Konfigurasi & koneksi
# [STRIPPED 75 bytes]
def load_dotenv(path: Path | None = None) -> None:
    """Muat KEY=VALUE dari .env (tanpa menimpa env yang sudah ada)."""
    candidates = [path] if path else [Path.cwd() / ".env", Path(__file__).resolve().parent / ".env"]
    for candidate in candidates:
        if candidate and candidate.is_file():
            for line in candidate.read_text(encoding="utf-8").splitlines():
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, _, value = line.partition("=")
                key = key.strip()
                value = value.strip().strip('"').strip("'")
                if key and key not in os.environ:
                    os.environ[key] = value
            return


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="SKILLENCE K-Means clustering siswa.")
    parser.add_argument("--period-id", type=int, default=None, help="ID periode (wajib, kecuali --self-test).")
    parser.add_argument("--class-id", type=int, default=None, help="Batasi ke satu kelas.")
    parser.add_argument("--clusters", type=int, default=None, dest="n_clusters", help="Jumlah kelompok k. Kosong = otomatis, sistem mencoba k=2-5 dan memilih yang paling jelas terpisah.")
    parser.add_argument("--teacher-id", type=int, default=None, help="ID guru pemilik run (untuk ml_runs).")
    parser.add_argument("--save", action="store_true", help="Simpan hasil ke ml_runs + ml_results.")
    parser.add_argument("--output", default="hasil_kmeans.csv", help="Path CSV hasil (default: hasil_kmeans.csv). Kosongkan dengan --no-csv.")
    parser.add_argument("--no-csv", action="store_true", help="Jangan tulis CSV.")
    parser.add_argument("--database-url", default=None, help="Override DATABASE_URL.")
    parser.add_argument("--self-test", action="store_true", help="Jalankan clustering pada data sintetis, tanpa database.")
    parser.add_argument("--diagnose", action="store_true", help="Tampilkan diagnosa isi database lalu keluar.")
    parser.add_argument("--json", action="store_true", dest="as_json", help="Cetak hasil sebagai JSON ke stdout (dipakai API). Log ke stderr, tanpa CSV.")
    return parser.parse_args(argv)


def connect_database(database_url: str, max_attempts: int = 3):
    last_error = None
    for attempt in range(1, max_attempts + 1):
        try:
            return psycopg2.connect(database_url, connect_timeout=15)
        except psycopg2.OperationalError as error:
            last_error = error
            print(f"Koneksi gagal (percobaan {attempt}/{max_attempts}), mencoba lagi...", file=sys.stderr)
            time.sleep(3)
    raise last_error


def read_query(conn, query, params=None):
    cursor = conn.cursor()
    try:
        cursor.execute(query, params or ())
        columns = [col[0] for col in cursor.description]
        return pd.DataFrame(cursor.fetchall(), columns=columns)
    finally:
        cursor.close()


# [STRIPPED 75 bytes]
# 2. Ambil data
# [STRIPPED 75 bytes]
def get_students(conn, class_id=None):
    query = "SELECT id AS student_id, nis, name FROM students"
    params: tuple = ()
    if class_id is not None:
        query += " WHERE class_id = %s"
        params = (class_id,)
    return read_query(conn, query + " ORDER BY id", params)


def get_assignment_features(conn, period_id):
    return read_query(conn, """
        SELECT sc.student_id,
               CAST(AVG(sc.score * 100.0 / a.max_score) AS DOUBLE PRECISION) AS assignment_avg
        FROM assignment_scores sc
        JOIN assignments a ON a.id = sc.assignment_id
        WHERE a.period_id = %s AND sc.score IS NOT NULL
        GROUP BY sc.student_id
    """, (period_id,))


def get_grade_features(conn, period_id):
    return read_query(conn, """
        SELECT student_id, CAST(AVG(score) AS DOUBLE PRECISION) AS grade_avg
        FROM grades WHERE period_id = %s GROUP BY student_id
    """, (period_id,))


def get_skill_features(conn, period_id):
    return read_query(conn, """
        SELECT student_id, CAST(AVG(score) AS DOUBLE PRECISION) AS skill_avg
        FROM skills WHERE period_id = %s AND score IS NOT NULL GROUP BY student_id
    """, (period_id,))


def get_competency_features(conn, period_id):
    return read_query(conn, """
        SELECT student_id,
               CAST(AVG(COALESCE(score, CASE achievement_status
                   WHEN 'belum_tercapai' THEN 25 WHEN 'mulai_berkembang' THEN 50
                   WHEN 'tercapai' THEN 75 WHEN 'sangat_baik' THEN 100 END))
                   AS DOUBLE PRECISION) AS competency_avg
        FROM competency_results WHERE period_id = %s GROUP BY student_id
    """, (period_id,))


def get_attendance_features(conn, period_id):
    return read_query(conn, """
        SELECT student_id,
               CAST(100.0 * SUM(CASE WHEN status = 'hadir' THEN 1 ELSE 0 END) / COUNT(*)
                   AS DOUBLE PRECISION) AS attendance_rate
        FROM attendance WHERE period_id = %s GROUP BY student_id
    """, (period_id,))


def get_attitude_features(conn, period_id):
    df = read_query(conn, """
        SELECT student_id,
               CAST(discipline AS DOUBLE PRECISION) AS discipline,
               CAST(responsibility AS DOUBLE PRECISION) AS responsibility,
               CAST(teamwork AS DOUBLE PRECISION) AS teamwork
        FROM attitudes WHERE period_id = %s
    """, (period_id,))
    if df.empty:
        return df
    df["attitude_avg"] = df[["discipline", "responsibility", "teamwork"]].mean(axis=1)
    return df[["student_id", "attitude_avg"]]


def get_participation_features(conn, period_id):
    return read_query(conn, """
        SELECT student_id, CAST(AVG(score) AS DOUBLE PRECISION) AS participation_avg
        FROM participations WHERE period_id = %s AND score IS NOT NULL GROUP BY student_id
    """, (period_id,))


def build_dataset(conn, period_id, class_id=None):
    df = get_students(conn, class_id)
    for table in [
        get_assignment_features(conn, period_id),
        get_grade_features(conn, period_id),
        get_skill_features(conn, period_id),
        get_competency_features(conn, period_id),
        get_attendance_features(conn, period_id),
        get_attitude_features(conn, period_id),
        get_participation_features(conn, period_id),
    ]:
        df = df.merge(table, on="student_id", how="left")
    # Jaga urutan kolom fitur tetap stabil untuk output / ml_runs.params.
    for col in FEATURE_COLUMNS:
        if col not in df.columns:
            df[col] = np.nan
    return df


# [STRIPPED 75 bytes]
# 3. Preprocessing
# [STRIPPED 75 bytes]
def select_features(df, id_columns=("student_id", "nis", "name")):
    X = df[[c for c in FEATURE_COLUMNS if c in df.columns]].copy()
    X = X.apply(pd.to_numeric, errors="coerce")
    return X.dropna(axis=1, how="all")


def drop_students_without_data(df, X):
    has_data = X.notna().any(axis=1)
    return df[has_data].reset_index(drop=True), X[has_data].reset_index(drop=True)


def handle_missing_values(X):
    return X.fillna(X.mean())


def scale_features(X):
    scaler = StandardScaler()
    return scaler.fit_transform(X), scaler


# [STRIPPED 75 bytes]
# 4. Model K-Means
# [STRIPPED 75 bytes]
def find_best_k_with_scores(X_scaled, k_min=2, k_max=5):
    n_samples = X_scaled.shape[0]
    k_max = min(k_max, n_samples - 1)
    if k_max < k_min:
        raise ValueError("Jumlah siswa terlalu sedikit untuk dikelompokkan.")
    scores = {}
    for k in range(k_min, k_max + 1):
        labels = KMeans(n_clusters=k, n_init=10, random_state=RANDOM_STATE).fit_predict(X_scaled)
        scores[k] = float(silhouette_score(X_scaled, labels))
    return max(scores, key=scores.get), scores


def find_best_k(X_scaled, k_min=2, k_max=5):
    best_k, scores = find_best_k_with_scores(X_scaled, k_min, k_max)
    return best_k, scores[best_k]


def train_kmeans(X_scaled, n_clusters):
    return KMeans(n_clusters=n_clusters, n_init=10, random_state=RANDOM_STATE).fit(X_scaled)


def predict_cluster(kmeans, X_scaled):
    return kmeans.predict(X_scaled)


def reorder_clusters(y_pred, X):
    """Label 0 = rata-rata fitur terendah, ..., k-1 = tertinggi."""
    mean_per_cluster = pd.Series(X.mean(axis=1).values).groupby(y_pred).mean()
    mapping = {old: new for new, old in enumerate(mean_per_cluster.sort_values().index)}
    return np.array([mapping[label] for label in y_pred])


# [STRIPPED 75 bytes]
# 5. Output
# [STRIPPED 75 bytes]
def build_result(df, X, y_pred):
    hasil = df[["student_id", "nis", "name"]].copy()
    hasil = pd.concat([hasil, X.round(2)], axis=1)
    hasil["rata_rata"] = X.mean(axis=1).round(2)
    hasil["cluster"] = y_pred
    return hasil


def save_to_database(conn, hasil, period_id, class_id=None, teacher_id=None,
                      model_version=MODEL_VERSION, params=None, metrics=None):
    """Sesuai schema Drizzle: ml_runs(period_id, class_id, teacher_id,
    algorithm, model_version, run_status, params, metrics)."""
    feature_columns = [c for c in hasil.columns if c not in ("student_id", "nis", "name", "cluster")]
    cursor = conn.cursor()
    try:
        cursor.execute("""
            INSERT INTO ml_runs (period_id, class_id, teacher_id, algorithm,
                                 model_version, run_status, params, metrics)
            VALUES (%s, %s, %s, 'K-Means', %s, 'completed',
                    CAST(%s AS JSONB), CAST(%s AS JSONB))
            RETURNING id
        """, (period_id, class_id, teacher_id, model_version,
              json.dumps(params or {}), json.dumps(metrics or {})))
        run_id = cursor.fetchone()[0]
        rows = []
        for _, row in hasil.iterrows():
            detail = {col: (None if pd.isna(row[col]) else float(row[col])) for col in feature_columns}
            rows.append((run_id, int(row["student_id"]), int(row["cluster"]), json.dumps(detail)))
        cursor.executemany("""
            INSERT INTO ml_results (run_id, student_id, cluster, analysis_result)
            VALUES (%s, %s, %s, CAST(%s AS JSONB))
        """, rows)
        conn.commit()
        return run_id
    except Exception:
        conn.rollback()
        raise
    finally:
        cursor.close()


def save_result_csv(hasil, output_path="hasil_kmeans.csv"):
    hasil.to_csv(output_path, index=False)
    return output_path


def diagnose_database(conn, period_id):
    print("\n=== DIAGNOSA DATABASE ===")
    print(f"period_id yang dipakai sekarang: {period_id}")
    try:
        students = read_query(conn, "SELECT COUNT(*) AS jumlah FROM students")
        print(f"Jumlah siswa di tabel students : {students['jumlah'][0]}")
        periods = read_query(conn, "SELECT id, period_name, academic_year FROM periods ORDER BY id")
        if periods.empty:
            print("Tabel periods KOSONG -> isi tabel periods terlebih dahulu.")
        else:
            print("\nDaftar periode (gunakan salah satu id ini di --period-id):")
            print(periods.to_string(index=False))
    except Exception as error:
        conn.rollback()
        print("Gagal membaca tabel dasar. Apakah migrasi Drizzle sudah dijalankan? (bun run db:migrate)")
        print("Detail:", error)
        return
    print("\nJumlah data penilaian per periode:")
    for table in ["assignments", "grades", "skills", "competency_results", "attendance", "attitudes", "participations"]:
        try:
            counts = read_query(conn, f"SELECT period_id, COUNT(*) AS jumlah FROM {table} GROUP BY period_id ORDER BY period_id")
            if counts.empty:
                print(f"  {table:<20}: kosong")
            else:
                detail = ", ".join(f"periode {r.period_id}: {r.jumlah} baris" for r in counts.itertuples())
                print(f"  {table:<20}: {detail}")
        except Exception as error:
            conn.rollback()
            print(f"  {table:<20}: gagal dibaca ({error})")


# [STRIPPED 75 bytes]
# 6. Orkestrasi (dipakai CLI + API)
# [STRIPPED 75 bytes]
def cluster_dataframe(df):
    """Clustering dari DataFrame yang sudah berbentuk build_dataset(). Mengembalikan dict."""
    X = select_features(df)
    df, X = drop_students_without_data(df, X)
    if len(df) == 0:
        raise ValueError("Tidak ada data penilaian siswa pada periode/kelas ini.")
    if len(df) < 3:
        raise ValueError("Minimal 3 siswa yang memiliki data untuk dikelompokkan.")
    X = handle_missing_values(X)
    X_scaled, _ = scale_features(X)
    return df, X, X_scaled


def run_kmeans_from_frame(df, n_clusters=None):
    df, X, X_scaled = cluster_dataframe(df)
    # K OTOMATIS (default): coba k = 2-5, pilih yang pengelompokannya paling jelas
    # terpisah (skor silhouette tertinggi). Label per kelompok ditentukan dari
    # urutan rata-rata (terendah -> tertinggi) di reorder_clusters, jadi label
    # tetap mudah dibaca apapun k yang terpilih: mis. k=2, 3, 4, atau 5.
    silhouette_per_k: dict[int, float] = {}
    if n_clusters is None:
        n_clusters, silhouette_per_k = find_best_k_with_scores(X_scaled)
        # Ke stderr agar stdout tetap bersih untuk --json.
        print(f"Jumlah kelompok otomatis (k) : {n_clusters}", file=sys.stderr)
        print(f"Kecocokan pengelompokan       : {silhouette_per_k[n_clusters]:.3f}", file=sys.stderr)
    elif n_clusters >= len(df):
        raise ValueError("Jumlah cluster harus lebih kecil dari jumlah siswa.")
    kmeans = train_kmeans(X_scaled, n_clusters)
    y_pred = reorder_clusters(predict_cluster(kmeans, X_scaled), X)
    if not silhouette_per_k:
        try:
            silhouette_per_k = {int(n_clusters): float(silhouette_score(X_scaled, y_pred))}
        except Exception:
            silhouette_per_k = {}
    return y_pred, build_result(df, X, y_pred), silhouette_per_k


def run_kmeans(conn, period_id, class_id=None, n_clusters=None):
    df = build_dataset(conn, period_id, class_id)
    y_pred, hasil, _ = run_kmeans_from_frame(df, n_clusters)
    return y_pred, hasil


def build_cluster_summaries(hasil, feature_columns):
    """Ringkasan per cluster: jumlah siswa + rata-rata tiap fitur. Untuk API & frontend."""
    summaries = []
    if hasil.empty:
        return summaries
    for cluster in sorted(hasil["cluster"].unique().tolist()):
        subset = hasil[hasil["cluster"] == cluster]
        feature_means = {}
        for col in feature_columns:
            if col in subset.columns:
                vals = pd.to_numeric(subset[col], errors="coerce").dropna()
                feature_means[col] = round(float(vals.mean()), 2) if len(vals) else None
        avg = float(subset["rata_rata"].mean()) if "rata_rata" in subset.columns else None
        summaries.append({
            "cluster": int(cluster),
            "count": int(len(subset)),
            "avg": round(avg, 2) if avg is not None else None,
            "featureMeans": feature_means,
        })
    return summaries


def cluster_period(conn, period_id, class_id=None, n_clusters=None):
    """Jalankan K-Means, kembalikan dict (tanpa menulis ke DB). Untuk API."""
    df = build_dataset(conn, period_id, class_id)
    y_pred, hasil, silhouette_per_k = run_kmeans_from_frame(df, n_clusters)
    features = [c for c in hasil.columns if c not in ("student_id", "nis", "name", "cluster")]
    results = [
        {"studentId": int(row["student_id"]), "nis": str(row["nis"]), "name": str(row["name"]), "cluster": int(row["cluster"]),
         "analysisResult": {c: float(row[c]) for c in features}}
        for _, row in hasil.iterrows()
    ]
    feature_columns = [c for c in features if c != "rata_rata"]
    resolved_k = int(n_clusters if n_clusters is not None else max(silhouette_per_k, key=silhouette_per_k.get)) if silhouette_per_k else int(n_clusters or hasil["cluster"].nunique())
    return {
        "algorithm": "K-Means",
        "modelVersion": MODEL_VERSION,
        "periodId": int(period_id) if period_id is not None else None,
        "classId": int(class_id) if class_id is not None else None,
        "nClusters": resolved_k,
        "features": feature_columns,
        "silhouetteByK": {str(k): v for k, v in silhouette_per_k.items()},
        "silhouetteScore": float(silhouette_per_k[resolved_k]) if resolved_k in silhouette_per_k else None,
        "studentCount": len(results),
        "clusters": build_cluster_summaries(hasil, feature_columns),
        "results": results,
    }


def self_test():
    """Data sintetis 3 kelompok yang jelas terpisah — harus menghasilkan k=3."""
    rng = np.random.default_rng(42)
    frames = []
    for i, center in enumerate([30, 60, 90]):
        n = 10
        frames.append(pd.DataFrame({
            "student_id": range(i * n + 1, (i + 1) * n + 1),
            "nis": [f"NIS{i * n + j:03d}" for j in range(n)],
            "name": [f"Siswa {i * n + j}" for j in range(n)],
            **{col: rng.normal(center, 4, n).clip(0, 100) for col in FEATURE_COLUMNS},
        }))
    df = pd.concat(frames, ignore_index=True)
    y_pred, hasil, scores = run_kmeans_from_frame(df)
    print(f"self-test: k otomatis = {max(scores, key=scores.get)}, silhouette = {scores}")
    print(hasil.head(6).to_string(index=False))
    # Kelompok terendah harus mayoritas cluster 0, tertinggi mayoritas cluster 2.
    assert max(scores, key=scores.get) == 3, f"self-test gagal: k={scores}"
    assert (hasil.iloc[:10]["cluster"] == 0).mean() >= 0.8
    assert (hasil.iloc[-10:]["cluster"] == 2).mean() >= 0.8
    print("self-test OK")
    return hasil


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    if args.self_test:
        self_test()
        return 0
    if args.period_id is None:
        print("Error: --period-id wajib diisi (atau pakai --self-test).", file=sys.stderr)
        return 2
    load_dotenv()
    database_url = args.database_url or os.environ.get("DATABASE_URL")
    if not database_url:
        print("Error: DATABASE_URL tidak ditemukan di environment / .env.", file=sys.stderr)
        return 2
    conn = connect_database(database_url)
    try:
        if args.diagnose:
            diagnose_database(conn, args.period_id)
            return 0
        # Mode JSON dipakai API: stdout hanya JSON, log ke stderr, tanpa CSV.
        if getattr(args, "as_json", False):
            try:
                payload = cluster_period(conn, args.period_id, args.class_id, args.n_clusters)
            except ValueError as error:
                print(json.dumps({"error": str(error)}, ensure_ascii=False), file=sys.stdout)
                print(f"Peringatan: {error}", file=sys.stderr)
                return 1
            run_id = None
            if args.save:
                # Simpan lewat jalur yang sama dengan CLI agar ml_runs terisi.
                _, hasil_tmp, scores_tmp = None, None, {}
                # Bangun ulang hasil dari payload untuk save_to_database.
                rows = []
                for r in payload["results"]:
                    row = {"student_id": r["studentId"], "nis": r["nis"], "name": r["name"], "cluster": r["cluster"]}
                    row.update(r["analysisResult"])
                    rows.append(row)
                hasil_tmp = pd.DataFrame(rows)
                if args.n_clusters is None:
                    scores_tmp = payload.get("silhouetteByK", {})
                params = {"features": payload["features"], "n_clusters": payload["nClusters"], "random_state": RANDOM_STATE}
                run_id = save_to_database(conn, hasil_tmp, args.period_id, args.class_id, args.teacher_id, params=params, metrics={"silhouette_by_k": scores_tmp})
                payload["runId"] = run_id
            print(json.dumps(payload, ensure_ascii=False))
            return 0
        try:
            y_pred, hasil = run_kmeans(conn, args.period_id, args.class_id, args.n_clusters)
        except ValueError as error:
            print("Peringatan:", error)
            diagnose_database(conn, args.period_id)
            return 1
        print("\ny_pred :", y_pred)
        print("\nHasil per siswa:")
        print(hasil.to_string(index=False))
        if not args.no_csv:
            path = save_result_csv(hasil, args.output)
            print(f"\nTersimpan di CSV: {path}")
        if args.save:
            # Skor untuk tiap k dihitung ulang hanya jika k tidak ditentukan user (mode otomatis).
            _, _, scores = None, None, {}
            if args.n_clusters is None:
                df = build_dataset(conn, args.period_id, args.class_id)
                _, _, X_scaled = cluster_dataframe(df)
                _, scores = find_best_k_with_scores(X_scaled)
            params = {"features": [c for c in hasil.columns if c not in ("student_id", "nis", "name", "cluster", "rata_rata")], "n_clusters": int(hasil["cluster"].nunique()), "random_state": RANDOM_STATE}
            run_id = save_to_database(conn, hasil, args.period_id, args.class_id, args.teacher_id, params=params, metrics={"silhouette_by_k": {str(k): v for k, v in scores.items()}})
            print(f"\nTersimpan di database: ml_runs.id = {run_id}")
        return 0
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
