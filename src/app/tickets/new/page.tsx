"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/page-header";
import {
  useAuth,
  useAuthorizedFetch,
  useRequireAuth,
} from "@/lib/auth-context";
import { clearDiagnosisTicketDraft, readDiagnosisTicketDraft } from "@/lib/diagnosis-draft";
import type { TicketDiagnosisSnapshot, TicketPriority } from "@/lib/types";

const DEVICE_TYPES = ["笔记本电脑", "台式电脑", "平板电脑", "显示器", "其他设备"];
const TIME_SLOTS = ["09:00-11:00", "11:00-13:00", "14:00-16:00", "16:00-18:00", "19:00-21:00"];

function todayForInput(): string {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

function NewTicketForm() {
  const router = useRouter();
  const authorizedFetch = useAuthorizedFetch();
  const { session } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [draftApplied, setDraftApplied] = useState(false);
  const [diagnosis, setDiagnosis] = useState<TicketDiagnosisSnapshot | undefined>();
  const [form, setForm] = useState({
    title: "",
    deviceType: "笔记本电脑",
    studentName: "",
    contact: "",
    dorm: "",
    description: "",
    appointmentDate: "",
    appointmentSlot: TIME_SLOTS[0],
    priority: "medium" as TicketPriority,
  });

  useEffect(() => {
    if (!session) return;
    setForm((current) => ({
      ...current,
      studentName: current.studentName || session.displayName,
      contact: current.contact || session.email || "",
    }));
  }, [session]);

  useEffect(() => {
    const draft = readDiagnosisTicketDraft();
    if (!draft) return;

    setDiagnosis(draft.diagnosis);
    setForm((current) => ({
      ...current,
      title: draft.title,
      deviceType: draft.deviceType,
      description: draft.description,
      priority: draft.priority,
    }));
    setDraftApplied(true);
  }, []);

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const response = await authorizedFetch("/api/tickets", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          appointment: form.appointmentDate
            ? `${form.appointmentDate} ${form.appointmentSlot}`
            : "",
          diagnosis,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        throw new Error(data.error ?? "工单提交失败，请稍后重试");
      }

      clearDiagnosisTicketDraft();
      router.push("/tickets?created=1");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "工单提交失败，请稍后重试",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="SUBMIT REPAIR REQUEST"
        title="提交维修工单"
        description="只填写一次。诊断结果会和你的故障描述一起交给维修员，不需要再重复说明。"
        action={
          <Link href="/tickets" className="secondary-button">
            <Icon name="clipboard" className="size-4" />
            我的工单
          </Link>
        }
      />

      {draftApplied ? (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm sm:flex-row sm:items-center">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
            <Icon name="check" className="size-4" />
          </span>
          <div className="flex-1">
            <p className="font-bold text-emerald-200">已带入 AI 问诊结果</p>
            <p className="mt-0.5 text-xs text-slate-400">
              故障现象、初步原因、安全建议和完整问诊记录会随工单一起保存。
            </p>
          </div>
          <Link href="/diagnosis" className="text-xs font-semibold text-[#a89bff]">
            返回修改
          </Link>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="grid gap-5 lg:grid-cols-[1fr_19rem]">
        <div className="space-y-5">
          <section className="surface-card p-5 sm:p-7">
            <div className="mb-6 flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-[#7c6cff]/15 text-sm font-bold text-[#a89bff]">
                1
              </span>
              <div>
                <h2 className="font-bold">告诉维修员哪里出了问题</h2>
                <p className="mt-0.5 text-xs text-slate-400">越具体，出发前准备越充分</p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="title" className="field-label">
                  故障标题 <span className="text-rose-400">*</span>
                </label>
                <input
                  id="title"
                  required
                  maxLength={60}
                  value={form.title}
                  onChange={(event) => updateField("title", event.target.value)}
                  className="field-input"
                  placeholder="例如：开机后风扇噪音很大"
                />
              </div>
              <div>
                <label htmlFor="deviceType" className="field-label">
                  设备类型 <span className="text-rose-400">*</span>
                </label>
                <select
                  id="deviceType"
                  required
                  value={form.deviceType}
                  onChange={(event) => updateField("deviceType", event.target.value)}
                  className="field-input"
                >
                  {DEVICE_TYPES.map((device) => (
                    <option key={device}>{device}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="priority" className="field-label">
                  紧急程度
                </label>
                <select
                  id="priority"
                  value={form.priority}
                  onChange={(event) => updateField("priority", event.target.value)}
                  className="field-input"
                >
                  <option value="low">普通 · 不影响基本使用</option>
                  <option value="medium">较急 · 影响学习使用</option>
                  <option value="high">紧急 · 已无法使用</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="description" className="field-label">
                  故障描述 <span className="text-rose-400">*</span>
                </label>
                <textarea
                  id="description"
                  required
                  minLength={10}
                  maxLength={1000}
                  rows={5}
                  value={form.description}
                  onChange={(event) => updateField("description", event.target.value)}
                  className="field-input resize-y"
                  placeholder="描述故障发生时间、具体表现、是否出现过报错，以及已经尝试过的方法…"
                />
                <p className="mt-2 text-right text-[11px] text-slate-500">
                  {form.description.length}/1000
                </p>
              </div>
            </div>
          </section>

          <section className="surface-card p-5 sm:p-7">
            <div className="mb-6 flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-[#7c6cff]/15 text-sm font-bold text-[#a89bff]">
                2
              </span>
              <div>
                <h2 className="font-bold">约定联系方式和上门时间</h2>
                <p className="mt-0.5 text-xs text-slate-400">维修员接单后可直接联系并按时到场</p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="studentName" className="field-label">
                  你的称呼 <span className="text-rose-400">*</span>
                </label>
                <input
                  id="studentName"
                  required
                  maxLength={40}
                  value={form.studentName}
                  onChange={(event) => updateField("studentName", event.target.value)}
                  className="field-input"
                  placeholder="例如：林同学"
                />
              </div>
              <div>
                <label htmlFor="contact" className="field-label">
                  联系方式 <span className="text-rose-400">*</span>
                </label>
                <input
                  id="contact"
                  required
                  maxLength={80}
                  value={form.contact}
                  onChange={(event) => updateField("contact", event.target.value)}
                  className="field-input"
                  placeholder="手机号、微信号或邮箱"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="dorm" className="field-label">
                  宿舍楼号 / 房间号 <span className="text-rose-400">*</span>
                </label>
                <input
                  id="dorm"
                  required
                  maxLength={100}
                  value={form.dorm}
                  onChange={(event) => updateField("dorm", event.target.value)}
                  className="field-input"
                  placeholder="例如：紫荆 3 号楼 402"
                />
              </div>
              <div>
                <label htmlFor="appointmentDate" className="field-label">
                  上门日期 <span className="text-rose-400">*</span>
                </label>
                <input
                  id="appointmentDate"
                  required
                  type="date"
                  min={todayForInput()}
                  value={form.appointmentDate}
                  onChange={(event) => updateField("appointmentDate", event.target.value)}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="appointmentSlot" className="field-label">
                  时间段 <span className="text-rose-400">*</span>
                </label>
                <select
                  id="appointmentSlot"
                  required
                  value={form.appointmentSlot}
                  onChange={(event) => updateField("appointmentSlot", event.target.value)}
                  className="field-input"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot}>{slot}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>
        </div>

        <aside>
          <div className="surface-card sticky top-24 p-5">
            <h2 className="text-sm font-bold">提交后会怎样？</h2>
            <ol className="mt-4 space-y-4 text-xs leading-5 text-slate-400">
              {[
                "维修员在工作台看到同一张工单并接单",
                "你能在“我的工单”看到负责人和维修记录",
                "维修员提交结果后，由你确认是否真正解决",
                "确认完成后可以评价；未解决可以重新打开",
              ].map((text, index) => (
                <li key={text} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#7c6cff]/15 text-[11px] font-bold text-[#a89bff]">
                    {index + 1}
                  </span>
                  {text}
                </li>
              ))}
            </ol>

            {error ? (
              <p className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="primary-button mt-5 w-full disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "正在提交…" : "提交维修工单"}
              <Icon name="arrow-right" className="size-4" />
            </button>
            <p className="mt-3 text-center text-[11px] leading-5 text-slate-500">
              工单会绑定到当前登录账号，换设备后重新登录仍可查看和确认。
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}

export default function NewTicketPage() {
  const authorized = useRequireAuth("student");

  if (!authorized) {
    return (
      <div className="surface-card mx-auto max-w-md p-10 text-center">
        <Icon name="lock" className="mx-auto size-7 text-[#a89bff]" />
        <p className="mt-4 text-sm font-bold">正在校验学生登录状态…</p>
        <p className="mt-1 text-xs text-slate-400">
          提交工单前需要登录，未登录时不会创建匿名工单。
        </p>
      </div>
    );
  }

  return <NewTicketForm />;
}
