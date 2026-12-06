import { zValidator } from "@hono/zod-validator";
import {
  createMlRunSchema,
  idParamSchema,
  mlLatestQuerySchema,
  mlRunListQuerySchema,
} from "@skillence/validators";
import { Hono } from "hono";
import { requireAuth, requireRole } from "../../middleware/auth";
import type { AppEnv } from "../../types";
import { createMlRun, getLatestMlRun, getMlRun, getMlSummary, listMlRuns } from "./service";

export const mlRoute = new Hono<AppEnv>()
  .use(requireAuth)
  // Ringkasan untuk widget Dashboard — harus sebelum /:id agar tidak ditangkap sebagai id.
  .get("/summary", zValidator("query", mlLatestQuerySchema), async (c) => {
    return c.json({ data: await getMlSummary(c.get("user"), c.req.valid("query")) });
  })
  .get("/latest", zValidator("query", mlLatestQuerySchema), async (c) => {
    return c.json({ data: await getLatestMlRun(c.get("user"), c.req.valid("query")) });
  })
  .get("/", zValidator("query", mlRunListQuerySchema), async (c) => {
    return c.json(await listMlRuns(c.get("user"), c.req.valid("query")));
  })
  .get("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    return c.json({ data: await getMlRun(c.get("user"), id) });
  })
  .post(
    "/runs",
    requireRole("admin", "teacher"),
    zValidator("json", createMlRunSchema),
    async (c) => {
      const run = await createMlRun(c.get("user"), c.req.valid("json"));
      return c.json({ data: run }, 201);
    },
  );
