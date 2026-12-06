import { HTTPException } from "hono/http-exception";

export const notFound = (what: string) =>
  new HTTPException(404, { message: `${what} tidak ditemukan` });

export const forbidden = (message: string) => new HTTPException(403, { message });

export const badRequest = (message: string) => new HTTPException(400, { message });

export function assertNotEmpty(body: object) {
  if (Object.keys(body).length === 0) throw badRequest("Tidak ada data yang diubah");
}

/** Kode error PostgreSQL, termasuk yang dibungkus drizzle (error.cause). */
export function pgErrorCode(err: unknown): string | undefined {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code ?? e?.cause?.code;
}
