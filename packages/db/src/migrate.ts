import { join } from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL belum diatur");

const client = postgres(url, { max: 1 });
await migrate(drizzle(client), { migrationsFolder: join(import.meta.dir, "../drizzle") });
await client.end();
console.log("Migrasi selesai.");
