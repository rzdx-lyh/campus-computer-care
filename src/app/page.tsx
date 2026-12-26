"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";

const STEPS = [
  {
    number: "01",
    title: "把问题说清楚",
    text: "用日常语言描述黑屏、蓝屏、断网或异响，AI 只追问真正影响判断的条件。",
    icon: "message" as const,
  },
  {
    number: "02",
    title: "先看能不能自己解决",
    text: "得到安全、可执行的排查步骤，同时知道结论来自哪条知识依据。",
    icon: "sparkles" as const,
  },
  {
    number: "03",
    title: "需要维修时只提交一次",
    text: "问诊记录自动带入工单，维修员直接接手，处理进度由学生本人确认。",
    icon: "clipboard" as const,
  },
];

const FEATURE_ENTRIES = [
  {
    href: "/checkup",
    title: "电脑体检",
    description: "读取浏览器可见的设备信息，并作为可选上下文带入问诊。",
    icon: "activity" as const,
  },
  {
    href: "/diagnosis",
    title: "AI 诊断",
    description: "用日常语言描述故障，多轮追问后给出排查建议和知识依据。",
    icon: "sparkles" as const,
  },
  {
    href: "/graph",
    title: "知识图谱",
    description: "按故障类型、现象和可能原因浏览校园电脑排障知识。",
    icon: "graph" as const,
  },
  {
    href: "/tickets/new",
    title: "提交工单",
    description: "直接填写设备、联系方式和预约时间，提交维修申请。",
    icon: "plus" as const,
  },
  {
    href: "/tickets",
    title: "我的工单",
    description: "查看接单、维修、确认和评价进度。",
    icon: "clipboard" as const,
  },
];

export default function HomePage() {
  return (
    <div className="space-y-6">
      <section className="grid items-stretch gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="surface-card relative overflow-hidden p-7 sm:p-10">
          <div className="absolute inset-0 bg-[radial-gradient(600px_300px_at_15%_0%,rgba(124,108,255,0.18),transparent_70%)]" />
          <div className="relative">
            <span className="kicker">
              <span className="size-1.5 rounded-full bg-[#3ddc97]" />
              校园电脑问诊与报修
            </span>
            <h1 className="mt-5 max-w-2xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
              先问清楚，
              <span className="gradient-text">再决定要不要修。</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-slate-400 sm:text-base">
              不需要懂专业术语。说出电脑哪里不对，系统帮助完成判断；确实需要上门时，
              再把同一份记录直接交给维修员。
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/diagnosis" className="primary-button">
                <Icon name="sparkles" className="size-4" />
                描述我的问题
              </Link>
              <Link href="/tickets" className="secondary-button">
                <Icon name="clipboard" className="size-4" />
                查看我的工单
              </Link>
            </div>

          </div>
        </div>

        <div className="surface-card flex flex-col justify-between p-6 sm:p-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#a89bff]">
              ONE REQUEST, THREE ROLES
            </p>
            <h2 className="mt-2 text-xl font-bold">一次采集，三方复用</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              学生不重复描述，维修员不重复询问，管理员不接收手工上传的旧数据。
            </p>
          </div>

          <div className="mt-7 space-y-5">
            {[
              ["学生", "描述一次，看到真实处理进度"],
              ["维修员", "接单即看到完整故障和问诊记录"],
              ["管理员", "直接看到积压、超时和高频故障"],
            ].map(([role, text], index) => (
              <div key={role} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#7c6cff]/15 text-xs font-bold text-[#a89bff]">
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-bold">{role}</p>
                  <p className="mt-0.5 text-xs leading-5 text-slate-400">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="surface-card p-6 sm:p-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#a89bff]">
              ALL FEATURES
            </p>
            <h2 className="mt-1 text-xl font-bold">全部功能入口</h2>
          </div>
          <span className="text-xs text-slate-500">
            原有页面全部保留，可自由选择使用顺序
          </span>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {FEATURE_ENTRIES.map((entry) => (
            <Link
              key={entry.href}
              href={entry.href}
              className="group rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition hover:-translate-y-0.5 hover:border-[#7c6cff]/40 hover:bg-[#7c6cff]/10"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-[#7c6cff]/15 text-[#a89bff]">
                <Icon name={entry.icon} className="size-5" />
              </span>
              <h3 className="mt-4 font-bold">{entry.title}</h3>
              <p className="mt-2 text-xs leading-5 text-slate-400">
                {entry.description}
              </p>
              <span className="mt-4 flex items-center gap-1 text-xs font-semibold text-[#a89bff]">
                打开页面
                <Icon name="arrow-right" className="size-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="surface-card p-6 sm:p-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#a89bff]">
              SIMPLE WORKFLOW
            </p>
            <h2 className="mt-1 text-xl font-bold">从“电脑坏了”到问题解决</h2>
          </div>
          <span className="text-xs text-slate-500">推荐按这条流程完成一次报修</span>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {STEPS.map((step) => (
            <article
              key={step.number}
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
            >
              <div className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-xl bg-[#7c6cff]/15 text-[#a89bff]">
                  <Icon name={step.icon} className="size-5" />
                </span>
                <span className="text-xs font-bold tracking-widest text-slate-600">
                  {step.number}
                </span>
              </div>
              <h3 className="mt-5 font-bold">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">{step.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-[#7c6cff]/20 bg-[#7c6cff]/10 px-5 py-4 text-sm leading-6 text-slate-300 sm:flex sm:items-center sm:justify-between sm:gap-5">
        <p>
          <span className="font-bold text-[#b7adff]">这里不做什么：</span>
          不根据电脑配置给“健康分”，不把人当成必须经过维修员才能解决问题的对象。
          能安全自行解决的，系统会直接告诉学生。
        </p>
        <Link href="/diagnosis" className="ghost-button mt-3 shrink-0 sm:mt-0">
          开始问诊 <Icon name="arrow-right" className="size-4" />
        </Link>
      </section>
    </div>
  );
}
