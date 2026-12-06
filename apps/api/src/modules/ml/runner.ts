import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { env } from "../../env";

export type MlClusterSummary = {
  cluster: number;
  count: number;
  avg: number | null;
  featureMeans: Record<string, number | null>;
};

export type MlStudentResult = {
  studentId: number;
  nis: string;
  name: string;
  cluster: number;
  analysisResult: Record<string, number>;
};

export type MlPayload = {
  algorithm: string;
  modelVersion: string;
  periodId: number | null;
  classId: number | null;
  nClusters: number;
  features: string[];
  silhouetteByK: Record<string, number>;
  silhouetteScore: number | null;
  studentCount: number;
  clusters: MlClusterSummary[];
  results: MlStudentResult[];
};

function resolvePython(): string {
  if (env.ML_PYTHON) return env.ML_PYTHON;
  const root = resolve(import.meta.dir, "../../../../..");
  const candidates = [
    join(root, ".venv-ml", "bin", "python"),
    join(root, ".venv-ml", "Scripts", "python.exe"),
    join(root, ".venv", "bin", "python"),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return process.env.PYTHON ?? "python";
}

function resolveScript(): string {
  const root = resolve(import.meta.dir, "../../../../..");
  return join(root, "skillence.py");
}

export async function runSkillence(input: {
  periodId: number;
  classId?: number | null;
  nClusters?: number | null;
}): Promise<MlPayload> {
  const python = resolvePython();
  const script = resolveScript();
  const args = [script, "--period-id", String(input.periodId), "--json"];
  if (input.classId) args.push("--class-id", String(input.classId));
  // nClusters kosong = otomatis: Python mencoba k=2-5 dan memilih yang paling jelas.
  if (input.nClusters) args.push("--clusters", String(input.nClusters));

  const proc = Bun.spawn([python, ...args], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env },
    timeout: env.ML_TIMEOUT_MS,
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  const trimmed = stdout.trim();
  if (exitCode !== 0) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: string };
      if (parsed?.error) throw new Error(parsed.error);
    } catch (e) {
      if (e instanceof Error && e.message && !e.message.startsWith("Unexpected")) throw e;
    }
    const hint = stderr.trim().split("\n").slice(-3).join(" ") || trimmed;
    throw new Error(`Gagal menjalankan clustering (exit ${exitCode}). ${hint}`.trim());
  }
  try {
    const parsed = JSON.parse(trimmed) as MlPayload & { error?: string };
    if (parsed?.error) throw new Error(parsed.error);
    if (!Array.isArray(parsed?.results)) {
      throw new Error("Output skillence.py tidak valid: results bukan array");
    }
    return parsed;
  } catch (e) {
    if (e instanceof Error && !e.message.startsWith("Unexpected")) throw e;
    throw new Error(
      `Output skillence.py bukan JSON yang valid. stderr: ${stderr.trim().slice(0, 500)}`,
    );
  }
}
