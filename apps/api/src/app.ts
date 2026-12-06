import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import { env } from "./env";
import { pgErrorCode } from "./lib/http";
import { authRoute } from "./modules/auth/routes";
import { classesRoute } from "./modules/classes/routes";
import { gradesRoute } from "./modules/grades/routes";
import { periodsRoute } from "./modules/periods/routes";
import { studentsRoute } from "./modules/students/routes";
import { subjectsRoute } from "./modules/subjects/routes";
import { mlRoute } from "./modules/ml/routes";
import { teachersRoute } from "./modules/teachers/routes";

const app = new Hono()
  .use(logger())
  .use(cors({ origin: env.WEB_URL, credentials: true }))
  .get("/health", (c) => c.json({ status: "ok" }))
  .route("/auth", authRoute)
  .route("/teachers", teachersRoute)
  .route("/classes", classesRoute)
  .route("/subjects", subjectsRoute)
  .route("/periods", periodsRoute)
  .route("/students", studentsRoute)
  .route("/grades", gradesRoute)
  .route("/ml", mlRoute);

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);

  const code = pgErrorCode(err);
  if (code === "23505") return c.json({ error: "Data dengan nilai yang sama sudah ada" }, 409);
  if (code === "23503") {
    return c.json({ error: "Data masih dipakai data lain atau referensi tidak ditemukan" }, 409);
  }

  console.error(err);
  return c.json({ error: "Terjadi kesalahan pada server" }, 500);
});

app.notFound((c) => c.json({ error: "Endpoint tidak ditemukan" }, 404));

export type AppType = typeof app; // dipakai frontend untuk client bertipe aman (hc)
export default app;
