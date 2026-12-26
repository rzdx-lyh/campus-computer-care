"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/page-header";
import { PriorityLabel, StatusBadge } from "@/components/status-badge";
import {
  useAuth,
  useAuthorizedFetch,
  useRequireSignedIn,
} from "@/lib/auth-context";
import { useRole } from "@/lib/role-context";
import type { Ticket, TicketRating, TicketStatus } from "@/lib/types";

const FILTERS: Array<{ value: "all" | TicketStatus; label: string }> = [
  { value: "all", label: "全部" },
  { value: "pending", label: "待接单" },
  { value: "repairing", label: "维修中" },
  { value: "pending_confirmation", label: "待确认" },
  { value: "completed", label: "已完成" },
];

const STATUS_STEPS: Array<{ value: TicketStatus; label: string }> = [
  { value: "pending", label: "已提交" },
  { value: "repairing", label: "维修中" },
  { value: "pending_confirmation", label: "待确认" },
  { value: "completed", label: "已完成" },
];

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

const EVENT_LABELS = {
  created: "学生提交工单",
  claimed: "维修员接单",
  note_saved: "保存维修记录",
  ready: "提交学生确认",
  reopened: "学生反馈尚未解决",
  confirmed: "学生确认已完成",
  evaluated: "学生提交评价",
} as const;

interface EvaluationPanelProps {
  ticket: Ticket;
  onSubmit: (rating: TicketRating, comment: string) => Promise<void>;
}

function EvaluationPanel({ ticket, onSubmit }: EvaluationPanelProps) {
  const [rating, setRating] = useState<TicketRating | 0>(
    ticket.evaluation?.rating ?? 0,
  );
  const [comment, setComment] = useState(ticket.evaluation?.comment ?? "");
  const [submitting, setSubmitting] = useState(false);

  if (ticket.evaluation) {
    return (
      <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-amber-200">你的评价</span>
          <span className="text-sm tracking-[0.15em] text-amber-300">
            {"★".repeat(ticket.evaluation.rating)}
            {"☆".repeat(5 - ticket.evaluation.rating)}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-300">
          {ticket.evaluation.comment || "未填写文字评价"}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-3">
      <p className="text-xs font-bold text-amber-200">维修已完成，给本次服务一个评价</p>
      <div className="mt-3 flex flex-wrap items-center gap-1" role="radiogroup" aria-label="维修评分">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={rating === value}
            aria-label={`${value} 星`}
            onClick={() => setRating(value as TicketRating)}
            className={`text-2xl transition hover:-translate-y-0.5 ${
              value <= rating ? "text-amber-300" : "text-slate-600"
            }`}
          >
            ★
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          maxLength={100}
          placeholder="一句话说说本次体验（可选）"
          className="field-input flex-1 py-2 text-xs"
        />
        <button
          type="button"
          disabled={rating === 0 || submitting}
          onClick={async () => {
            if (!rating) return;
            setSubmitting(true);
            try {
              await onSubmit(rating as TicketRating, comment.trim());
            } finally {
              setSubmitting(false);
            }
          }}
          className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "提交中…" : "提交评价"}
        </button>
      </div>
    </div>
  );
}

export default function TicketsPage() {
  const authorized = useRequireSignedIn();
  const { role: selectedRole } = useRole();
  const { status, session } = useAuth();
  const role = session?.role ?? selectedRole;
  const authorizedFetch = useAuthorizedFetch();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [filter, setFilter] = useState<"all" | TicketStatus>("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreated, setShowCreated] = useState(false);
  const [busyId, setBusyId] = useState("");

  const refreshTickets = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await authorizedFetch("/api/tickets", { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as {
        tickets?: Ticket[];
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error ?? "工单加载失败");
      }
      setTickets(data.tickets ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "工单加载失败");
      setTickets([]);
    } finally {
      setLoading(false);
    }
  }, [authorizedFetch]);

  useEffect(() => {
    if (!authorized) {
      setLoading(false);
      return;
    }
    void refreshTickets();
    setShowCreated(new URLSearchParams(window.location.search).get("created") === "1");
  }, [authorized, refreshTickets]);

  const patchTicket = async (
    id: string,
    action: "confirm" | "reopen" | "evaluate",
    extra: Record<string, unknown> = {},
  ) => {
    setBusyId(id);
    setError("");
    try {
      const response = await authorizedFetch("/api/tickets", {
        method: "PATCH",
        body: JSON.stringify({
          id,
          action,
          ...extra,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        throw new Error(data.error ?? "操作失败");
      }
      await refreshTickets();
    } catch (patchError) {
      setError(patchError instanceof Error ? patchError.message : "操作失败");
    } finally {
      setBusyId("");
    }
  };

  const filteredTickets = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return tickets.filter((ticket) => {
      const matchesFilter = filter === "all" || ticket.status === filter;
      const matchesKeyword =
        !keyword ||
        ticket.title.toLowerCase().includes(keyword) ||
        ticket.id.toLowerCase().includes(keyword) ||
        ticket.dorm.toLowerCase().includes(keyword) ||
        ticket.category?.toLowerCase().includes(keyword);
      return matchesFilter && matchesKeyword;
    });
  }, [filter, query, tickets]);

  const averageRating = useMemo(() => {
    const values = tickets
      .map((ticket) => ticket.evaluation?.rating)
      .filter((value): value is TicketRating => typeof value === "number");
    if (values.length === 0) return null;
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }, [tickets]);

  const needsLogin = status === "ready" && !session;

  return (
    <div>
      <PageHeader
        eyebrow={role === "student" ? "MY REPAIR TICKETS" : "ALL REPAIR TICKETS"}
        title={role === "student" ? "我的工单" : "全部工单"}
        description={
          role === "student"
            ? "查看接单人、维修记录和处理进度；维修完成后由你确认，系统不会替学生自动结束工单。"
            : "这里显示服务端的实时工单。维修员在工作台完成接单和维修，管理员只查看与管理必要信息。"
        }
        action={
          role === "student" ? (
            <Link href="/diagnosis" className="primary-button">
              <Icon name="sparkles" className="size-4" />
              描述新问题
            </Link>
          ) : role === "technician" && session ? (
            <Link href="/technician" className="primary-button">
              <Icon name="wrench" className="size-4" />
              进入维修工作台
            </Link>
          ) : null
        }
      />

      {needsLogin ? (
        <div className="surface-card p-10 text-center">
          <Icon name="lock" className="mx-auto size-7 text-[#a89bff]" />
          <h2 className="mt-3 font-bold">请先登录</h2>
          <p className="mt-1 text-sm text-slate-400">
            学生只能查看自己的工单；维修员和管理员使用各自账号查看共享工单。
          </p>
          <Link
            href="/login?next=/tickets"
            className="primary-button mt-5"
          >
            去登录
          </Link>
        </div>
      ) : (
        <>
          {showCreated ? (
            <div className="mb-5 flex items-center gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm">
              <Icon name="check" className="size-5 text-emerald-300" />
              <span className="font-semibold text-emerald-200">工单已提交</span>
              <span className="text-xs text-slate-400">
                维修员现在可以从工作台看到这张工单。
              </span>
            </div>
          ) : null}

          {error ? (
            <p className="mb-5 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-300">
              {error}
            </p>
          ) : null}

          <section className="surface-card overflow-hidden">
            <div className="flex flex-col gap-4 border-b border-white/10 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex gap-1 overflow-x-auto rounded-xl bg-white/[0.04] p-1">
                {FILTERS.map((item) => {
                  const count =
                    item.value === "all"
                      ? tickets.length
                      : tickets.filter((ticket) => ticket.status === item.value).length;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setFilter(item.value)}
                      className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                        filter === item.value
                          ? "bg-[#7c6cff]/20 text-[#b7adff]"
                          : "text-slate-400 hover:text-slate-100"
                      }`}
                    >
                      {item.label}
                      <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px]">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                {role !== "student" && averageRating !== null ? (
                  <span className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-200">
                    平均评分 {averageRating.toFixed(1)}
                  </span>
                ) : null}
                <label className="relative block w-full sm:w-64">
                  <Icon
                    name="search"
                    className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    className="field-input py-2.5 pl-10"
                    placeholder="搜索编号、故障或宿舍"
                  />
                </label>
              </div>
            </div>

            {loading ? (
              <div className="space-y-3 p-5">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="h-36 animate-pulse rounded-2xl bg-white/[0.05]" />
                ))}
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="px-6 py-20 text-center">
                <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-white/[0.05] text-slate-500">
                  <Icon name="clipboard" className="size-6" />
                </span>
                <h2 className="mt-4 font-bold">暂时没有匹配的工单</h2>
                <p className="mt-2 text-sm text-slate-400">
                  {role === "student"
                    ? "如果设备仍有问题，可以直接描述故障并获得排查建议。"
                    : "等待学生提交新工单，或更换筛选条件。"}
                </p>
                {role === "student" ? (
                  <Link href="/diagnosis" className="primary-button mt-5">
                    开始故障问诊
                  </Link>
                ) : null}
              </div>
            ) : (
              <div className="divide-y divide-white/10">
                {filteredTickets.map((ticket) => {
                  const currentStep = Math.max(
                    0,
                    STATUS_STEPS.findIndex((step) => step.value === ticket.status),
                  );
                  return (
                    <article key={ticket.id} className="p-4 sm:p-6">
                      <div className="grid gap-6 xl:grid-cols-[1fr_18rem]">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <StatusBadge status={ticket.status} />
                            <PriorityLabel priority={ticket.priority} />
                            {ticket.category ? (
                              <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] text-slate-400">
                                {ticket.category}
                              </span>
                            ) : null}
                            {ticket.isDemo ? (
                              <span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-[11px] text-amber-300">
                                演示工单
                              </span>
                            ) : null}
                            <span className="text-[11px] text-slate-500">{ticket.id}</span>
                          </div>

                          <h2 className="mt-3 text-base font-bold">{ticket.title}</h2>
                          <p className="mt-2 text-sm leading-6 text-slate-400">
                            {ticket.description}
                          </p>

                          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-400">
                            <span className="flex items-center gap-1.5">
                              <Icon name="monitor" className="size-3.5" />
                              {ticket.deviceType}
                            </span>
                            <span className="flex items-center gap-1.5">
                              <Icon name="building" className="size-3.5" />
                              {ticket.dorm}
                            </span>
                            <span className="flex items-center gap-1.5">
                              <Icon name="clock" className="size-3.5" />
                              预约 {ticket.appointment || "未填写"}
                            </span>
                          </div>

                          {role !== "student" ? (
                            <div className="mt-3 rounded-xl bg-white/[0.04] px-3 py-2 text-xs text-slate-300">
                              {ticket.studentName} · {ticket.contact}
                              {ticket.assignedTechnician
                                ? ` · 负责人 ${ticket.assignedTechnician}`
                                : " · 尚未接单"}
                            </div>
                          ) : ticket.assignedTechnician ? (
                            <p className="mt-3 text-xs text-[#a89bff]">
                              负责人：{ticket.assignedTechnician}
                            </p>
                          ) : null}

                          {ticket.repairNote ? (
                            <div className="mt-3 rounded-xl bg-white/[0.04] px-3 py-2.5 text-xs leading-5 text-slate-300">
                              <span className="font-bold text-slate-100">维修记录：</span>
                              {ticket.repairNote}
                            </div>
                          ) : null}

                          {ticket.diagnosis ? (
                            <details className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                              <summary className="cursor-pointer text-xs font-bold text-[#a89bff]">
                                查看提交时的 AI 问诊依据
                              </summary>
                              <div className="mt-3 space-y-2 text-xs leading-5 text-slate-300">
                                <p className="font-semibold">{ticket.diagnosis.summary}</p>
                                {ticket.diagnosis.likelyCauses.length > 0 ? (
                                  <p>
                                    <span className="text-slate-500">可能原因：</span>
                                    {ticket.diagnosis.likelyCauses.join("；")}
                                  </p>
                                ) : null}
                                {ticket.diagnosis.suggestedActions.length > 0 ? (
                                  <p>
                                    <span className="text-slate-500">曾建议的排查：</span>
                                    {ticket.diagnosis.suggestedActions.join("；")}
                                  </p>
                                ) : null}
                                {ticket.diagnosis.sources.length > 0 ? (
                                  <p>
                                    <span className="text-slate-500">知识依据：</span>
                                    {ticket.diagnosis.sources
                                      .map((source) => `${source.faultType} ${source.confidence}%`)
                                      .join("；")}
                                  </p>
                                ) : null}
                                {ticket.diagnosis.conversation ? (
                                  <details>
                                    <summary className="cursor-pointer text-slate-400">
                                      展开完整问诊记录
                                    </summary>
                                    <pre className="mt-2 whitespace-pre-wrap font-sans text-[11px] leading-5 text-slate-400">
                                      {ticket.diagnosis.conversation}
                                    </pre>
                                  </details>
                                ) : null}
                              </div>
                            </details>
                          ) : null}

                          {role === "student" && ticket.status === "pending_confirmation" ? (
                            <div className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4">
                              <p className="text-sm font-bold text-emerald-200">维修员说已经处理好了</p>
                              <p className="mt-1 text-xs leading-5 text-slate-400">
                                请先根据维修记录确认设备是否恢复。系统不会替学生自动把工单结束。
                              </p>
                              <div className="mt-3 flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={busyId === ticket.id}
                                  onClick={() => void patchTicket(ticket.id, "confirm")}
                                  className="primary-button py-2.5"
                                >
                                  <Icon name="check" className="size-4" />
                                  确认已经解决
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === ticket.id}
                                  onClick={() => void patchTicket(ticket.id, "reopen")}
                                  className="secondary-button py-2.5"
                                >
                                  问题仍未解决
                                </button>
                              </div>
                            </div>
                          ) : null}

                          {role === "student" &&
                          ticket.status === "completed" &&
                          !ticket.evaluation ? (
                            <button
                              type="button"
                              disabled={busyId === ticket.id}
                              onClick={() => void patchTicket(ticket.id, "reopen")}
                              className="mt-3 text-xs font-semibold text-amber-300"
                            >
                              使用后发现问题仍在？重新打开工单
                            </button>
                          ) : null}

                          {role === "student" && ticket.status === "completed" ? (
                            <EvaluationPanel
                              ticket={ticket}
                              onSubmit={async (rating, comment) => {
                                await patchTicket(ticket.id, "evaluate", {
                                  evaluation: { rating, comment },
                                });
                              }}
                            />
                          ) : null}

                          {ticket.events && ticket.events.length > 0 ? (
                            <details className="mt-3 text-xs text-slate-400">
                              <summary className="cursor-pointer font-semibold text-slate-300">
                                处理记录（{ticket.events.length}）
                              </summary>
                              <ol className="mt-3 space-y-2 border-l border-white/10 pl-4">
                                {ticket.events.map((event, index) => (
                                  <li key={`${event.type}-${event.at}-${index}`}>
                                    <span className="text-slate-200">
                                      {EVENT_LABELS[event.type]}
                                    </span>
                                    <span className="mx-2 text-slate-600">·</span>
                                    {event.actor}
                                    <span className="mx-2 text-slate-600">·</span>
                                    {formatDate(event.at)}
                                    {event.note ? (
                                      <p className="mt-0.5 text-slate-500">{event.note}</p>
                                    ) : null}
                                  </li>
                                ))}
                              </ol>
                            </details>
                          ) : null}
                        </div>

                        <div>
                          <div className="flex items-center">
                            {STATUS_STEPS.map((step, index) => (
                              <div
                                key={step.value}
                                className="flex flex-1 items-center last:flex-none"
                              >
                                <div className="flex flex-col items-center">
                                  <span
                                    className={`grid size-6 place-items-center rounded-full text-[10px] font-bold ${
                                      index <= currentStep
                                        ? "bg-[#7c6cff] text-white"
                                        : "border border-white/15 text-slate-500"
                                    }`}
                                  >
                                    {index < currentStep ? (
                                      <Icon name="check" className="size-3" />
                                    ) : (
                                      index + 1
                                    )}
                                  </span>
                                  <span className="mt-1.5 whitespace-nowrap text-[10px] text-slate-500">
                                    {step.label}
                                  </span>
                                </div>
                                {index < STATUS_STEPS.length - 1 ? (
                                  <span
                                    className={`mx-2 mb-5 h-px flex-1 ${
                                      index < currentStep ? "bg-[#7c6cff]" : "bg-white/10"
                                    }`}
                                  />
                                ) : null}
                              </div>
                            ))}
                          </div>

                          {role === "technician" && ticket.status === "pending" ? (
                            <Link
                              href="/technician"
                              className="secondary-button mt-4 w-full"
                            >
                              前往工作台接单
                            </Link>
                          ) : null}
                          {role === "student" && ticket.status === "pending" ? (
                            <p className="mt-4 rounded-xl bg-amber-400/10 px-3 py-2 text-xs leading-5 text-amber-200">
                              工单已进入维修队列，等待维修员接单。
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
