import fs from "node:fs";
import path from "node:path";
import { DEMO_TICKETS } from "@/lib/mock-data";
import { classifyFault } from "@/lib/ticket-utils";
import type {
  Ticket,
  TicketDiagnosisSnapshot,
  TicketEvaluation,
  TicketEvent,
  TicketPriority,
  TicketStatus,
} from "@/lib/types";

const FILE_NAME = "tickets.json";

export interface CreateTicketInput {
  title: string;
  description: string;
  deviceType: string;
  dorm: string;
  studentId: string;
  studentName: string;
  contact: string;
  priority: TicketPriority;
  appointment: string;
  diagnosis?: TicketDiagnosisSnapshot;
}

export type TicketMutation =
  | {
      action: "claim";
      actor: string;
    }
  | {
      action: "save_note";
      actor: string;
      repairNote: string;
    }
  | {
      action: "ready";
      actor: string;
      repairNote?: string;
    }
  | {
      action: "reopen";
      actor: string;
      note?: string;
    }
  | {
      action: "confirm";
      actor: string;
    }
  | {
      action: "evaluate";
      actor: string;
      evaluation: TicketEvaluation;
    };

let mutationQueue: Promise<void> = Promise.resolve();

function filePath(): string {
  return path.join(process.cwd(), "data", FILE_NAME);
}

function readTicketsFromDisk(): Ticket[] | null {
  try {
    const raw = fs.readFileSync(filePath(), "utf-8");
    const parsed = JSON.parse(raw) as Ticket[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeTickets(tickets: Ticket[]): void {
  const target = filePath();
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temporary = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(tickets, null, 2), "utf-8");
  fs.renameSync(temporary, target);
}

export function listTickets(): Ticket[] {
  const stored = readTicketsFromDisk();
  if (stored && stored.length > 0) {
    return [...stored].sort((left, right) =>
      right.createdAt.localeCompare(left.createdAt),
    );
  }

  const seeded = DEMO_TICKETS.map((ticket) => ({ ...ticket }));
  try {
    writeTickets(seeded);
  } catch {
    // 只读环境中仍返回演示数据，保证页面可用。
  }
  return [...seeded].sort((left, right) =>
    right.createdAt.localeCompare(left.createdAt),
  );
}

function enqueueMutation<T>(task: () => T): Promise<T> {
  const run = mutationQueue.then(task, task);
  mutationQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function createTicketId(): string {
  const now = new Date();
  const datePart = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("");
  const randomPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `TICKET-${datePart}-${randomPart}`;
}

export function createTicket(input: CreateTicketInput): Promise<Ticket> {
  return enqueueMutation(() => {
    const tickets = listTickets();
    const now = new Date().toISOString();
    const ticket: Ticket = {
      id: createTicketId(),
      title: input.title,
      description: input.description,
      deviceType: input.deviceType,
      dorm: input.dorm,
      studentId: input.studentId,
      studentName: input.studentName,
      contact: input.contact,
      category: classifyFault(input.title, input.description),
      status: "pending",
      priority: input.priority,
      createdAt: now,
      updatedAt: now,
      repairNote: "",
      appointment: input.appointment,
      diagnosis: input.diagnosis,
      events: [{ type: "created", at: now, actor: "学生" }],
    };
    writeTickets([ticket, ...tickets]);
    return ticket;
  });
}

export function getTicket(id: string): Ticket | null {
  return listTickets().find((ticket) => ticket.id === id) ?? null;
}

export function mutateTicket(
  id: string,
  mutation: TicketMutation,
): Promise<Ticket | null> {
  return enqueueMutation(() => {
    const tickets = listTickets();
    const index = tickets.findIndex((ticket) => ticket.id === id);
    if (index < 0) return null;

    const current = tickets[index];
    const now = new Date().toISOString();
    let nextStatus: TicketStatus = current.status;
    let nextRepairNote = current.repairNote;
    let nextEvaluation = current.evaluation;
    let nextReadyAt = current.readyAt;
    let nextConfirmedAt = current.studentConfirmedAt;
    let nextReopenedCount = current.reopenedCount;
    let assignedTechnician = current.assignedTechnician;
    let acceptedAt = current.acceptedAt;
    let event: TicketEvent = {
      type: "note_saved",
      at: now,
      actor: mutation.actor,
    };

    switch (mutation.action) {
      case "claim":
        nextStatus = "repairing";
        assignedTechnician = mutation.actor;
        acceptedAt = now;
        event = { type: "claimed", at: now, actor: mutation.actor };
        break;
      case "save_note":
        nextRepairNote = mutation.repairNote;
        event = { type: "note_saved", at: now, actor: mutation.actor };
        break;
      case "ready":
        nextStatus = "pending_confirmation";
        nextRepairNote = mutation.repairNote || current.repairNote;
        nextReadyAt = now;
        event = { type: "ready", at: now, actor: mutation.actor };
        break;
      case "reopen":
        nextStatus = "repairing";
        nextReopenedCount = (current.reopenedCount ?? 0) + 1;
        nextConfirmedAt = undefined;
        nextReadyAt = undefined;
        event = {
          type: "reopened",
          at: now,
          actor: mutation.actor,
          note: mutation.note,
        };
        break;
      case "confirm":
        nextStatus = "completed";
        nextConfirmedAt = now;
        event = { type: "confirmed", at: now, actor: mutation.actor };
        break;
      case "evaluate":
        nextEvaluation = mutation.evaluation;
        event = {
          type: "evaluated",
          at: now,
          actor: mutation.actor,
          note: `${mutation.evaluation.rating} 星`,
        };
        break;
    }

    const updated: Ticket = {
      ...current,
      status: nextStatus,
      repairNote: nextRepairNote,
      evaluation: nextEvaluation,
      assignedTechnician,
      acceptedAt,
      readyAt: nextReadyAt,
      studentConfirmedAt: nextConfirmedAt,
      reopenedCount: nextReopenedCount,
      updatedAt: now,
      events: [...(current.events ?? []), event],
    };

    const next = [...tickets];
    next[index] = updated;
    writeTickets(next);
    return updated;
  });
}
