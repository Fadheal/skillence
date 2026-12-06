import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16, "JWT_SECRET minimal 16 karakter"),
  JWT_EXPIRES_HOURS: z.coerce.number().positive().default(8),
  WEB_URL: z.string().default("http://localhost:3000"),
  PORT: z.coerce.number().default(3001),
  ML_PYTHON: z.string().optional(),
  ML_TIMEOUT_MS: z.coerce.number().positive().default(120000),
});

export const env = schema.parse(process.env);
