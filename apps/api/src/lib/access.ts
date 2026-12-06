import { db, eq, teachingAssignments } from "@skillence/db";
import type { AuthUser } from "../types";

/**
 * Daftar kelas yang boleh diakses user.
 * null = tanpa batas (admin). Guru hanya melihat kelas yang ia ajar.
 */
export async function accessibleClassIds(user: AuthUser): Promise<number[] | null> {
  if (user.role === "admin") return null;
  const rows = await db
    .selectDistinct({ classId: teachingAssignments.classId })
    .from(teachingAssignments)
    .where(eq(teachingAssignments.teacherId, user.id));
  return rows.map((r) => r.classId);
}
