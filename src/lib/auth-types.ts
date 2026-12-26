import type { UserRole } from "@/lib/types";

export type AuthRole = UserRole;

export interface AuthSession {
  uid: string;
  displayName: string;
  email?: string;
  username?: string;
  role: AuthRole;
}
