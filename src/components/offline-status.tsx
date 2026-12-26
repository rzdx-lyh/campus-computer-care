"use client";

import { useOnlineStatus } from "@/lib/use-online-status";

export function OfflineStatus() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-4 left-1/2 z-[70] -translate-x-1/2 rounded-full border border-amber-400/25 bg-[#211b12]/95 px-4 py-2 text-xs font-semibold text-amber-200 shadow-xl backdrop-blur"
      role="status"
      aria-live="polite"
    >
      当前离线 · AI 问诊暂不可用，可查看本地排障知识
    </div>
  );
}
