"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/page-header";
import { RoleGate } from "@/components/role-gate";
import rawKnowledgeBase from "../../../knowledge-base/data/knowledge_base.json";

interface KnowledgeEntry {
  故障类型: string;
  现象关键词: string[];
  追问问题: string[];
  可能原因: string[];
  排查步骤: string[];
  紧急程度: string;
}

const KNOWLEDGE_BASE = rawKnowledgeBase as KnowledgeEntry[];
const INITIAL_GROUP_TYPE = KNOWLEDGE_BASE[0]?.故障类型 ?? null;

function diagnosisHref(query: string): string {
  return `/diagnosis?q=${encodeURIComponent(query.slice(0, 500))}`;
}

function urgencyClass(urgency: string): string {
  if (urgency === "高") {
    return "border-rose-400/25 bg-rose-400/10 text-rose-300";
  }
  if (urgency === "中") {
    return "border-amber-400/25 bg-amber-400/10 text-amber-300";
  }
  return "border-emerald-400/25 bg-emerald-400/10 text-emerald-300";
}

export default function GraphPage() {
  const [openType, setOpenType] = useState<string | null>(INITIAL_GROUP_TYPE);
  const groupRefs = useRef(new Map<string, HTMLDetailsElement>());
  const grouped = new Map<string, KnowledgeEntry[]>();
  for (const entry of KNOWLEDGE_BASE) {
    const list = grouped.get(entry.故障类型) ?? [];
    list.push(entry);
    grouped.set(entry.故障类型, list);
  }

  const groups = Array.from(grouped.entries());
  const relationshipNodeCount = KNOWLEDGE_BASE.reduce(
    (total, entry) =>
      total +
      Math.max(1, entry.现象关键词.length) +
      Math.max(1, entry.可能原因.length),
    0,
  );

  const handleToggle = (type: string) => {
    const nextOpenType = openType === type ? null : type;
    setOpenType(nextOpenType);
    if (!nextOpenType) return;

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const target = groupRefs.current.get(type);
        if (!target) return;

        const siteHeader = document.querySelector<HTMLElement>("header");
        const headerHeight = siteHeader?.getBoundingClientRect().height ?? 0;
        const stickyOffset = headerHeight + 16;
        const top =
          window.scrollY + target.getBoundingClientRect().top - stickyOffset;
        const reduceMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;

        window.scrollTo({
          top: Math.max(0, top),
          behavior: reduceMotion ? "auto" : "smooth",
        });
      });
    });
  };

  return (
    <RoleGate allow={["student"]}>
      <div>
        <PageHeader
          eyebrow="FAULT KNOWLEDGE MAP"
          title="故障知识图谱"
          description="按故障类型查看现象与可能原因，点击任一条维修线索可带着问题进入诊断。"
          action={
            <Link href="/diagnosis" className="primary-button">
              <Icon name="sparkles" className="size-4" />
              打开故障诊断
            </Link>
          }
        />

        <div className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
          {[
            [groups.length, "故障类型", "按现象归组"],
            [KNOWLEDGE_BASE.length, "知识条目", "来自本地知识库"],
            [relationshipNodeCount, "关联节点", "现象与可能原因"],
          ].map(([value, label, note]) => (
            <div
              key={String(label)}
              className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3"
            >
              <p className="text-2xl font-bold tabular-nums text-slate-100">
                {value}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-slate-300">
                {label}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">{note}</p>
            </div>
          ))}
        </div>

        <section className="surface-card overflow-hidden">
          <div className="flex flex-col gap-2 border-b border-white/10 px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-100">知识关系</h2>
              <p className="mt-1 text-xs text-slate-500">
                故障类型、知识条目、现象与可能原因按同一条维修线索排列
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#7c6cff]" />
                故障类型
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-300" />
                现象
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-amber-300" />
                可能原因
              </span>
            </div>
          </div>

          <div className="divide-y divide-white/10">
            {groups.map(([type, entries], groupIndex) => (
              <details
                key={type}
                ref={(node) => {
                  if (node) {
                    groupRefs.current.set(type, node);
                  } else {
                    groupRefs.current.delete(type);
                  }
                }}
                className="group"
                open={openType === type}
              >
                <summary
                  aria-expanded={openType === type}
                  onClick={(event) => {
                    event.preventDefault();
                    handleToggle(type);
                  }}
                  className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 transition hover:bg-white/[0.035] [&::-webkit-details-marker]:hidden"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#7c6cff]/15 text-xs font-bold tabular-nums text-[#c0b8ff]">
                    {String(groupIndex + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1 text-sm font-bold text-slate-100">
                    {type}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-slate-500">
                    {entries.length} 条知识
                  </span>
                  <Icon
                    name="arrow-right"
                    className="size-4 shrink-0 rotate-90 text-slate-500 transition group-open:-rotate-90"
                  />
                </summary>

                <div className="border-t border-white/5 bg-black/10">
                  {entries.map((entry, entryIndex) => {
                    const symptom = entry.现象关键词[0] ?? entry.故障类型;
                    const cause = entry.可能原因[0] ?? "需要现场检测确认";
                    return (
                      <article
                        key={`${type}-${symptom}-${entryIndex}`}
                        className="grid gap-3 px-5 py-4 lg:grid-cols-[1.05fr_1fr_1fr] lg:items-stretch"
                      >
                        <Link
                          href={diagnosisHref(`${entry.故障类型} ${symptom}`)}
                          className="rounded-xl border border-[#7c6cff]/25 bg-[#7c6cff]/[0.07] px-4 py-3 transition hover:border-[#a69bff]/55 hover:bg-[#7c6cff]/10"
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#c0b8ff]">
                              {entry.故障类型}
                            </span>
                            <span
                              className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${urgencyClass(entry.紧急程度)}`}
                            >
                              紧急程度 {entry.紧急程度}
                            </span>
                          </span>
                          <span className="mt-2 block text-xs leading-5 text-slate-300">
                            {entry.现象关键词.slice(0, 3).join(" / ")}
                          </span>
                          <span className="mt-2 block text-[11px] text-slate-500">
                            {entry.排查步骤.length} 步排查 · 点击进入诊断
                          </span>
                        </Link>

                        <Link
                          href={diagnosisHref(symptom)}
                          className="rounded-xl border border-white/10 bg-white/[0.035] px-4 py-3 transition hover:border-emerald-400/35 hover:bg-emerald-400/[0.06]"
                        >
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                            现象
                          </span>
                          <span className="mt-2 block text-xs leading-5 text-slate-300">
                            {symptom}
                          </span>
                        </Link>

                        <Link
                          href={diagnosisHref(`${entry.故障类型} ${cause}`)}
                          className="rounded-xl border border-white/10 bg-white/[0.035] px-4 py-3 transition hover:border-amber-400/35 hover:bg-amber-400/[0.06]"
                        >
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                            可能原因
                          </span>
                          <span className="mt-2 block text-xs leading-5 text-slate-300">
                            {cause}
                          </span>
                        </Link>
                      </article>
                    );
                  })}
                </div>
              </details>
            ))}
          </div>
        </section>
      </div>
    </RoleGate>
  );
}
