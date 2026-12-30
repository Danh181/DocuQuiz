import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type {
  DeckReportReason,
  DeckReportStatus,
  DeckSourceType,
  PaymentOrderStatus,
  UserStatus,
} from "@/types/api";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatVnd(amount: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatRelativeTime(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "—";
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "Vừa xong";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return "Hôm qua";
  if (diffDay < 7) return `${diffDay} ngày trước`;
  return formatDate(dateStr);
}

export function getFieldError(
  errors: Record<string, string[]> | undefined,
  field: string
): string | undefined {
  if (!errors) return undefined;
  const direct = errors[field];
  if (direct?.length) return direct[0];
  const lower = field.toLowerCase();
  for (const [k, v] of Object.entries(errors)) {
    if (k.toLowerCase() === lower && v.length) {
      return v[0];
    }
  }
  return undefined;
}

export function getSourceTypeLabel(type: DeckSourceType): string {
  switch (type) {
    case "Manual":
      return "Nhập tay";
    case "DocWithKey":
      return "Tài liệu có đáp án";
    case "RawDoc":
      return "Giáo trình AI";
    case "Images":
      return "Ảnh chụp AI";
  }
}

export function getOrderStatusLabel(status: PaymentOrderStatus): string {
  switch (status) {
    case "Pending":
      return "Chờ thanh toán";
    case "Paid":
      return "Đã thanh toán";
    case "Expired":
      return "Hết hạn";
  }
}

export function getUserStatusLabel(status: UserStatus): string {
  switch (status) {
    case "Active":
      return "Hoạt động";
    case "Locked":
      return "Đã khóa";
    case "Deleted":
      return "Đã xóa";
  }
}

export function getReportReasonLabel(reason: DeckReportReason): string {
  switch (reason) {
    case "Spam":
      return "Spam / Quảng cáo";
    case "InappropriateContent":
      return "Nội dung không phù hợp";
    case "CopyrightViolation":
      return "Vi phạm bản quyền";
    case "IncorrectAnswers":
      return "Đáp án sai lệch nhiều";
    case "Other":
      return "Lý do khác";
  }
}

export function getReportStatusLabel(status: DeckReportStatus): string {
  switch (status) {
    case "Pending":
      return "Chờ xử lý";
    case "Dismissed":
      return "Đã bỏ qua";
    case "Resolved":
      return "Đã xử lý";
  }
}

export function getDocumentKindLabel(kind?: string): string {
  switch (kind) {
    case "ScannedPdf":
      return "PDF bản scan (AI đọc ảnh)";
    case "ImageOnlyDocx":
      return "DOCX dạng ảnh (AI đọc ảnh)";
    case "TextBased":
    default:
      return "Tài liệu văn bản";
  }
}

export function getOptionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

export function getCorrectIndices(question: {
  correctOptionIndex: number;
  correctOptionIndices?: readonly number[] | null;
}): number[] {
  if (question.correctOptionIndices && question.correctOptionIndices.length > 0) {
    return [...new Set(question.correctOptionIndices)].sort((a, b) => a - b);
  }
  return [question.correctOptionIndex];
}

export function isMultiSelectQuestion(question: {
  isMultipleChoice?: boolean;
  correctOptionIndex: number;
  correctOptionIndices?: readonly number[] | null;
}): boolean {
  if (typeof question.isMultipleChoice === "boolean") {
    return question.isMultipleChoice;
  }
  return getCorrectIndices(question).length > 1;
}

export function isAnswerExactMatch(
  selected: readonly number[] | undefined,
  correct: readonly number[]
): boolean {
  if (!selected || selected.length !== correct.length) return false;
  const set = new Set(selected);
  return correct.every((idx) => set.has(idx));
}

export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function isSafeInternalPath(url?: string | null): url is string {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.includes("\\")
  );
}

export function isSafeExternalHttpsUrl(url?: string | null): url is string {
  if (typeof url !== "string") return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}
