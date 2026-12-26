"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { SignInRes } from "@cloudbase/js-sdk/auth";
import { Icon } from "@/components/icon";
import { useAuth } from "@/lib/auth-context";
import type { AuthRole, AuthSession } from "@/lib/auth-types";
import { getCloudBaseAuth } from "@/lib/cloudbase-client";

type LoginMode = "password" | "otp" | "signup" | "recovery";
type VerifyCodeHandler = (params: {
  token: string | number;
  messageId?: string;
}) => Promise<SignInRes>;
type RecoveryHandler = (params: {
  nonce: string;
  password: string;
}) => Promise<SignInRes>;

const ROLE_META: Record<AuthRole, { label: string; home: string }> = {
  student: { label: "学生", home: "/" },
  technician: { label: "维修员", home: "/technician" },
  admin: { label: "管理员", home: "/admin" },
};

const MODE_META: Array<{ value: LoginMode; label: string }> = [
  { value: "password", label: "密码登录" },
  { value: "otp", label: "验证码登录" },
  { value: "signup", label: "注册账号" },
];

function isAuthRole(value: string | null): value is AuthRole {
  return value === "student" || value === "technician" || value === "admin";
}

function safeNextPath(value: string | null): string {
  const candidate = value?.trim() ?? "";
  return candidate.startsWith("/") && !candidate.startsWith("//")
    ? candidate
    : "";
}

function destinationFor(session: AuthSession, nextPath: string): string {
  if (nextPath) {
    const forbidden =
      (nextPath.startsWith("/admin") && session.role !== "admin") ||
      (nextPath.startsWith("/technician") &&
        session.role !== "technician") ||
      (nextPath.startsWith("/tickets/new") && session.role !== "student");
    if (!forbidden) return nextPath;
  }
  return ROLE_META[session.role].home;
}

function messageFrom(error: unknown, fallback: string): string {
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message.trim()
  ) {
    return error.message;
  }
  return fallback;
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="surface-card mx-auto max-w-md p-10 text-center text-sm text-slate-400">
          正在加载登录页…
        </div>
      }
    >
      <UnifiedLogin />
    </Suspense>
  );
}

function UnifiedLogin() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    session,
    status,
    error: authError,
    refreshSession,
  } = useAuth();

  const nextPath = safeNextPath(searchParams.get("next"));
  const requiredValue = searchParams.get("required");
  const requiredRole = isAuthRole(requiredValue) ? requiredValue : null;

  const [mode, setMode] = useState<LoginMode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [error, setError] = useState("");
  const otpVerifier = useRef<VerifyCodeHandler | null>(null);
  const recoveryVerifier = useRef<RecoveryHandler | null>(null);

  const requiredLabel = useMemo(
    () => (requiredRole ? ROLE_META[requiredRole].label : ""),
    [requiredRole],
  );

  useEffect(() => {
    if (status === "ready" && session) {
      router.replace(destinationFor(session, nextPath));
    }
  }, [nextPath, router, session, status]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setInterval(() => {
      setResendIn((current) => Math.max(0, current - 1));
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [resendIn]);

  const selectMode = (nextMode: LoginMode) => {
    setMode(nextMode);
    setCodeSent(false);
    setCode("");
    setResendIn(0);
    setError("");
    otpVerifier.current = null;
    recoveryVerifier.current = null;
  };

  const validatePasswordPair = (): boolean => {
    if (password.length < 8) {
      setError("密码至少需要 8 位。");
      return false;
    }
    if (password !== confirmPassword) {
      setError("两次输入的密码不一致。");
      return false;
    }
    return true;
  };

  const sendCode = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError("请先输入邮箱地址。");
      return;
    }
    if (mode === "signup" && !validatePasswordPair()) return;

    setSendingCode(true);
    setError("");
    try {
      const auth = getCloudBaseAuth();
      if (mode === "otp") {
        const result = await auth.signInWithOtp({
          email: normalizedEmail,
          options: { shouldCreateUser: false },
        });
        if (result.error) throw result.error;
        if (!result.data.verifyOtp) {
          throw new Error("验证码发送成功，但 SDK 未返回校验句柄，请刷新后重试。");
        }
        otpVerifier.current = result.data.verifyOtp;
      } else if (mode === "signup") {
        const result = await auth.signUp({
          email: normalizedEmail,
          password,
        });
        if (result.error) throw result.error;
        if (!result.data.verifyOtp) {
          throw new Error("验证码发送成功，但 SDK 未返回校验句柄，请刷新后重试。");
        }
        otpVerifier.current = result.data.verifyOtp;
      } else if (mode === "recovery") {
        const result = await auth.resetPasswordForEmail(normalizedEmail);
        if (result.error) throw result.error;
        if (!result.data.updateUser) {
          throw new Error("验证码发送成功，但 SDK 未返回密码更新句柄，请刷新后重试。");
        }
        recoveryVerifier.current = result.data.updateUser;
      }

      setCodeSent(true);
      setResendIn(60);
    } catch (sendError) {
      setError(messageFrom(sendError, "验证码发送失败，请稍后重试。"));
    } finally {
      setSendingCode(false);
    }
  };

  const finishLogin = async () => {
    const nextSession = await refreshSession();
    if (!nextSession) {
      throw new Error("登录已完成，但应用身份校验失败，请稍后重试。");
    }
    router.replace(destinationFor(nextSession, nextPath));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError("请输入邮箱地址。");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const auth = getCloudBaseAuth();
      if (mode === "password") {
        const result = await auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (result.error) throw result.error;
      } else if (mode === "recovery") {
        const verifier = recoveryVerifier.current;
        if (!verifier) throw new Error("请先获取邮箱验证码。");
        if (!code.trim()) throw new Error("请输入邮箱验证码。");
        if (password.length < 8) throw new Error("新密码至少需要 8 位。");
        if (password !== confirmPassword) throw new Error("两次输入的密码不一致。");
        const result = await verifier({
          nonce: code.trim(),
          password,
        });
        if (result.error) throw result.error;
      } else {
        const verifier = otpVerifier.current;
        if (!verifier) throw new Error("请先获取邮箱验证码。");
        if (!code.trim()) throw new Error("请输入邮箱验证码。");
        const result = await verifier({ token: code.trim() });
        if (result.error) throw result.error;
      }

      await finishLogin();
    } catch (submitError) {
      setError(messageFrom(submitError, "登录失败，请检查账号信息后重试。"));
    } finally {
      setSubmitting(false);
    }
  };

  if (status === "loading" || (status === "ready" && session)) {
    return (
      <div className="surface-card mx-auto max-w-md p-10 text-center text-sm text-slate-400">
        正在校验登录状态…
      </div>
    );
  }

  const needsCode = mode !== "password";
  const usesPassword = mode === "password" || mode === "signup" || mode === "recovery";
  const showsPasswordConfirmation = mode === "signup" || mode === "recovery";

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center">
      <div className="surface-card p-7 sm:p-9">
        <div className="text-center">
          <span className="kicker mx-auto">
            <Icon name="shield" className="size-3.5" />
            CloudBase 统一身份认证
          </span>
          <h1 className="gradient-text mt-4 text-2xl font-bold">登录校园电脑管家</h1>
          <p className="mt-2 text-xs leading-5 text-slate-400">
            学生、维修员和管理员共用同一账号体系；进入系统后的角色由服务端校验。
          </p>
          {requiredLabel ? (
            <p className="mt-3 rounded-xl border border-amber-400/15 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
              你正在进入{requiredLabel}入口。若账号身份不同，登录后会回到对应工作区。
            </p>
          ) : null}
        </div>

        <div className="mt-6 grid grid-cols-3 gap-1 rounded-xl bg-white/[0.04] p-1">
          {MODE_META.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => selectMode(item.value)}
              className={`rounded-lg px-2 py-2 text-xs font-bold transition ${
                mode === item.value
                  ? "bg-[#7c6cff]/25 text-[#d5cfff]"
                  : "text-slate-400 hover:text-slate-100"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {status === "error" || authError ? (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs font-semibold text-rose-300"
          >
            {authError || "CloudBase 登录尚未配置。"}
          </p>
        ) : null}

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="login-email" className="field-label">
              邮箱
            </label>
            <input
              id="login-email"
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setCodeSent(false);
                otpVerifier.current = null;
                recoveryVerifier.current = null;
              }}
              className="field-input"
              placeholder="name@example.com"
            />
          </div>

          {mode === "recovery" && !codeSent ? (
            <p className="rounded-xl bg-white/[0.04] px-3 py-2 text-xs leading-5 text-slate-400">
              先获取邮箱验证码，再输入验证码和新密码完成重置。
            </p>
          ) : null}

          {usesPassword && (mode !== "recovery" || codeSent) ? (
            <div>
              <label htmlFor="login-password" className="field-label">
                {mode === "recovery" ? "新密码" : "密码"}
              </label>
              <input
                id="login-password"
                required
                type="password"
                minLength={mode === "password" ? undefined : 8}
                autoComplete={
                  mode === "password" ? "current-password" : "new-password"
                }
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="field-input"
                placeholder={mode === "password" ? "请输入密码" : "至少 8 位"}
              />
            </div>
          ) : null}

          {usesPassword && showsPasswordConfirmation && (mode !== "recovery" || codeSent) ? (
            <div>
              <label htmlFor="login-password-confirm" className="field-label">
                确认密码
              </label>
              <input
                id="login-password-confirm"
                required
                type="password"
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="field-input"
                placeholder="再次输入密码"
              />
            </div>
          ) : null}

          {needsCode && codeSent ? (
            <div>
              <label htmlFor="login-code" className="field-label">
                邮箱验证码
              </label>
              <input
                id="login-code"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                className="field-input"
                placeholder="请输入邮件中的验证码"
              />
            </div>
          ) : null}

          {needsCode ? (
            <button
              type="button"
              onClick={() => void sendCode()}
              disabled={sendingCode || resendIn > 0}
              className="secondary-button w-full disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="message" className="size-4" />
              {sendingCode
                ? "正在发送…"
                : resendIn > 0
                  ? `${resendIn} 秒后可重新发送`
                  : codeSent
                    ? "重新发送验证码"
                    : "发送邮箱验证码"}
            </button>
          ) : null}

          {mode === "password" ? (
            <button
              type="button"
              onClick={() => selectMode("recovery")}
              className="text-xs font-semibold text-[#a89bff]"
            >
              忘记密码？
            </button>
          ) : null}

          {mode === "recovery" ? (
            <button
              type="button"
              onClick={() => selectMode("password")}
              className="text-xs font-semibold text-[#a89bff]"
            >
              返回密码登录
            </button>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs font-semibold text-rose-300"
            >
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting || (needsCode && !codeSent)}
            className="primary-button w-full disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon name="lock" className="size-4" />
            {submitting
              ? "正在验证…"
              : mode === "password"
                ? "登录"
                : mode === "signup"
                  ? "验证并完成注册"
                  : mode === "recovery"
                    ? "重置密码并登录"
                    : "验证码登录"}
          </button>
        </form>

        <div className="mt-6 grid grid-cols-3 gap-2 text-center text-[11px] text-slate-400">
          {(["student", "technician", "admin"] as AuthRole[]).map((role) => (
            <span
              key={role}
              className="rounded-xl border border-white/10 bg-white/[0.03] px-2 py-3"
            >
              {ROLE_META[role].label}
            </span>
          ))}
        </div>

        <p className="mt-5 text-center text-xs text-slate-500">
          <Link href="/" className="font-semibold text-[#a89bff]">
            返回首页
          </Link>
          <span className="mx-2">·</span>
          维修员与管理员角色由环境变量白名单分配
        </p>
      </div>
    </div>
  );
}
