import type { NextRequest } from "next/server";
import type { AuthSession } from "@/lib/auth-types";
import {
  CloudBaseAuthError,
  getRequestSession,
} from "@/lib/cloudbase-server";
import {
  createTicket,
  type CreateTicketInput,
  listTickets,
  mutateTicket,
  type TicketMutation,
} from "@/lib/ticket-store";
import type {
  TicketDiagnosisSnapshot,
  TicketEvaluation,
  TicketPriority,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function authErrorResponse(error: unknown): Response {
  if (error instanceof CloudBaseAuthError) {
    return Response.json(
      { error: error.message },
      { status: error.status, headers: NO_STORE },
    );
  }
  return Response.json(
    { error: "身份校验失败，请稍后重试。" },
    { status: 503, headers: NO_STORE },
  );
}

function text(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function priority(value: unknown): TicketPriority {
  return value === "low" || value === "high" ? value : "medium";
}

function diagnosis(value: unknown): TicketDiagnosisSnapshot | undefined {
  if (!value || typeof value !== "object") return undefined;
  const source = value as Record<string, unknown>;
  const stringArray = (item: unknown, limit: number) =>
    Array.isArray(item)
      ? item
          .filter((entry): entry is string => typeof entry === "string")
          .map((entry) => entry.trim().slice(0, 500))
          .filter(Boolean)
          .slice(0, limit)
      : [];
  const sources = Array.isArray(source.sources)
    ? source.sources
        .filter(
          (item): item is Record<string, unknown> =>
            Boolean(item && typeof item === "object"),
        )
        .map((item): TicketDiagnosisSnapshot["sources"][number] => ({
          faultType: text(item.faultType, 80),
          confidence:
            typeof item.confidence === "number" && Number.isFinite(item.confidence)
              ? Math.max(0, Math.min(100, item.confidence))
              : 0,
          title: text(item.title, 160) || undefined,
          kind:
            item.kind === "knowledge_base" || item.kind === "web"
              ? item.kind
              : undefined,
          url: text(item.url, 500) || undefined,
        }))
        .filter((item) => item.faultType)
        .slice(0, 6)
    : [];

  const summary = text(source.summary, 1000);
  if (!summary) return undefined;

  return {
    summary,
    riskLevel:
      source.riskLevel === "high" || source.riskLevel === "medium"
        ? source.riskLevel
        : "low",
    likelyCauses: stringArray(source.likelyCauses, 6),
    suggestedActions: stringArray(source.suggestedActions, 8),
    originalDescription: text(source.originalDescription, 2000),
    conversation: text(source.conversation, 12000),
    sources,
    ragConfidence:
      typeof source.ragConfidence === "number" &&
      Number.isFinite(source.ragConfidence)
        ? Math.max(0, Math.min(100, source.ragConfidence))
        : undefined,
    degraded: source.degraded === true,
  };
}

export async function GET(req: NextRequest) {
  let session: AuthSession;
  try {
    session = await getRequestSession(req);
  } catch (error) {
    return authErrorResponse(error);
  }

  const tickets = listTickets();
  const result =
    session.role === "technician" || session.role === "admin"
      ? tickets
      : tickets.filter(
          (ticket) => !ticket.isDemo && ticket.studentId === session.uid,
        );

  return Response.json({ tickets: result }, { status: 200, headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  let session: AuthSession;
  try {
    session = await getRequestSession(req);
  } catch (error) {
    return authErrorResponse(error);
  }
  if (session.role !== "student") {
    return Response.json(
      { error: "只有学生账号可以提交维修工单。" },
      { status: 403, headers: NO_STORE },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json(
      { error: "请求内容不是合法 JSON" },
      { status: 400, headers: NO_STORE },
    );
  }

  const input: CreateTicketInput = {
    title: text(body.title, 60),
    description: text(body.description, 1000),
    deviceType: text(body.deviceType, 30),
    dorm: text(body.dorm, 100),
    studentId: session.uid,
    studentName: text(body.studentName, 40),
    contact: text(body.contact, 80),
    priority: priority(body.priority),
    appointment: text(body.appointment, 50),
    diagnosis: diagnosis(body.diagnosis),
  };

  if (
    !input.title ||
    input.description.length < 10 ||
    !input.deviceType ||
    !input.dorm ||
    !input.studentName ||
    !input.contact ||
    !input.appointment
  ) {
    return Response.json(
      { error: "请完整填写故障、个人信息、宿舍和预约时间" },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    const ticket = await createTicket(input);
    return Response.json({ ticket }, { status: 201, headers: NO_STORE });
  } catch {
    return Response.json(
      { error: "工单保存失败，请稍后重试" },
      { status: 500, headers: NO_STORE },
    );
  }
}

function evaluation(value: unknown): TicketEvaluation | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Record<string, unknown>;
  if (
    typeof source.rating !== "number" ||
    !Number.isInteger(source.rating) ||
    source.rating < 1 ||
    source.rating > 5
  ) {
    return null;
  }
  return {
    rating: source.rating as TicketEvaluation["rating"],
    comment: text(source.comment, 100),
    createdAt: new Date().toISOString(),
  };
}

export async function PATCH(req: NextRequest) {
  let session: AuthSession;
  try {
    session = await getRequestSession(req);
  } catch (error) {
    return authErrorResponse(error);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json(
      { error: "请求内容不是合法 JSON" },
      { status: 400, headers: NO_STORE },
    );
  }

  const id = text(body.id, 80);
  const action = text(body.action, 30);

  if (!id) {
    return Response.json(
      { error: "缺少工单编号" },
      { status: 400, headers: NO_STORE },
    );
  }

  const tickets = listTickets();
  const current = tickets.find((ticket) => ticket.id === id);
  if (!current) {
    return Response.json(
      { error: "工单不存在" },
      { status: 404, headers: NO_STORE },
    );
  }

  const isStudentOwner =
    session.role === "student" &&
    !current.isDemo &&
    current.studentId === session.uid;
  let mutation: TicketMutation | null = null;

  if (action === "claim" && session?.role === "technician") {
    if (current.status !== "pending") {
      return Response.json(
        { error: "该工单已被其他维修员接单" },
        { status: 409, headers: NO_STORE },
      );
    }
    mutation = { action: "claim", actor: session.displayName };
  } else if (action === "save_note" && session?.role === "technician") {
    if (current.status !== "repairing") {
      return Response.json(
        { error: "只有维修中的工单可以保存维修记录" },
        { status: 409, headers: NO_STORE },
      );
    }
    mutation = {
      action: "save_note",
      actor: session.displayName,
      repairNote: text(body.repairNote, 2000),
    };
  } else if (action === "ready" && session?.role === "technician") {
    if (current.status !== "repairing") {
      return Response.json(
        { error: "只有维修中的工单可以提交学生确认" },
        { status: 409, headers: NO_STORE },
      );
    }
    const repairNote = text(body.repairNote, 2000);
    if (repairNote.length < 4 && current.repairNote.trim().length < 4) {
      return Response.json(
        { error: "提交学生确认前，请先填写有效的维修记录" },
        { status: 400, headers: NO_STORE },
      );
    }
    mutation = {
      action: "ready",
      actor: session.displayName,
      repairNote: repairNote || current.repairNote,
    };
  } else if (action === "reopen" && isStudentOwner) {
    if (
      (current.status !== "pending_confirmation" &&
        current.status !== "completed") ||
      current.evaluation
    ) {
      return Response.json(
        { error: "当前状态不能重新打开" },
        { status: 409, headers: NO_STORE },
      );
    }
    mutation = {
      action: "reopen",
      actor: "学生",
      note: text(body.note, 500) || "学生反馈问题仍未解决",
    };
  } else if (action === "confirm" && isStudentOwner) {
    if (current.status !== "pending_confirmation") {
      return Response.json(
        { error: "只有等待确认的工单可以确认完成" },
        { status: 409, headers: NO_STORE },
      );
    }
    mutation = { action: "confirm", actor: "学生" };
  } else if (action === "evaluate" && isStudentOwner) {
    if (current.status !== "completed" || current.evaluation) {
      return Response.json(
        { error: "只有刚完成且尚未评价的工单可以评价" },
        { status: 409, headers: NO_STORE },
      );
    }
    const nextEvaluation = evaluation(body.evaluation);
    if (!nextEvaluation) {
      return Response.json(
        { error: "请选择 1 至 5 星评分" },
        { status: 400, headers: NO_STORE },
      );
    }
    mutation = {
      action: "evaluate",
      actor: "学生",
      evaluation: nextEvaluation,
    };
  }

  if (!mutation) {
    return Response.json(
      { error: "没有权限执行该操作" },
      { status: 403, headers: NO_STORE },
    );
  }

  try {
    const ticket = await mutateTicket(id, mutation);
    return Response.json({ ticket }, { status: 200, headers: NO_STORE });
  } catch {
    return Response.json(
      { error: "工单更新失败，请稍后重试" },
      { status: 500, headers: NO_STORE },
    );
  }
}
