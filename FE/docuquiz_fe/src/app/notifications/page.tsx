"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/layout/page-shell";
import {
  emitNotificationsChanged,
  getNotificationVisual,
} from "@/components/layout/notification-bell";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import {
  cn,
  formatDateTime,
  formatRelativeTime,
  isSafeInternalPath,
} from "@/lib/utils";
import { notificationService } from "@/services";
import type {
  NotificationListResponse,
  NotificationResponse,
} from "@/types/api";

export default function NotificationsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [data, setData] = React.useState<NotificationListResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [unreadOnly, setUnreadOnly] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [markingAll, setMarkingAll] = React.useState(false);

  React.useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authLoading, isAuthenticated, router]);

  const fetchNotifications = React.useCallback(
    async (
      targetUnreadOnly: boolean,
      targetPage: number,
      isManual = false
    ) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await notificationService.getMyNotifications({
          unreadOnly: targetUnreadOnly ? true : undefined,
          page: targetPage,
          pageSize: 15,
        });
        setData(res.data);
      } catch (err) {
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Không thể tải danh sách thông báo."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  React.useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    notificationService
      .getMyNotifications({
        unreadOnly: unreadOnly ? true : undefined,
        page,
        pageSize: 15,
      })
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Không thể tải danh sách thông báo."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, unreadOnly, page]);

  const handleMarkAsRead = async (item: NotificationResponse) => {
    if (item.isRead) return;
    try {
      await notificationService.markAsRead(item.id);
      emitNotificationsChanged();
      await fetchNotifications(unreadOnly, page);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Không thể đánh dấu đã đọc."
      );
    }
  };

  const handleOpenItem = async (item: NotificationResponse) => {
    if (!item.isRead) {
      try {
        await notificationService.markAsRead(item.id);
        emitNotificationsChanged();
      } catch {
        // Proceed navigating even if mark-read fails
      }
    }
    if (isSafeInternalPath(item.linkUrl)) {
      router.push(item.linkUrl);
    } else if (!item.isRead) {
      await fetchNotifications(unreadOnly, page);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (!data || data.unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await notificationService.markAllAsRead();
      emitNotificationsChanged();
      toast.success("Đã đánh dấu tất cả thông báo là đã đọc.");
      await fetchNotifications(unreadOnly, 1);
      setPage(1);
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

  const handleDelete = async (item: NotificationResponse) => {
    try {
      await notificationService.deleteNotification(item.id);
      emitNotificationsChanged();
      toast.success("Đã xóa thông báo.");
      await fetchNotifications(unreadOnly, page);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể xóa thông báo."
      );
    }
  };

  if (authLoading || !isAuthenticated) {
    return (
      <PageShell variant="workspace">
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell variant="workspace">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header Card */}
        <div className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card/90 p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Bell className="h-5 w-5 text-primary" aria-hidden="true" />
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Trung tâm thông báo
              </h1>
              {data && data.unreadCount > 0 && (
                <Badge variant="ai" className="font-mono tabular-nums">
                  {data.unreadCount} chưa đọc
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              Cập nhật về đánh giá bộ đề, lượt AI, thanh toán VNPay và kết quả
              kiểm duyệt.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fetchNotifications(unreadOnly, page, true)}
              disabled={refreshing}
            >
              <RefreshCw
                className={cn("h-4 w-4", refreshing && "animate-spin")}
                aria-hidden="true"
              />
              Làm mới
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleMarkAllAsRead}
              disabled={!data || data.unreadCount === 0 || markingAll}
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              Đánh dấu tất cả đã đọc
            </Button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setUnreadOnly(false);
                setPage(1);
              }}
              className={cn(
                "cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors",
                !unreadOnly
                  ? "border-primary bg-primary/10 text-primary font-semibold"
                  : "border-border bg-card text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
              )}
            >
              Tất cả {!unreadOnly && data ? `(${data.totalCount})` : ""}
            </button>
            <button
              type="button"
              onClick={() => {
                setUnreadOnly(true);
                setPage(1);
              }}
              className={cn(
                "cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors",
                unreadOnly
                  ? "border-primary bg-primary/10 text-primary font-semibold"
                  : "border-border bg-card text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
              )}
            >
              Chưa đọc {data ? `(${data.unreadCount})` : ""}
            </button>
          </div>
        </div>

        {/* Notifications List */}
        <Card className="border-border/80 bg-card/95 overflow-hidden">
          <CardContent className="p-0">
            {loading ? (
              <div className="space-y-3 p-5">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-20 w-full rounded-xl" />
                ))}
              </div>
            ) : !data || data.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-16 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
                  <Bell className="h-6 w-6" aria-hidden="true" />
                </span>
                <p className="text-base font-semibold text-foreground">
                  {unreadOnly
                    ? "Không còn thông báo nào chưa đọc."
                    : "Bạn chưa có thông báo nào."}
                </p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Khi có người đánh giá bộ đề, nạp Credit thành công hoặc hệ
                  thống làm mới lượt AI, thông báo sẽ hiện ở đây.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border/70">
                {data.items.map((item) => {
                  const visual = getNotificationVisual(item.type);
                  const Icon = visual.icon;
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5 transition-colors hover:bg-secondary/35",
                        !item.isRead && "bg-primary/[0.04]"
                      )}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3.5">
                        <span
                          className={cn(
                            "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                            visual.badgeClass
                          )}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p
                              className={cn(
                                "text-[15px] text-foreground",
                                !item.isRead ? "font-bold" : "font-semibold"
                              )}
                            >
                              {item.title}
                            </p>
                            {!item.isRead && (
                              <span className="inline-flex items-center rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground">
                                Mới
                              </span>
                            )}
                            <Badge variant="outline" className="text-[11px]">
                              {visual.label}
                            </Badge>
                          </div>

                          <p className="text-sm leading-relaxed text-muted-foreground">
                            {item.message}
                          </p>

                          <p className="pt-0.5 text-xs text-muted-foreground/80">
                            {formatRelativeTime(item.createdAt)} ·{" "}
                            {formatDateTime(item.createdAt)}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-start">
                        {item.linkUrl && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenItem(item)}
                          >
                            <span>Xem</span>
                            <ArrowUpRight
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </Button>
                        )}
                        {!item.isRead && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 text-primary hover:bg-primary/10"
                            onClick={() => handleMarkAsRead(item)}
                            title="Đánh dấu đã đọc"
                            aria-label="Đánh dấu đã đọc"
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 text-muted-foreground hover:bg-destructive-surface hover:text-destructive"
                          onClick={() => handleDelete(item)}
                          title="Xóa thông báo"
                          aria-label="Xóa thông báo"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Trang{" "}
              <span className="font-mono font-semibold text-foreground">
                {data.page}
              </span>{" "}
              /{" "}
              <span className="font-mono font-semibold text-foreground">
                {data.totalPages}
              </span>
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Trước
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}
