import { type Database, auditLogs } from "@skillence/db";

type Executor = Pick<Database, "insert">;

export async function writeAudit(
  executor: Executor,
  entry: {
    userId: number;
    action: string;
    entity: string;
    entityId?: number;
    oldValue?: unknown;
    newValue?: unknown;
  },
) {
  await executor.insert(auditLogs).values({
    userId: entry.userId,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId,
    oldValue: entry.oldValue ?? null,
    newValue: entry.newValue ?? null,
  });
}
