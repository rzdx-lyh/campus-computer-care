import type { NextRequest } from "next/server";
import {
  CloudBaseAuthError,
  getRequestSession,
} from "@/lib/cloudbase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * 校验 CloudBase access token，并返回应用内角色。
 * 浏览器只提交 SDK 会话令牌，不提交可伪造的 uid 或角色。
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getRequestSession(req);
    return Response.json({ session }, { status: 200, headers: NO_STORE });
  } catch (error) {
    if (error instanceof CloudBaseAuthError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: NO_STORE },
      );
    }
    return Response.json(
      { error: "身份校验失败，请稍后重试。" },
      { status: 503, headers: NO_STORE },
    );
  }
}
