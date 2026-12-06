import {
  and,
  asc,
  classes,
  count,
  db,
  desc,
  eq,
  mlResults,
  mlRuns,
  periods,
  students,
} from "@skillence/db";
import type {
  createMlRunSchema,
  mlLatestQuerySchema,
  mlRunListQuerySchema,
} from "@skillence/validators";
import type { z } from "zod";
import { accessibleClassIds } from "../../lib/access";
import { writeAudit } from "../../lib/audit";
import { badRequest, forbidden, notFound } from "../../lib/http";
import type { AuthUser } from "../../types";
import { type MlPayload, runSkillence } from "./runner";

type CreateInput = z.infer<typeof createMlRunSchema>;
type ListQuery = z.infer<typeof mlRunListQuerySchema>;
type LatestQuery = z.infer<typeof mlLatestQuerySchema>;

const FEATURE_LABELS: Record<string, string> = {
  assignment_avg: "Tugas",
  grade_avg: "Nilai",
  skill_avg: "Keterampilan",
  competency_avg: "Kompetensi",
  attendance_rate: "Kehadiran",
  attitude_avg: "Sikap",
  participation_avg: "Partisipasi",
};

export function featureLabel(key: string) {
  return FEATURE_LABELS[key] ?? key;
}

async function assertAccess(user: AuthUser, classId?: number | null) {
  if (!classId) return;
  const allowed = await accessibleClassIds(user);
  if (allowed && !allowed.includes(classId)) {
    throw forbidden("Anda tidak mengajar kelas ini");
  }
  const [cls] = await db.select().from(classes).where(eq(classes.id, classId));
  if (!cls) throw notFound("Kelas");
}

function clusterSummariesFromPayload(payload: MlPayload) {
  return payload.clusters.map((c) => ({
    ...c,
    featureMeans: Object.fromEntries(Object.entries(c.featureMeans).map(([k, v]) => [k, v])),
  }));
}

export async function createMlRun(user: AuthUser, input: CreateInput) {
  const [period] = await db.select().from(periods).where(eq(periods.id, input.periodId));
  if (!period) throw notFound("Periode");
  await assertAccess(user, input.classId ?? null);

  const [run] = await db
    .insert(mlRuns)
    .values({
      periodId: input.periodId,
      classId: input.classId ?? null,
      teacherId: user.id,
      algorithm: "K-Means",
      modelVersion: "v1",
      runStatus: "processing",
      params: {
        features: [
          "assignment_avg",
          "grade_avg",
          "skill_avg",
          "competency_avg",
          "attendance_rate",
          "attitude_avg",
          "participation_avg",
        ],
        // null = otomatis: Python memilih k terbaik (2-5). Disinkronkan dengan payload di bawah.
        n_clusters: input.nClusters ?? null,
        random_state: 42,
      },
      metrics: null,
    })
    .returning();

  try {
    const payload = await runSkillence({
      periodId: input.periodId,
      classId: input.classId ?? null,
      nClusters: input.nClusters ?? null,
    });
    if (payload.studentCount < 3) {
      throw new Error("Minimal 3 siswa yang memiliki data untuk dikelompokkan.");
    }
    await db.transaction(async (tx) => {
      await tx.insert(mlResults).values(
        payload.results.map((r) => ({
          runId: run.id,
          studentId: r.studentId,
          cluster: r.cluster,
          analysisResult: r.analysisResult,
        })),
      );
      await tx
        .update(mlRuns)
        .set({
          runStatus: "completed",
          modelVersion: payload.modelVersion ?? "v1",
          params: {
            features: payload.features,
            n_clusters: payload.nClusters,
            random_state: 42,
          },
          metrics: {
            silhouette_by_k: payload.silhouetteByK,
            silhouette_score: payload.silhouetteScore,
          },
        })
        .where(eq(mlRuns.id, run.id));
      await writeAudit(tx, {
        userId: user.id,
        action: "create",
        entity: "ml_runs",
        entityId: run.id,
        newValue: {
          periodId: input.periodId,
          classId: input.classId ?? null,
          nClusters: payload.nClusters,
          studentCount: payload.studentCount,
        },
      });
    });
    return {
      id: run.id,
      periodId: input.periodId,
      classId: input.classId ?? null,
      algorithm: "K-Means",
      modelVersion: payload.modelVersion ?? "v1",
      runStatus: "completed" as const,
      nClusters: payload.nClusters,
      studentCount: payload.studentCount,
      silhouetteByK: payload.silhouetteByK,
      silhouetteScore: payload.silhouetteScore,
      features: payload.features,
      clusters: clusterSummariesFromPayload(payload),
      results: payload.results,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Gagal menjalankan clustering";
    await db
      .update(mlRuns)
      .set({ runStatus: "failed", errorMessage: message.slice(0, 500) })
      .where(eq(mlRuns.id, run.id));
    throw badRequest(message);
  }
}

export async function listMlRuns(user: AuthUser, q: ListQuery) {
  const allowed = await accessibleClassIds(user);
  if (allowed && allowed.length === 0)
    return { data: [], meta: { page: q.page, limit: q.limit, total: 0 } };
  const conditions = [];
  // Guru hanya melihat run miliknya atau run kelas yang diajar — difilter di bawah.
  if (q.periodId) conditions.push(eq(mlRuns.periodId, q.periodId));
  if (q.classId) {
    await assertAccess(user, q.classId);
    conditions.push(eq(mlRuns.classId, q.classId));
  }
  if (q.status) conditions.push(eq(mlRuns.runStatus, q.status));
  const where = conditions.length ? and(...conditions) : undefined;
  const [rows, totals] = await Promise.all([
    db
      .select()
      .from(mlRuns)
      .where(where)
      .orderBy(desc(mlRuns.createdAt))
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    db.select({ total: count() }).from(mlRuns).where(where),
  ]);
  // Filter akses guru di level aplikasi agar tidak membocorkan run kelas lain.
  const visible =
    user.role === "admin"
      ? rows
      : rows.filter(
          (r) => r.teacherId === user.id || (r.classId !== null && allowed?.includes(r.classId)),
        );
  const withCounts = await Promise.all(
    visible.map(async (r) => {
      const [c] = await db
        .select({ total: count() })
        .from(mlResults)
        .where(eq(mlResults.runId, r.id));
      return { ...r, studentCount: c?.total ?? 0 };
    }),
  );
  return { data: withCounts, meta: { page: q.page, limit: q.limit, total: totals[0]?.total ?? 0 } };
}

export async function getMlRun(user: AuthUser, id: number) {
  const [run] = await db.select().from(mlRuns).where(eq(mlRuns.id, id));
  if (!run) throw notFound("Hasil analisis");
  if (user.role !== "admin") {
    const allowed = await accessibleClassIds(user);
    const own = run.teacherId === user.id;
    const classOk = run.classId !== null && allowed?.includes(run.classId);
    if (!own && !classOk) throw forbidden("Anda tidak memiliki akses ke hasil analisis ini");
  }
  const results = await db
    .select({
      id: mlResults.id,
      runId: mlResults.runId,
      studentId: mlResults.studentId,
      cluster: mlResults.cluster,
      analysisResult: mlResults.analysisResult,
      nis: students.nis,
      name: students.name,
      classId: students.classId,
    })
    .from(mlResults)
    .leftJoin(students, eq(mlResults.studentId, students.id))
    .where(eq(mlResults.runId, id))
    .orderBy(asc(mlResults.cluster), asc(students.name));
  const params = (run.params ?? {}) as { features?: string[]; n_clusters?: number };
  const metrics = (run.metrics ?? {}) as {
    silhouette_by_k?: Record<string, number>;
    silhouette_score?: number;
  };
  const features = params.features ?? [];
  const byCluster = new Map<
    number,
    { count: number; sums: Record<string, number>; n: Record<string, number> }
  >();
  for (const r of results) {
    const c = r.cluster ?? 0;
    if (!byCluster.has(c)) byCluster.set(c, { count: 0, sums: {}, n: {} });
    const entry = byCluster.get(c);
    if (!entry) continue;
    entry.count += 1;
    const analysis = (r.analysisResult ?? {}) as Record<string, number>;
    for (const f of features) {
      const v = analysis[f];
      if (typeof v === "number") {
        entry.sums[f] = (entry.sums[f] ?? 0) + v;
        entry.n[f] = (entry.n[f] ?? 0) + 1;
      }
    }
  }
  const clusters = [...byCluster.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([cluster, entry]) => {
      const featureMeans: Record<string, number | null> = {};
      for (const f of features) {
        featureMeans[f] = entry.n[f] ? Math.round((entry.sums[f] / entry.n[f]) * 100) / 100 : null;
      }
      const avg =
        features.length > 0
          ? Math.round(
              (Object.values(featureMeans)
                .filter((v): v is number => typeof v === "number")
                .reduce((a, b) => a + b, 0) /
                features.length) *
                100,
            ) / 100
          : null;
      return { cluster, count: entry.count, avg, featureMeans };
    });
  return {
    ...run,
    nClusters: params.n_clusters ?? clusters.length,
    features,
    silhouetteByK: metrics.silhouette_by_k ?? {},
    silhouetteScore: metrics.silhouette_score ?? null,
    clusters,
    studentCount: results.length,
    results: results.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      nis: r.nis,
      name: r.name,
      classId: r.classId,
      cluster: r.cluster,
      analysisResult: r.analysisResult,
    })),
  };
}

export async function getLatestMlRun(user: AuthUser, q: LatestQuery) {
  await assertAccess(user, q.classId ?? null);
  // Jika classId tidak diisi, cari run terbaru untuk periode itu (kelas apapun yang diizinkan).
  const where = q.classId
    ? and(
        eq(mlRuns.periodId, q.periodId),
        eq(mlRuns.runStatus, "completed"),
        eq(mlRuns.classId, q.classId),
      )
    : and(eq(mlRuns.periodId, q.periodId), eq(mlRuns.runStatus, "completed"));
  const [run] = await db
    .select()
    .from(mlRuns)
    .where(where)
    .orderBy(desc(mlRuns.createdAt))
    .limit(1);
  if (!run) throw notFound("Hasil analisis terbaru");
  return getMlRun(user, run.id);
}

export async function getMlSummary(user: AuthUser, q: LatestQuery) {
  try {
    const latest = await getLatestMlRun(user, q);
    return {
      hasRun: true,
      runId: latest.id,
      periodId: latest.periodId,
      classId: latest.classId,
      nClusters: latest.nClusters,
      studentCount: latest.studentCount,
      silhouetteScore: latest.silhouetteScore,
      clusters: latest.clusters,
      createdAt: latest.createdAt,
    };
  } catch {
    return {
      hasRun: false,
      runId: null,
      periodId: q.periodId,
      classId: q.classId ?? null,
      nClusters: 0,
      studentCount: 0,
      silhouetteScore: null,
      clusters: [],
      createdAt: null,
    };
  }
}
