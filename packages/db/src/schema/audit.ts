import { bigint, index, jsonb, pgTable, varchar } from "drizzle-orm/pg-core";
import { createdAt, pk, ref } from "./_helpers";
import { teachers } from "./master";

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: pk(),
    userId: ref("user_id", () => teachers.id, "set null"),
    action: varchar("action", { length: 50 }).notNull(), // create | update | delete | import | login | ...
    entity: varchar("entity", { length: 80 }).notNull(),
    entityId: bigint("entity_id", { mode: "number" }),
    oldValue: jsonb("old_value"),
    newValue: jsonb("new_value"),
    createdAt: createdAt(),
  },
  (t) => [
    index("idx_audit_logs_entity").on(t.entity, t.entityId),
    index("idx_audit_logs_user_created").on(t.userId, t.createdAt.desc()),
  ],
);
