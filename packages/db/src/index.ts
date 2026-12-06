export * from "./schema";
export { db } from "./client";
export type { Database } from "./client";
// Operator drizzle di-export ulang agar semua paket memakai instance drizzle-orm yang sama.
export {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  ilike,
  inArray,
  isNull,
  or,
  sql,
} from "drizzle-orm";
