"use client";

import cloudbase from "@cloudbase/js-sdk";

type CloudBaseAuth = ReturnType<typeof cloudbase.init>["auth"];

let sharedAuth: CloudBaseAuth | null = null;

function requiredPublicConfig(): {
  env: string;
  region: string;
  accessKey: string;
} {
  const env = process.env.NEXT_PUBLIC_CLOUDBASE_ENV_ID?.trim();
  const region = process.env.NEXT_PUBLIC_CLOUDBASE_REGION?.trim() || "ap-shanghai";
  const accessKey = process.env.NEXT_PUBLIC_CLOUDBASE_PUBLISHABLE_KEY?.trim();

  if (!env || !accessKey) {
    throw new Error("CloudBase 登录尚未配置，请联系管理员检查环境变量。");
  }

  return { env, region, accessKey };
}

/**
 * 浏览器端只保留一个 CloudBase SDK 实例，避免重复初始化和认证状态互相覆盖。
 * 此函数只会在客户端事件或副作用中调用，不在 SSR 阶段访问浏览器存储。
 */
export function getCloudBaseAuth(): CloudBaseAuth {
  if (sharedAuth) return sharedAuth;

  const config = requiredPublicConfig();
  const app = cloudbase.init({
    ...config,
    auth: { detectSessionInUrl: true },
  });
  sharedAuth = app.auth;
  return sharedAuth;
}

export async function getCloudBaseAccessToken(): Promise<string | null> {
  const auth = getCloudBaseAuth();
  const { data, error } = await auth.getSession();
  if (error || !data.session?.access_token) return null;
  return data.session.access_token;
}
