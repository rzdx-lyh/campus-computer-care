export interface BrowserDeviceContext {
  memoryGb?: number;
  cpuThreads?: number;
  networkType?: string;
  downlinkMbps?: number;
  rttMs?: number;
  batteryPercent?: number;
  charging?: boolean;
  online: boolean;
  collectedAt: string;
}

const DEVICE_CONTEXT_KEY = "campus-computer-care:device-context";

export function saveDeviceContext(context: BrowserDeviceContext): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(DEVICE_CONTEXT_KEY, JSON.stringify(context));
}

export function getDeviceContext(): BrowserDeviceContext | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(DEVICE_CONTEXT_KEY);
    if (!raw) return null;
    const context = JSON.parse(raw) as BrowserDeviceContext;
    return context && typeof context.online === "boolean" ? context : null;
  } catch {
    return null;
  }
}

export function formatDeviceContext(context: BrowserDeviceContext): string {
  const parts = [
    context.memoryGb ? `内存约 ${context.memoryGb}GB` : "",
    context.cpuThreads ? `${context.cpuThreads} 个逻辑处理器` : "",
    context.networkType ? `网络 ${context.networkType.toUpperCase()}` : "",
    typeof context.downlinkMbps === "number"
      ? `估算下行 ${context.downlinkMbps}Mbps`
      : "",
    typeof context.rttMs === "number" ? `估算延迟 ${context.rttMs}ms` : "",
    typeof context.batteryPercent === "number"
      ? `电量 ${context.batteryPercent}%${context.charging ? "（充电中）" : ""}`
      : "",
  ].filter(Boolean);

  return parts.join("；");
}
