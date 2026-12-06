import { zValidator } from "@hono/zod-validator";
import {
  createStudentSchema,
  idParamSchema,
  studentListQuerySchema,
  updateStudentSchema,
} from "@skillence/validators";
import { Hono } from "hono";
import { assertNotEmpty } from "../../lib/http";
import { requireAuth, requireRole } from "../../middleware/auth";
import type { AppEnv } from "../../types";
import {
  createStudent,
  deleteStudent,
  getClassHistory,
  getStudent,
  listStudents,
  updateStudent,
} from "./service";

export const studentsRoute = new Hono<AppEnv>()
  .use(requireAuth)
  .get("/", zValidator("query", studentListQuerySchema), async (c) => {
    return c.json(await listStudents(c.get("user"), c.req.valid("query")));
  })
  .get("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    return c.json({ data: await getStudent(c.get("user"), id) });
  })
  .get("/:id/class-history", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    return c.json({ data: await getClassHistory(c.get("user"), id) });
  })
  .post("/", requireRole("admin"), zValidator("json", createStudentSchema), async (c) => {
    const row = await createStudent(c.get("user"), c.req.valid("json"));
    return c.json({ data: row }, 201);
  })
  .patch(
    "/:id",
    requireRole("admin"),
    zValidator("param", idParamSchema),
    zValidator("json", updateStudentSchema),
    async (c) => {
      const { id } = c.req.valid("param");
      const body = c.req.valid("json");
      assertNotEmpty(body);
      return c.json({ data: await updateStudent(c.get("user"), id, body) });
    },
  )
  .delete("/:id", requireRole("admin"), zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    await deleteStudent(c.get("user"), id);
    return c.json({ data: { id } });
  });
