"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/page-header";
import { PriorityLabel, StatusBadge } from "@/components/status-badge";
import { StatCard } from "@/components/stat-card";
import { useAuthorizedFetch, useRequireAuth } from "@/lib/auth-context";
import type { RepairAdvice, Ticket } from "@/lib/types";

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

function TechnicianWorkspace() {
  const authorizedFetch = useAuthorizedFetch();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [advices, setAdvices] = useState<Record<string, RepairAdvice>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [adviceLoadingId, setAdviceLoadingId] = useState("");
  const [error, setError] = useState("");

  const refreshTickets = useCallback(async () => {
    setError("");
    try {
      const response = await authorizedFetch("/api/tickets", { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as {
        tickets?: Ticket[];
        error?: string;
      };
      if (!response.ok) throw new Error(data.error ?? "工单加载失败");

      const nextTickets = data.tickets ?? [];
      setTickets(nextTickets);
      setNotes((current) => {
        const next = { ...current };
        nextTickets.forEach((ticket) => {
          if (next[ticket.id] === undefined) next[ticket.id] = ticket.repairNote;
        });
        return next;
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "工单加载失败");
    } finally {
      setLoading(false);
    }
  }, [authorizedFetch]);

  useEffect(() => {
    void refreshTickets();
  }, [refreshTickets]);

  const pendingTickets = useMemo(
    () =>
      tickets
        .filter((ticket) => ticket.status === "pending")
        .sort((left, right) => {
          const weight = { high: 3, medium: 2, low: 1 };
          return weight[right.priority] - weight[left.priority];
        }),
    [tickets],
  );
  const repairingTickets = useMemo(
    () => tickets.filter((ticket) => ticket.status === "repairing"),
    [tickets],
  );
  const confirmationTickets = useMemo(
    () => tickets.filter((ticket) => ticket.status === "pending_confirmation"),
    [tickets],
  );
  const completedCount = tickets.filter((ticket) => ticket.status === "completed").length;

  const patchTicket = async (
    id: string,
    payload: Record<string, unknown>,
  ) => {
    setBusyId(id);
    setError("");
    try {
      const response = await authorizedFetch("/api/tickets", {
        method: "PATCH",
        body: JSON.stringify({ id, ...payload }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "工单操作失败");
      await refreshTickets();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "工单操作失败");
    } finally {
      setBusyId("");
    }
  };

  const requestAdvice = async (ticket: Ticket) => {
    setAdviceLoadingId(ticket.id);
    setError("");
    try {
      const response = await authorizedFetch("/api/repair-advice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticket: {
            title: ticket.title,
            description: ticket.description,
            deviceType: ticket.deviceType,
            priority: ticket.priority,
            repairNote: ticket.repairNote,
          },
        }),
      });
      const data = (await response.json()) as { advice?: RepairAdvice; error?: string };
      if (!response.ok || !data.advice) {
        throw new Error(data.error ?? "AI 维修建议生成失败");
      }
      setAdvices((current) => ({
        ...current,
        [ticket.id]: data.advice as RepairAdvice,
      }));
    } catch (adviceError) {
      setError(
        adviceError instanceof Error
          ? adviceError.message
          : "AI 维修建议生成失败",
      );
    } finally {
      setAdviceLoadingId("");
    }
  };

  const applyAdvice = async (ticket: Ticket) => {
    const advice = advices[ticket.id];
    if (!advice) return;
    const text = [
      `AI 维修摘要：${advice.summary}`,
      `可能原因：${advice.causes.join("；") || "待现场确认"}`,
      `建议备件：${advice.parts.join("；") || "无需备件"}`,
      `预计工时：${advice.estimate}`,
      advice.steps.length > 0
        ? `维修与验收步骤：\n${advice.steps
            .map((step, index) => `${index + 1}. ${step}`)
            .join("\n")}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");
    setNotes((current) => ({ ...current, [ticket.id]: text }));
    await patchTicket(ticket.id, { action: "save_note", repairNote: text });
  };

  return (
    <div>
      <PageHeader
        eyebrow="TECHNICIAN WORKSPACE"
        title="维修工作台"
        description="所有工单来自同一服务端数据。接单、记录过程、提交学生确认都在这一页完成。"
        action={
          <Link href="/tickets" className="secondary-button">
            <Icon name="clipboard" className="size-4" />
            查看全部工单
          </Link>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="待接单" value={pendingTickets.length} note="按紧急程度排序" icon="clock" tone="amber" />
        <StatCard label="维修中" value={repairingTickets.length} note="当前需要处理" icon="wrench" tone="blue" />
        <StatCard
          label="待学生确认"
          value={confirmationTickets.length}
          note="等待学生检查结果"
          icon="check"
          tone="slate"
        />
        <StatCard label="已确认完成" value={completedCount} note="服务端实时统计" icon="check" tone="green" />
      </div>

      {error ? (
        <p className="mb-5 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </p>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
        <section className="surface-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div>
              <h2 className="font-bold">待接单队列</h2>
              <p className="mt-1 text-xs text-slate-400">紧急任务排在最前</p>
            </div>
            <span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-xs font-bold text-amber-300">
              {pendingTickets.length} 单
            </span>
          </div>

          {loading ? (
            <div className="space-y-3 p-5">
              {[1, 2].map((item) => (
                <div key={item} className="h-40 animate-pulse rounded-2xl bg-white/[0.05]" />
              ))}
            </div>
          ) : pendingTickets.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Icon name="check" className="mx-auto size-7 text-emerald-300" />
              <p className="mt-4 text-sm font-bold">待接单队列已清空</p>
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {pendingTickets.map((ticket) => (
                <article key={ticket.id} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <PriorityLabel priority={ticket.priority} />
                        {ticket.isDemo ? (
                          <span className="rounded-full bg-amber-400/10 px-2 py-0.5 text-[10px] text-amber-300">
                            演示
                          </span>
                        ) : null}
                        <span className="text-[10px] text-slate-500">{ticket.id}</span>
                      </div>
                      <h3 className="mt-2 text-sm font-bold">{ticket.title}</h3>
                    </div>
                    <StatusBadge status={ticket.status} />
                  </div>
                  <p className="mt-2 line-clamp-3 text-xs leading-5 text-slate-400">
                    {ticket.description}
                  </p>
                  <div className="mt-3 space-y-1.5 text-[11px] text-slate-400">
                    <p>{ticket.deviceType} · {ticket.dorm}</p>
                    <p>预约：{ticket.appointment || "未填写"}</p>
                    <p>提交：{formatDate(ticket.createdAt)}</p>
                  </div>
                  {ticket.diagnosis ? (
                    <p className="mt-3 rounded-lg bg-white/[0.04] px-3 py-2 text-[11px] leading-5 text-slate-300">
                      提交时 AI 初诊：{ticket.diagnosis.summary}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    disabled={busyId === ticket.id}
                    onClick={() =>
                      void patchTicket(ticket.id, { action: "claim" })
                    }
                    className="primary-button mt-4 w-full py-2.5 disabled:opacity-50"
                  >
                    <Icon name="wrench" className="size-4" />
                    {busyId === ticket.id ? "接单中…" : "接单并开始维修"}
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="font-bold">正在处理</h2>
              <p className="mt-1 text-xs text-slate-400">记录关键操作，处理完后交给学生确认</p>
            </div>
            <span className="text-xs font-semibold text-[#a89bff]">
              {repairingTickets.length} 个任务
            </span>
          </div>

          {!loading && repairingTickets.length === 0 ? (
            <div className="surface-card flex min-h-56 flex-col items-center justify-center p-8 text-center">
              <Icon name="wrench" className="size-7 text-[#a89bff]" />
              <p className="mt-4 text-sm font-bold">还没有进行中的维修</p>
              <p className="mt-1 text-xs text-slate-400">从待接单队列接单后会显示在这里。</p>
            </div>
          ) : null}

          {repairingTickets.map((ticket) => (
            <article key={ticket.id} className="surface-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={ticket.status} />
                    {ticket.reopenedCount ? (
                      <span className="rounded-full bg-amber-400/10 px-2 py-0.5 text-[10px] text-amber-300">
                        第 {ticket.reopenedCount + 1} 次处理
                      </span>
                    ) : null}
                    <span className="text-[10px] text-slate-500">{ticket.id}</span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold">{ticket.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    {ticket.deviceType} · {ticket.dorm}
                  </p>
                </div>
                <span className="rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-[10px] text-slate-400">
                  {ticket.appointment || "未预约"}
                </span>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-white/[0.04] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    学生描述
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-slate-300">
                    {ticket.description}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    联系信息
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-slate-300">
                    {ticket.studentName} · {ticket.contact}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{ticket.dorm}</p>
                </div>
              </div>

              {ticket.diagnosis ? (
                <details className="mt-3 rounded-xl border border-white/10 p-3 text-xs text-slate-300">
                  <summary className="cursor-pointer font-semibold text-[#a89bff]">
                    查看学生提交的完整 AI 问诊记录
                  </summary>
                  <div className="mt-3 space-y-2 leading-5">
                    <p>{ticket.diagnosis.summary}</p>
                    <p>
                      <span className="text-slate-500">可能原因：</span>
                      {ticket.diagnosis.likelyCauses.join("；") || "—"}
                    </p>
                    {ticket.diagnosis.conversation ? (
                      <pre className="whitespace-pre-wrap font-sans text-[11px] text-slate-400">
                        {ticket.diagnosis.conversation}
                      </pre>
                    ) : null}
                  </div>
                </details>
              ) : null}

              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => void requestAdvice(ticket)}
                  disabled={adviceLoadingId === ticket.id}
                  className="secondary-button w-full py-2.5 disabled:opacity-50"
                >
                  <Icon name="sparkles" className="size-4" />
                  {adviceLoadingId === ticket.id
                    ? "AI 正在分析工单…"
                    : advices[ticket.id]
                      ? "重新生成维修建议"
                      : "需要时生成 AI 维修建议"}
                </button>

                {advices[ticket.id] ? (
                  <div className="mt-3 rounded-xl border border-[#7c6cff]/20 bg-[#7c6cff]/10 p-3">
                    <p className="text-xs font-bold text-[#b7adff]">AI 维修摘要</p>
                    <p className="mt-2 text-xs leading-5 text-slate-300">
                      {advices[ticket.id].summary}
                    </p>
                    <p className="mt-2 text-[11px] leading-5 text-slate-400">
                      备件：{advices[ticket.id].parts.join("；") || "无需备件"} ·
                      预计工时：{advices[ticket.id].estimate}
                    </p>
                    <button
                      type="button"
                      disabled={busyId === ticket.id}
                      onClick={() => void applyAdvice(ticket)}
                      className="ghost-button mt-2 px-0"
                    >
                      填入维修记录
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="mt-4">
                <label htmlFor={`note-${ticket.id}`} className="field-label text-xs">
                  维修记录
                </label>
                <textarea
                  id={`note-${ticket.id}`}
                  rows={4}
                  value={notes[ticket.id] ?? ""}
                  onChange={(event) =>
                    setNotes((current) => ({
                      ...current,
                      [ticket.id]: event.target.value,
                    }))
                  }
                  className="field-input resize-y text-xs"
                  placeholder="记录现场检测结果、处理方式、更换配件和验收结果…"
                />
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  disabled={busyId === ticket.id}
                  onClick={() =>
                    void patchTicket(ticket.id, {
                      action: "save_note",
                      repairNote: notes[ticket.id] ?? "",
                    })
                  }
                  className="secondary-button flex-1 py-2.5 disabled:opacity-50"
                >
                  保存记录
                </button>
                <button
                  type="button"
                  disabled={busyId === ticket.id}
                  onClick={() => {
                    const repairNote = (notes[ticket.id] ?? "").trim();
                    if (repairNote.length < 4) {
                      setError("提交学生确认前，请先填写有效的维修记录。");
                      return;
                    }
                    void patchTicket(ticket.id, {
                      action: "ready",
                      repairNote,
                    });
                  }}
                  className="primary-button flex-1 py-2.5 disabled:opacity-50"
                >
                  <Icon name="check" className="size-4" />
                  提交学生确认
                </button>
              </div>
            </article>
          ))}

          {confirmationTickets.length > 0 ? (
            <div className="surface-card p-5">
              <h3 className="font-bold">等待学生确认</h3>
              <p className="mt-1 text-xs text-slate-400">
                这些工单已不在维修中。学生确认解决后才算完成，反馈未解决时会自动回到“维修中”。
              </p>
              <div className="mt-3 divide-y divide-white/10">
                {confirmationTickets.map((ticket) => (
                  <div key={ticket.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                    <span>{ticket.title}</span>
                    <StatusBadge status={ticket.status} />
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

export default function TechnicianPage() {
  const authorized = useRequireAuth("technician");

  if (!authorized) {
    return (
      <div className="surface-card mx-auto max-w-md p-10 text-center">
        <Icon name="lock" className="mx-auto size-7 text-[#a89bff]" />
        <p className="mt-4 text-sm font-bold">正在校验维修员登录状态…</p>
        <p className="mt-1 text-xs text-slate-400">未登录将自动跳转到登录页。</p>
      </div>
    );
  }

  return <TechnicianWorkspace />;
}
