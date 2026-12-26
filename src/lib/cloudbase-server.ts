import type { AuthRole, AuthSession } from "@/lib/auth-types";

const DEFAULT_REGION = "ap-shanghai";
const REQUEST_TIMEOUT_MS = 8_000;

type JsonRecord = Record<string, unknown>;

export interface CloudBaseServerConfig {
  envId: string;
  region: string;
  apiOrigin: string;
  adminEmails: Set<string>;
  technicianEmails: Set<string>;
  adminUsernames: Set<string>;
  technicianUsernames: Set<string>;
}

interface CloudBaseRequestOptions {
  config?: CloudBaseServerConfig;
  fetchImpl?: typeof fetch;
}

export class CloudBaseAuthError extends Error {
  readonly status: 401 | 503;

  constructor(message: string, status: 401 | 503) {
    super(message);
    this.name = "CloudBaseAuthError";
    this.status = status;
  }
}

function asRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

function unwrapPayload(value: unknown): JsonRecord | null {
  const payload = asRecord(value);
  if (!payload) return null;
  return asRecord(payload.data) ?? payload;
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizedSet(value: string | undefined): Set<string> {
  return new Set(
    (value ?? "")
      .split(/[,\s]+/)
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  );
}

function safeCloudBaseOrigin(envId: string): string {
  if (!/^[a-zA-Z0-9-]+$/.test(envId)) {
    throw new CloudBaseAuthError("CloudBase 环境配置无效，请联系管理员。", 503);
  }
  return `https://${envId}.api.tcloudbasegateway.com`;
}

export function getCloudBaseServerConfig(
  env: NodeJS.ProcessEnv = process.env,
): CloudBaseServerConfig {
  const envId =
    env.CLOUDBASE_ENV_ID?.trim() ||
    env.NEXT_PUBLIC_CLOUDBASE_ENV_ID?.trim() ||
    "";
  const region =
    env.CLOUDBASE_REGION?.trim() ||
    env.NEXT_PUBLIC_CLOUDBASE_REGION?.trim() ||
    DEFAULT_REGION;
  const overrideOrigin = env.CLOUDBASE_API_ORIGIN?.trim();

  if (!envId) {
    throw new CloudBaseAuthError("CloudBase 服务端身份配置缺失，请联系管理员。", 503);
  }

  const apiOrigin = (overrideOrigin || safeCloudBaseOrigin(envId)).replace(
    /\/+$/,
    "",
  );

  return {
    envId,
    region,
    apiOrigin,
    adminEmails: normalizedSet(env.CLOUDBASE_ADMIN_EMAILS),
    technicianEmails: normalizedSet(env.CLOUDBASE_TECHNICIAN_EMAILS),
    adminUsernames: normalizedSet(env.CLOUDBASE_ADMIN_USERNAMES),
    technicianUsernames: normalizedSet(env.CLOUDBASE_TECHNICIAN_USERNAMES),
  };
}

export function readBearerToken(request: Request): string | null {
  const authorization = request.headers.get("authorization")?.trim() ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

export function deriveAppRole(
  profile: { email?: string; username?: string },
  config: Pick<
    CloudBaseServerConfig,
    | "adminEmails"
    | "technicianEmails"
    | "adminUsernames"
    | "technicianUsernames"
  >,
): AuthRole {
  const email = profile.email?.trim().toLowerCase() ?? "";
  const username = profile.username?.trim().toLowerCase() ?? "";

  if (
    (email && config.adminEmails.has(email)) ||
    (username && config.adminUsernames.has(username))
  ) {
    return "admin";
  }
  if (
    (email && config.technicianEmails.has(email)) ||
    (username && config.technicianUsernames.has(username))
  ) {
    return "technician";
  }
  return "student";
}

async function fetchCloudBaseJson(
  url: string,
  accessToken: string,
  fetchImpl: typeof fetch,
): Promise<JsonRecord> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetchImpl(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
      signal: controller.signal,
    });
    const data: unknown = await response.json().catch(() => null);
    const payload = unwrapPayload(data);

    if (!response.ok) {
      const message = stringValue(payload?.message) || stringValue(payload?.error);
      throw new CloudBaseAuthError(
        response.status === 401 || response.status === 403
          ? "登录已失效，请重新登录。"
          : message || "CloudBase 身份服务暂时不可用，请稍后重试。",
        response.status === 401 || response.status === 403 ? 401 : 503,
      );
    }

    if (!payload) {
      throw new CloudBaseAuthError("CloudBase 身份服务返回了无法识别的数据。", 503);
    }

    if (payload.code || payload.error) {
      throw new CloudBaseAuthError(
        stringValue(payload.message) ||
          stringValue(payload.error) ||
          "登录已失效，请重新登录。",
        401,
      );
    }

    return payload;
  } catch (error) {
    if (error instanceof CloudBaseAuthError) throw error;
    throw new CloudBaseAuthError("CloudBase 身份服务暂时不可用，请稍后重试。", 503);
  } finally {
    clearTimeout(timer);
  }
}

export async function authenticateCloudBaseAccessToken(
  accessToken: string,
  options: CloudBaseRequestOptions = {},
): Promise<AuthSession> {
  const config = options.config ?? getCloudBaseServerConfig();
  const fetchImpl = options.fetchImpl ?? fetch;
  const token = accessToken.trim();

  if (!token) {
    throw new CloudBaseAuthError("请先登录。", 401);
  }

  const clientQuery = `client_id=${encodeURIComponent(config.envId)}`;
  const introspected = await fetchCloudBaseJson(
    `${config.apiOrigin}/auth/v1/token/introspect?${clientQuery}`,
    token,
    fetchImpl,
  );
  const uid = stringValue(introspected.sub) || stringValue(introspected.user_id);
  const tokenType = stringValue(introspected.token_type);
  const scope = stringValue(introspected.scope);

  if (
    !uid ||
    (tokenType && tokenType.toLowerCase() !== "bearer") ||
    (scope && !scope.split(/\s+/).includes("user"))
  ) {
    throw new CloudBaseAuthError("登录已失效，请重新登录。", 401);
  }

  const profile = await fetchCloudBaseJson(
    `${config.apiOrigin}/auth/v1/user/me?${clientQuery}`,
    token,
    fetchImpl,
  );
  const profileUid = stringValue(profile.sub) || stringValue(profile.user_id);
  const status = stringValue(profile.status).toUpperCase();
  if (!profileUid || profileUid !== uid) {
    throw new CloudBaseAuthError("登录身份校验失败，请重新登录。", 401);
  }
  if (status && status !== "ACTIVE") {
    throw new CloudBaseAuthError("该账号当前不可用，请联系管理员。", 401);
  }

  const email = stringValue(profile.email);
  const username = stringValue(profile.username);
  const displayName =
    stringValue(profile.name) ||
    stringValue(profile.nickname) ||
    username ||
    email ||
    "校园用户";

  return {
    uid,
    displayName,
    email: email || undefined,
    username: username || undefined,
    role: deriveAppRole({ email, username }, config),
  };
}

export async function getRequestSession(
  request: Request,
  options: CloudBaseRequestOptions = {},
): Promise<AuthSession> {
  const token = readBearerToken(request);
  if (!token) {
    throw new CloudBaseAuthError("请先登录。", 401);
  }
  return authenticateCloudBaseAccessToken(token, options);
}
