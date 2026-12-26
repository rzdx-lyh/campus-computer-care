"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/page-header";
import {
  saveDeviceContext,
  type BrowserDeviceContext,
} from "@/lib/device-context";
import type { DeviceMetric } from "@/lib/types";

interface BatteryLike {
  level: number;
  charging: boolean;
}

interface ConnectionLike {
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
}

interface NavigatorWithDeviceInfo extends Navigator {
  deviceMemory?: number;
  connection?: ConnectionLike;
  getBattery?: () => Promise<BatteryLike>;
}

function initialMetrics(): DeviceMetric[] {
  return [
    { id: "memory", label: "内存近似值", value: "读取中…", description: "浏览器可提供的内存档位", supported: false },
    { id: "cpu", label: "逻辑处理器", value: "读取中…", description: "系统报告的硬件并发线程数", supported: false },
    { id: "network", label: "网络估算", value: "读取中…", description: "当前网络类型、估算速度和延迟", supported: false },
    { id: "battery", label: "电池状态", value: "读取中…", description: "当前电量和是否正在充电", supported: false },
  ];
}

export default function CheckupPage() {
  const [metrics, setMetrics] = useState<DeviceMetric[]>(initialMetrics);
  const [reading, setReading] = useState(true);
  const [lastRead, setLastRead] = useState("尚未读取");

  const collectDeviceInfo = async () => {
    setReading(true);
    setMetrics(initialMetrics());

    const nav = navigator as NavigatorWithDeviceInfo;
    const context: BrowserDeviceContext = {
      online: navigator.onLine,
      collectedAt: new Date().toISOString(),
    };
    const next: DeviceMetric[] = [];

    next.push({
      id: "memory",
      label: "内存近似值",
      value: nav.deviceMemory ? `约 ${nav.deviceMemory} GB` : "浏览器未提供",
      description: "只是浏览器给出的近似档位，不能判断内存条健康",
      supported: Boolean(nav.deviceMemory),
    });
    if (nav.deviceMemory) context.memoryGb = nav.deviceMemory;

    next.push({
      id: "cpu",
      label: "逻辑处理器",
      value: nav.hardwareConcurrency ? `${nav.hardwareConcurrency} 个线程` : "浏览器未提供",
      description: "表示并发线程数，不等于 CPU 温度或健康状况",
      supported: Boolean(nav.hardwareConcurrency),
    });
    if (nav.hardwareConcurrency) context.cpuThreads = nav.hardwareConcurrency;

    const connection = nav.connection;
    next.push({
      id: "network",
      label: "网络估算",
      value: connection
        ? `${connection.effectiveType?.toUpperCase() ?? "未知类型"}${
            typeof connection.downlink === "number" ? ` · ${connection.downlink} Mbps` : ""
          }`
        : "浏览器未提供",
      description:
        typeof connection?.rtt === "number"
          ? `估算往返延迟 ${connection.rtt} ms`
          : "只用于辅助判断当前网络状态",
      supported: Boolean(connection),
    });
    if (connection) {
      context.networkType = connection.effectiveType;
      if (typeof connection.downlink === "number") context.downlinkMbps = connection.downlink;
      if (typeof connection.rtt === "number") context.rttMs = connection.rtt;
    }

    let batteryMetric: DeviceMetric = {
      id: "battery",
      label: "电池状态",
      value: "浏览器未提供",
      description: "无法读取时不代表电池存在故障",
      supported: false,
    };
    if (nav.getBattery) {
      try {
        const battery = await nav.getBattery();
        const percent = Math.round(battery.level * 100);
        batteryMetric = {
          id: "battery",
          label: "电池状态",
          value: `${percent}%${battery.charging ? " · 充电中" : ""}`,
          description: "只表示当前电量，不代表电池寿命或健康度",
          supported: true,
        };
        context.batteryPercent = percent;
        context.charging = battery.charging;
      } catch {
        batteryMetric.description = "浏览器权限或设备策略禁止读取电池信息";
      }
    }
    next.push(batteryMetric);

    setMetrics(next);
    saveDeviceContext(context);
    setLastRead(new Date().toLocaleString("zh-CN", { hour12: false }));
    setReading(false);
  };

  useEffect(() => {
    void collectDeviceInfo();
    // 只在进入页面时自动读取一次。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const supportedCount = metrics.filter((metric) => metric.supported).length;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="OPTIONAL DEVICE CONTEXT"
        title="电脑体检与设备信息"
        description="这是问诊的可选补充，不是“电脑体检”，也不会给出容易误导的健康分。浏览器能读取的信息会带入下一次 AI 问诊。"
        action={
          <button
            type="button"
            onClick={() => void collectDeviceInfo()}
            disabled={reading}
            className="secondary-button disabled:opacity-50"
          >
            <Icon name="refresh" className={`size-4 ${reading ? "animate-spin" : ""}`} />
            {reading ? "读取中…" : "重新读取"}
          </button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
        <section className="surface-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-6">
            <div>
              <h2 className="font-bold">读取结果</h2>
              <p className="mt-1 text-xs text-slate-400">上次读取：{lastRead}</p>
            </div>
            <span className="rounded-full bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
              {reading ? "正在读取" : `已读取 ${supportedCount}/4`}
            </span>
          </div>

          <div className="divide-y divide-white/10">
            {metrics.map((metric) => (
              <div
                key={metric.id}
                className="grid gap-3 px-5 py-5 sm:grid-cols-[8rem_1fr_5rem] sm:items-center sm:px-6"
              >
                <span className="text-sm font-semibold">{metric.label}</span>
                <div>
                  <p className="text-sm font-bold">
                    {reading ? "读取中…" : metric.value}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-400">
                    {metric.description}
                  </p>
                </div>
                {!reading ? (
                  <span
                    className={`justify-self-start rounded-full px-2.5 py-1 text-[11px] font-semibold sm:justify-self-end ${
                      metric.supported
                        ? "bg-emerald-400/10 text-emerald-300"
                        : "bg-white/[0.06] text-slate-400"
                    }`}
                  >
                    {metric.supported ? "已读取" : "未提供"}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        <aside className="space-y-5">
          <div className="rounded-2xl border border-[#7c6cff]/20 bg-[#7c6cff]/10 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#b7adff]">
              <Icon name="shield" className="size-4" />
              为什么降低结论强度
            </div>
            <p className="mt-2 text-xs leading-6 text-slate-400">
              浏览器看不到 CPU 温度、磁盘健康、驱动冲突和进程占用。系统只把这些信息作为补充，
              不会因为内存小或核心少就把正常电脑判成“不健康”。
            </p>
          </div>

          <div className="surface-card p-5">
            <p className="text-sm font-bold">下一步</p>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              先描述实际故障，AI 会把这里可用的信息一起纳入问诊。
            </p>
            <Link href="/diagnosis" className="primary-button mt-4 w-full">
              继续描述问题
              <Icon name="arrow-right" className="size-4" />
            </Link>
            <p className="mt-3 text-center text-[11px] leading-5 text-slate-500">
              数据只保存在当前浏览器会话中，不会单独上传。
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
