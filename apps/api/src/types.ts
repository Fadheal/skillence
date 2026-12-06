import type { Role } from "@skillence/validators";

export type AuthUser = { id: number; role: Role; email: string };
export type AppEnv = { Variables: { user: AuthUser } };
