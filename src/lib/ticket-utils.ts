import type { Ticket, TicketStatus } from "@/lib/types";

const FAULT_RULES: Array<{ label: string; pattern: RegExp }> = [
  {
    label: "网络连接",
    pattern: /wifi|wi-fi|网络|断网|掉线|连不上|延迟|认证/i,
  },
  {
    label: "系统软件",
    pattern: /蓝屏|系统|更新|重启|崩溃|卡顿|软件|驱动|病毒/i,
  },
  {
    label: "散热问题",
    pattern: /风扇|发烫|发热|噪音|温度|清灰/i,
  },
  {
    label: "开机与供电",
    pattern: /无法开机|开不了机|黑屏|电源|电池|充电/i,
  },
  {
    label: "硬件外设",
    pattern: /键盘|鼠标|接口|屏幕|硬盘|主板|内存/i,
  },
];

export function classifyFault(title: string, description: string): string {
  const content = `${title} ${description}`;
  return FAULT_RULES.find((item) => item.pattern.test(content))?.label ?? "其他问题";
}

export function parseAppointmentStart(appointment?: string): number | null {
  if (!appointment) return null;
  const match = appointment.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/);
  if (!match) return null;
  const timestamp = Date.parse(`${match[1]}T${match[2]}:00+08:00`);
  return Number.isFinite(timestamp) ? timestamp : null;
}

export function isTicketOverdue(ticket: Ticket, now = Date.now()): boolean {
  if (ticket.status === "completed" || ticket.status === "pending_confirmation") {
    return false;
  }
  const appointmentStart = parseAppointmentStart(ticket.appointment);
  return appointmentStart !== null && appointmentStart < now;
}

export function activeTicketStatus(status: TicketStatus): boolean {
  return status === "pending" || status === "repairing";
}
