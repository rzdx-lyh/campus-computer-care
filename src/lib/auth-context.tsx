"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useRole } from "@/lib/role-context";
import {
  getCloudBaseAccessToken,
  getCloudBaseAuth,
} from "@/lib/cloudbase-client";
import type { AuthRole, AuthSession } from "@/lib/auth-types";

export type AuthStatus = "loading" | "ready" | "error";

interface AuthContextValue {
  session: AuthSession | null;
  status: AuthStatus;
  error: string;
  refreshSession: () => Promise<AuthSession | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setRole } = useRole();
  const router = useRouter();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [error, setError] = useState("");
  const syncSequence = useRef(0);

  const applySession = useCallback(
    (nextSession: AuthSession | null) => {
      setSession(nextSession);
      if (nextSession) {
        setRole(nextSession.role);
      }
    },
    [setRole],
  );

  const syncFromToken = useCallback(
    async (accessToken: string | null): Promise<AuthSession | null> => {
      const sequence = ++syncSequence.current;

      if (!accessToken) {
        applySession(null);
        setError("");
        return null;
      }

      try {
        const response = await fetch("/api/auth/session", {
          method: "GET",
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: "no-store",
        });
        const data = (await response.json().catch(() => ({}))) as {
          session?: AuthSession;
          error?: string;
        };
        if (sequence !== syncSequence.current) return null;

        if (!response.ok || !data.session) {
          applySession(null);
          setError(data.error ?? "登录身份校验失败，请重新登录。");
          return null;
        }

        applySession(data.session);
        setError("");
        return data.session;
      } catch {
        if (sequence === syncSequence.current) {
          applySession(null);
          setError("无法连接身份服务，请检查网络后重试。");
        }
        return null;
      }
    },
    [applySession],
  );

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;

    try {
      const auth = getCloudBaseAuth();
      const subscription = auth.onAuthStateChange((event, nextSession) => {
        if (!active) return;
        if (event === "SIGNED_OUT") {
          applySession(null);
          return;
        }
        void syncFromToken(nextSession?.access_token ?? null);
      });
      unsubscribe = () => subscription.data.subscription.unsubscribe();

      void auth
        .getSession()
        .then(async ({ data }) => {
          if (!active) return;
          await syncFromToken(data.session?.access_token ?? null);
        })
        .catch(() => {
          if (active) {
            applySession(null);
            setError("无法恢复登录状态，请重新登录。");
          }
        })
        .finally(() => {
          if (active) setStatus("ready");
        });
    } catch (setupError) {
      setStatus("error");
      setError(
        setupError instanceof Error
          ? setupError.message
          : "CloudBase 登录尚未配置。",
      );
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [applySession, syncFromToken]);

  const refreshSession = useCallback(async (): Promise<AuthSession | null> => {
    try {
      const accessToken = await getCloudBaseAccessToken();
      return await syncFromToken(accessToken);
    } catch (refreshError) {
      setError(
        refreshError instanceof Error
          ? refreshError.message
          : "刷新登录状态失败，请重新登录。",
      );
      return null;
    }
  }, [syncFromToken]);

  const logout = useCallback(async () => {
    try {
      await getCloudBaseAuth().signOut();
    } finally {
      syncSequence.current += 1;
      applySession(null);
      setError("");
      setRole("student");
      router.push("/login");
    }
  }, [applySession, router, setRole]);

  const value: AuthContextValue = {
    session,
    status,
    error,
    refreshSession,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth 必须在 AuthProvider 内使用");
  }
  return context;
}

/**
 * 页面级登录守卫：未登录或角色不匹配时跳转统一登录页。
 */
export function useRequireAuth(role: AuthRole): boolean {
  const { session, status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status !== "ready") return;
    if (!session || session.role !== role) {
      router.replace(
        `/login?next=${encodeURIComponent(pathname)}&required=${role}`,
      );
    }
  }, [status, session, role, router, pathname]);

  return status === "ready" && session?.role === role;
}

export function useRequireSignedIn(): boolean {
  const { session, status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status !== "ready") return;
    if (!session) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [status, session, router, pathname]);

  return status === "ready" && Boolean(session);
}

/**
 * 每次请求都从 CloudBase SDK 获取当前 access token；过期时自动刷新并重试一次。
 */
export function useAuthorizedFetch(): (
  input: string,
  init?: RequestInit,
) => Promise<Response> {
  return useCallback(async (input: string, init?: RequestInit) => {
    const requestWithToken = (accessToken: string) => {
      const headers = new Headers(init?.headers);
      headers.set("Authorization", `Bearer ${accessToken}`);
      if (init?.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      return fetch(input, { ...init, headers });
    };

    let accessToken = await getCloudBaseAccessToken();
    if (!accessToken) {
      return new Response(
        JSON.stringify({ error: "请先登录。" }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    let response = await requestWithToken(accessToken);
    if (response.status !== 401) return response;

    const auth = getCloudBaseAuth();
    const { data, error } = await auth.refreshSession();
    const refreshedToken = !error ? data.session?.access_token : undefined;
    if (!refreshedToken || refreshedToken === accessToken) return response;

    accessToken = refreshedToken;
    response = await requestWithToken(accessToken);
    return response;
  }, []);
}
