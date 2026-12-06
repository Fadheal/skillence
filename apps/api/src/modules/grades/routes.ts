import { zValidator } from "@hono/zod-validator";
import {
  createTaskSchema,
  gradeListQuerySchema,
  idParamSchema,
  taskScoresQuerySchema,
  updateGradeSchema,
  upsertGradesSchema,
  upsertTaskScoresSchema,
} from "@skillence/validators";
import { Hono } from "hono";
import { assertNotEmpty } from "../../lib/http";
import { requireAuth, requireRole } from "../../middleware/auth";
import type { AppEnv } from "../../types";
import {
  createTask,
  deleteGrade,
  getGrade,
  listGrades,
  listTaskScores,
  updateGrade,
  upsertGrades,
  upsertTaskScores,
} from "./service";

export const gradesRoute = new Hono<AppEnv>()
  .use(requireAuth)
  .get("/", zValidator("query", gradeListQuerySchema), async (c) => {
    return c.json(await listGrades(c.get("user"), c.req.valid("query")));
  })
  // Nilai Tugas (pivot tugas XLSX) — harus sebelum /:id agar tidak ditangkap sebagai id.
  .get("/tasks", zValidator("query", taskScoresQuerySchema), async (c) => {
    return c.json(await listTaskScores(c.get("user"), c.req.valid("query")));
  })
  .post(
    "/tasks",
    requireRole("admin", "teacher"),
    zValidator("json", upsertTaskScoresSchema),
    async (c) => {
      return c.json(await upsertTaskScores(c.get("user"), c.req.valid("json")), 201);
    },
  )
  .post(
    "/tasks/assignment",
    requireRole("admin", "teacher"),
    zValidator("json", createTaskSchema),
    async (c) => {
      const row = await createTask(c.get("user"), c.req.valid("json"));
      assertNotEmpty(row);
      return c.json({ data: row }, 201);
    },
  )
  .get("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    return c.json({ data: await getGrade(c.get("user"), id) });
  })
  .post("/", requireRole("admin", "teacher"), zValidator("json", upsertGradesSchema), async (c) => {
    const rows = await upsertGrades(c.get("user"), c.req.valid("json"));
    return c.json({ data: rows }, 201);
  })
  .patch(
    "/:id",
    requireRole("admin", "teacher"),
    zValidator("param", idParamSchema),
    zValidator("json", updateGradeSchema),
    async (c) => {
      const { id } = c.req.valid("param");
      const body = c.req.valid("json");
      assertNotEmpty(body);
      const row = await updateGrade(c.get("user"), id, body);
      return c.json({ data: row });
    },
  )
  .delete(
    "/:id",
    requireRole("admin", "teacher"),
    zValidator("param", idParamSchema),
    async (c) => {
      const { id } = c.req.valid("param");
      await deleteGrade(c.get("user"), id);
      return c.json({ data: { id } });
    },
  );
