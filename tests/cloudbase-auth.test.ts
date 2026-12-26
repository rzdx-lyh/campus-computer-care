/**
 * 用途：CloudBase 会话校验与角色映射的自动化测试。
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  authenticateCloudBaseAccessToken,
  CloudBaseAuthError,
  deriveAppRole,
  type CloudBaseServerConfig,
} from "../src/lib/cloudbase-server";

const config: CloudBaseServerConfig = {
  envId: "env-test",
  region: "ap-shanghai",
  apiOrigin: "https://env-test.ap-shanghai.example.test/web",
  adminEmails: new Set(["admin@example.test"]),
  technicianEmails: new Set(["tech@example.test"]),
  adminUsernames: new Set(["campus_admin"]),
  technicianUsernames: new Set(["campus_tech"]),
};

test("CloudBase 鉴权：角色由服务端白名单映射", () => {
  assert.equal(
    deriveAppRole({ email: "ADMIN@example.test" }, config),
    "admin",
  );
  assert.equal(
    deriveAppRole({ username: "campus_tech" }, config),
    "technician",
  );
  assert.equal(
    deriveAppRole({ email: "student@example.test" }, config),
    "student",
  );
});

test("CloudBase 鉴权：有效 token 经 introspect 与 user/me 双重确认", async () => {
  const requests: Array<{ url: string; authorization: string | null }> = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    requests.push({
      url,
      authorization: headers.get("authorization"),
    });

    if (url.includes("/auth/v1/token/introspect")) {
      return Response.json({
        sub: "uid-001",
        token_type: "Bearer",
        client_id: "env-test",
        scope: "user sso",
      });
    }
    if (url.includes("/auth/v1/user/me")) {
      return Response.json({
        sub: "uid-001",
        user_id: "uid-001",
        name: "测试学生",
        email: "student@example.test",
        status: "ACTIVE",
      });
    }
    return new Response("not found", { status: 404 });
  };

  const session = await authenticateCloudBaseAccessToken("valid-token", {
    config,
    fetchImpl,
  });

  assert.deepEqual(session, {
    uid: "uid-001",
    displayName: "测试学生",
    email: "student@example.test",
    username: undefined,
    role: "student",
  });
  assert.equal(requests.length, 2);
  assert.ok(
    requests.every(
      (request) => request.authorization === "Bearer valid-token",
    ),
  );
  assert.ok(requests[0]?.url.includes("client_id=env-test"));
});

test("CloudBase 鉴权：无效 token 返回 401 类错误", async () => {
  const fetchImpl: typeof fetch = async () =>
    Response.json({
      code: "INVALID_CREDENTIALS",
      message: "Token 校验失败",
    });

  await assert.rejects(
    () =>
      authenticateCloudBaseAccessToken("invalid-token", {
        config,
        fetchImpl,
      }),
    (error: unknown) =>
      error instanceof CloudBaseAuthError && error.status === 401,
  );
});

test("CloudBase 鉴权：introspect 与 user/me 的 uid 不一致时拒绝", async () => {
  const fetchImpl: typeof fetch = async (input) => {
    const url = String(input);
    if (url.includes("/auth/v1/token/introspect")) {
      return Response.json({
        sub: "uid-a",
        token_type: "Bearer",
        scope: "user",
      });
    }
    return Response.json({
      sub: "uid-b",
      email: "student@example.test",
      status: "ACTIVE",
    });
  };

  await assert.rejects(
    () =>
      authenticateCloudBaseAccessToken("valid-token", {
        config,
        fetchImpl,
      }),
    (error: unknown) =>
      error instanceof CloudBaseAuthError && error.status === 401,
  );
});
