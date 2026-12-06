import { type AnyPgColumn, bigint, timestamp } from "drizzle-orm/pg-core";

export const pk = () => bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity();

export const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

type OnDelete = "cascade" | "restrict" | "set null";

/** Kolom foreign key bigint dengan ON UPDATE CASCADE. Tambahkan .notNull() di pemanggil bila wajib. */
export const ref = (name: string, target: () => AnyPgColumn, onDelete: OnDelete = "restrict") =>
  bigint(name, { mode: "number" }).references(target, { onUpdate: "cascade", onDelete });
