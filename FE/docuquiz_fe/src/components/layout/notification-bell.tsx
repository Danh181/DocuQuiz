"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  CheckCheck,
  CheckCircle2,
  Coins,
  EyeOff,
  Flag,
  Info,
  Sparkles,
  Star,
  Trash2,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { cn, formatRelativeTime, isSafeInternalPath } from "@/lib/utils";
import { notificationService } from "@/services";
import type { NotificationResponse, NotificationType } from "@/types/api";

export const NOTIFICATIONS_CHANGED_EVENT = "docuquiz:notifications-changed";

export function emitNotificationsChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_CHANGED_EVENT));
  }
}

export function getNotificationVisual(type: NotificationType): {
  icon: React.ComponentType<{ className?: string }>;
  badgeClass: string;
  label: string;
} {
  switch (type) {
    case "DeckRated":
      return {
        icon: Star,
        badgeClass: "bg-warning-surface text-warning-surface-foreground",
        label: "Đánh giá",
      };
    case "DeckUnpublished":
      return {
        icon: EyeOff,
        badgeClass: "bg-destructive-surface text-destructive-surface-foreground",
        label: "Kiểm duyệt",
      };
    case "ReportSubmitted":
      return {
        icon: Flag,
        badgeClass: "bg-info-surface text-info-surface-foreground",
        label: "Báo cáo",
      };
    case "ReportDismissed":
      return {
        icon: Info,
        badgeClass: "bg-secondary text-muted-foreground",
        label: "Phản hồi báo cáo",
      };
    case "ReportResolved":
      return {
        icon: CheckCircle2,
        badgeClass: "bg-success-surface text-success-surface-foreground",
        label: "Đã xử lý",
      };
    case "PaymentSucceeded":
      return {
        icon: Coins,
        badgeClass: "bg-success-surface text-success-surface-foreground",
        label: "Thanh toán",
      };
    case "QuotaDeducted":
      return {
        icon: Zap,
        badgeClass: "bg-primary/12 text-primary",
        label: "Lượt AI",
      };
    case "DailyQuotaReset":
    default:
      return {
        icon: Sparkles,
        badgeClass: "bg-ai-surface text-ai-surface-foreground",
        label: "Lượt miễn phí",
      };
  }
}

export function NotificationBell() {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  const [open, setOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [unreadOnly, setUnreadOnly] = React.useState(false);
  const [items, setItems] = React.useState<NotificationResponse[]>([]);
  const [loadingList, setLoadingList] = React.useState(false);
  const [markingAll, setMarkingAll] = React.useState(false);

  const containerRef = React.useRef<HTMLDivElement>(null);

  const loadUnreadCount = React.useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await notificationService.getUnreadCount();
      setUnreadCount(res.data.unreadCount);
    } catch {
      // Ignore background polling errors
    }
  }, [isAuthenticated]);

  const loadList = React.useCallback(
    async (filterUnread: boolean) => {
      if (!isAuthenticated) return;
      setLoadingList(true);
      try {
        const res = await notificationService.getMyNotifications({
          unreadOnly: filterUnread ? true : undefined,
          page: 1,
          pageSize: 8,
        });
        setItems(res.data.items);
        setUnreadCount(res.data.unreadCount);
      } catch {
        // Ignore silent fetch error inside popover
      } finally {
        setLoadingList(false);
      }
    },
    [isAuthenticated]
  );

  // Sync unread count on auth, route change, 60s interval, and custom event
  React.useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;

    const refresh = () => {
      notificationService
        .getUnreadCount()
        .then((res) => {
          if (active) setUnreadCount(res.data.unreadCount);
        })
        .catch(() => {});
    };

    refresh();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    }, 60_000);

    const handleCustomEvent = () => refresh();
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, handleCustomEvent);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener(
        NOTIFICATIONS_CHANGED_EVENT,
        handleCustomEvent
      );
    };
  }, [isAuthenticated, pathname]);

  // Close popover on outside click or Escape
  React.useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!isAuthenticated) return null;

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      void loadList(unreadOnly);
    }
  };

  const handleSwitchFilter = (nextUnreadOnly: boolean) => {
    setUnreadOnly(nextUnreadOnly);
    void loadList(nextUnreadOnly);
  };

  const handleClickItem = async (item: NotificationResponse) => {
    if (!item.isRead) {
      setItems((prev) =>
        unreadOnly
          ? prev.filter((n) => n.id !== item.id)
          : prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        await notificationService.markAsRead(item.id);
        emitNotificationsChanged();
      } catch {
        void loadUnreadCount();
      }
    }
    setOpen(false);
    if (isSafeInternalPath(item.linkUrl)) {
      router.push(item.linkUrl);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await notificationService.markAllAsRead();
      setUnreadCount(0);
      setItems((prev) =>
        unreadOnly ? [] : prev.map((n) => ({ ...n, isRead: true }))
      );
      emitNotificationsChanged();
      toast.success("Đã đánh dấu tất cả thông báo là đã đọc.");
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Không thể đánh dấu tất cả đã đọc."
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const handleDeleteItem = async (
    event: React.MouseEvent,
    item: NotificationResponse
  ) => {
    event.stopPropagation();
    setItems((prev) => prev.filter((n) => n.id !== item.id));
    if (!item.isRead) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    try {
      await notificationService.deleteNotification(item.id);
      emitNotificationsChanged();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể xóa thông báo."
      );
      void loadList(unreadOnly);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={handleToggle}
        aria-label={
          unreadCount > 0
            ? `Thông báo (${unreadCount} chưa đọc)`
            : "Thông báo"
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        className="relative"
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 font-mono text-[10px] font-bold text-destructive-foreground shadow-xs ring-2 ring-card">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div
          role="dialog"
          aria-label="Hộp thư thông báo"
          className="absolute right-0 mt-2.5 z-50 w-[370px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-border bg-card shadow-xl"
        >
          {/* Popover Header */}
          <div className="flex items-center justify-between gap-2 border-b border-border/80 px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-foreground">
                Thông báo
              </h2>
              {unreadCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary/12 px-1.5 font-mono text-xs font-bold text-primary">
                  {unreadCount}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleMarkAllAsRead}
              disabled={unreadCount === 0 || markingAll}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Đọc tất cả
            </button>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 border-b border-border/70 bg-secondary/35 px-3 py-2">
            <button
              type="button"
              onClick={() => handleSwitchFilter(false)}
              className={cn(
                "cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                !unreadOnly
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Tất cả
            </button>
            <button
              type="button"
              onClick={() => handleSwitchFilter(true)}
              className={cn(
                "cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                unreadOnly
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Chưa đọc {unreadCount > 0 ? `(${unreadCount})` : ""}
            </button>
          </div>

          {/* List Body */}
          <div className="studio-scroll max-h-[380px] overflow-y-auto divide-y divide-border/60">
            {loadingList ? (
              <div className="space-y-2.5 p-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                  <Bell className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="text-sm font-medium text-foreground">
                  {unreadOnly
                    ? "Bạn đã đọc hết mọi thông báo."
                    : "Chưa có thông báo nào."}
                </p>
                <p className="text-xs text-muted-foreground">
                  Các cập nhật về đánh giá bộ đề, lượt AI và thanh toán sẽ xuất
                  hiện tại đây.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const visual = getNotificationVisual(item.type);
                const Icon = visual.icon;
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleClickItem(item)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        void handleClickItem(item);
                      }
                    }}
                    className={cn(
                      "group relative flex cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/60",
                      !item.isRead && "bg-primary/[0.04]"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                        visual.badgeClass
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={cn(
                            "text-sm leading-snug text-foreground line-clamp-1",
                            !item.isRead ? "font-bold" : "font-medium"
                          )}
                        >
                          {item.title}
                        </p>
                        {!item.isRead && (
                          <span
                            aria-label="Chưa đọc"
                            className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary"
                          />
                        )}
                      </div>

                      <p className="text-xs leading-relaxed text-muted-foreground line-clamp-2">
                        {item.message}
                      </p>

                      <p className="pt-0.5 text-[11px] font-medium text-muted-foreground/80">
                        {formatRelativeTime(item.createdAt)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleDeleteItem(e, item)}
                      aria-label="Xóa thông báo"
                      className="mt-0.5 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground opacity-0 transition-all hover:bg-destructive-surface hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Popover Footer */}
          <div className="border-t border-border/80 bg-secondary/25 p-2">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
            >
              <span>Xem tất cả thông báo</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
