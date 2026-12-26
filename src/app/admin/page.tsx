"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/status-badge";
import { useAuthorizedFetch, useRequireAuth } from "@/lib/auth-context";
import { exportTicketsCsv } from "@/lib/csv-export";
import { classifyFault, isTicketOverdue } from "@/lib/ticket-utils";
import type { Ticket } from "@/lib/types";

function formatDate(value?: string) {
  if (!value) return "—";
  return new Date(value).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function waitingLabel(ticket: Ticket): string {
  const hours = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(ticket.createdAt)) / 3_600_000),
  );
  if (hours < 1) return "不到 1 小时";
  if (hours < 24) return `已等待 ${hours} 小时`;
  return `已等待 ${Math.floor(hours / 24)} 天`;
}

function AdminWorkspace() {
  const authorizedFetch = useAuthorizedFetch();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState("");

  const loadTickets = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const response = await authorizedFetch("/api/tickets", { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as {
        tickets?: Ticket[];
        error?: string;
      };
      if (!response.ok) throw new Error(data.error ?? "管理数据加载失败");
      setTickets(data.tickets ?? []);
      setUpdatedAt(new Date().toISOString());
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "管理数据加载失败",
      );
    } finally {
      setLoading(false);
    }
  }, [authorizedFetch]);

  useEffect(() => {
    void loadTickets();
    const timer = window.setInterval(() => void loadTickets(true), 30_000);
    return () => window.clearInterval(timer);
  }, [loadTickets]);

  const realTickets = useMemo(
    () => tickets.filter((ticket) => !ticket.isDemo),
    [tickets],
  );
  const pending = realTickets.filter((ticket) => ticket.status === "pending");
  const repairing = realTickets.filter((ticket) => ticket.status === "repairing");
  const awaiting = realTickets.filter(
    (ticket) => ticket.status === "pending_confirmation",
  );
  const completed = realTickets.filter((ticket) => ticket.status === "completed");
  const overdue = realTickets.filter((ticket) => isTicketOverdue(ticket));
  const completionRate = realTickets.length
    ? Math.round((completed.length / realTickets.length) * 100)
    : 0;

  const ratingStats = useMemo(() => {
    const ratings = realTickets
      .map((ticket) => ticket.evaluation?.rating)
      .filter((rating): rating is NonNullable<typeof rating> => Boolean(rating));
    return {
      count: ratings.length,
      average: ratings.length
        ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
        : null,
    };
  }, [realTickets]);

  const faultStats = useMemo(() => {
    const counts = new Map<string, number>();
    realTickets.forEach((ticket) => {
      const category =
        ticket.category || classifyFault(ticket.title, ticket.description);
      counts.set(category, (counts.get(category) ?? 0) + 1);
    });
    return [...counts.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((left, right) => right.count - left.count);
  }, [realTickets]);
  const maxFaultCount = Math.max(1, ...faultStats.map((item) => item.count));
  const oldestPending = [...pending].sort((left, right) =>
    left.createdAt.localeCompare(right.createdAt),
  )[0];

  return (
    <div>
      <PageHeader
        eyebrow="ADMIN DASHBOARD"
        title="管理看板"
        description="直接读取服务端同一份工单数据，不依赖维修员二次上传。重点看积压、超时、服务结果和高频问题。"
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadTickets(true)}
              disabled={loading}
              className="secondary-button px-4 py-2.5 disabled:opacity-50"
            >
              <Icon name="refresh" className="size-4" />
              立即刷新
            </button>
            <button
              type="button"
              onClick={() => exportTicketsCsv(realTickets)}
              disabled={loading || realTickets.length === 0}
              className="secondary-button px-4 py-2.5 disabled:opacity-50"
            >
              <Icon name="download" className="size-4" />
              导出 CSV
            </button>
          </div>
        }
      />

      {error ? (
        <p className="mb-5 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </p>
      ) : null}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          指标只统计 {realTickets.length} 张真实学生工单；演示工单不参与管理员统计
        </span>
        <span>每 30 秒自动刷新 · 最近更新 {formatDate(updatedAt)}</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="真实工单" value={loading ? "--" : realTickets.length} note="演示数据不计入管理指标" icon="clipboard" tone="blue" />
        <StatCard label="待接单" value={loading ? "--" : pending.length} note="尚未安排维修员" icon="clock" tone="amber" />
        <StatCard label="维修中" value={loading ? "--" : repairing.length} note="维修员正在处理" icon="wrench" tone="blue" />
        <StatCard label="超过预约时间" value={loading ? "--" : overdue.length} note="需要优先跟进" icon="alert" tone="amber" />
        <StatCard
          label="完成率"
          value={loading ? "--" : `${completionRate}%`}
          note={`${completed.length} 单已获学生确认`}
          icon="check"
          tone="green"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="surface-card p-5 sm:p-6">
          <h2 className="font-bold">今天优先处理什么</h2>
          <p className="mt-1 text-xs text-slate-400">按明确规则生成，不让 AI 重述统计数字</p>

          <div className="mt-5 space-y-3">
            <div className="rounded-xl border border-amber-400/15 bg-amber-400/10 p-4">
              <p className="text-xs font-bold text-amber-200">超时跟进</p>
              <p className="mt-1 text-sm text-slate-200">
                {overdue.length > 0
                  ? `${overdue.length} 张工单已经超过预约开始时间仍未完成。`
                  : "目前没有超过预约时间仍未完成的工单。"}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs font-bold text-[#a89bff]">待接单积压</p>
              <p className="mt-1 text-sm text-slate-200">
                {oldestPending
                  ? `最早的一张已${waitingLabel(oldestPending)}，来自 ${oldestPending.dorm}。`
                  : "当前没有等待接单的工单。"}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs font-bold text-[#a89bff]">学生确认积压</p>
              <p className="mt-1 text-sm text-slate-200">
                {awaiting.length > 0
                  ? `${awaiting.length} 张工单等待学生确认，维修员点击完成不会自动结束工单。`
                  : "没有等待学生确认的工单。"}
              </p>
            </div>
          </div>
        </section>

        <section className="surface-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-bold">高频故障</h2>
              <p className="mt-1 text-xs text-slate-400">由工单进入系统时固定分类，不随标题变化重复计算</p>
            </div>
            <span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-slate-400">
              平均评分 {ratingStats.average?.toFixed(1) ?? "--"} · {ratingStats.count} 条
            </span>
          </div>

          {loading ? (
            <div className="mt-7 space-y-4">
              {[1, 2, 3].map((item) => (
                <div key={item} className="h-10 animate-pulse rounded-lg bg-white/[0.05]" />
              ))}
            </div>
          ) : faultStats.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">暂无工单数据</p>
          ) : (
            <div className="mt-7 space-y-5">
              {faultStats.map((item) => (
                <div key={item.label}>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">{item.label}</span>
                    <span className="font-bold">{item.count} 单</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#7c6cff] to-[#3ddc97]"
                      style={{ width: `${(item.count / maxFaultCount) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="surface-card mt-5 overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-bold">需要优先查看的工单</h2>
            <p className="mt-1 text-xs text-slate-400">超时工单和最近提交的工单</p>
          </div>
          <Link href="/tickets" className="ghost-button">
            查看全部 <Icon name="arrow-right" className="size-4" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead>
              <tr className="border-b border-white/10 text-[11px] text-slate-400">
                <th className="px-5 py-3">工单</th>
                <th className="px-4 py-3">学生 / 宿舍</th>
                <th className="px-4 py-3">预约时间</th>
                <th className="px-4 py-3">负责人</th>
                <th className="px-4 py-3">状态</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {[...realTickets]
                .sort((left, right) => {
                  const overdueWeight =
                    Number(isTicketOverdue(right)) - Number(isTicketOverdue(left));
                  return overdueWeight || right.createdAt.localeCompare(left.createdAt);
                })
                .slice(0, 8)
                .map((ticket) => (
                  <tr key={ticket.id} className="text-xs">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-200">{ticket.title}</p>
                      <p className="mt-1 text-[10px] text-slate-500">
                        {ticket.id} · {ticket.category || "未分类"}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-slate-400">
                      <p>{ticket.studentName}</p>
                      <p className="mt-1 text-[10px] text-slate-500">{ticket.dorm}</p>
                    </td>
                    <td className="px-4 py-4 text-slate-400">
                      <p>{ticket.appointment || "—"}</p>
                      {isTicketOverdue(ticket) ? (
                        <p className="mt-1 text-[10px] font-semibold text-amber-300">
                          已超过预约时间
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-4 text-slate-400">
                      {ticket.assignedTechnician || "尚未接单"}
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={ticket.status} />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function AdminPage() {
  const authorized = useRequireAuth("admin");

  if (!authorized) {
    return (
      <div className="surface-card mx-auto max-w-md p-10 text-center">
        <Icon name="lock" className="mx-auto size-7 text-[#a89bff]" />
        <p className="mt-4 text-sm font-bold">正在校验管理员登录状态…</p>
        <p className="mt-1 text-xs text-slate-400">未登录将自动跳转到登录页。</p>
      </div>
    );
  }

  return <AdminWorkspace />;
}
