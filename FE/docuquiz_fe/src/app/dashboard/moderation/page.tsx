"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Flag,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, type PagedResult } from "@/lib/api";
import {
  cn,
  formatDateTime,
  getReportReasonLabel,
  getReportStatusLabel,
  getUserStatusLabel,
} from "@/lib/utils";
import { adminService } from "@/services";
import type {
  DeckReportItemResponse,
  DeckReportStatus,
  ModerationAction,
  ReportedDeckSummaryResponse,
} from "@/types/api";

export default function AdminModerationPage() {
  const [data, setData] =
    React.useState<PagedResult<ReportedDeckSummaryResponse> | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);

  const [statusFilter, setStatusFilter] =
    React.useState<DeckReportStatus>("Pending");
  const [page, setPage] = React.useState(1);

  const [selectedDeck, setSelectedDeck] =
    React.useState<ReportedDeckSummaryResponse | null>(null);
  const [deckReports, setDeckReports] = React.useState<
    DeckReportItemResponse[]
  >([]);
  const [loadingDetails, setLoadingDetails] = React.useState(false);
  const [resolving, setResolving] = React.useState(false);

  const fetchReports = React.useCallback(
    async (
      targetStatus: DeckReportStatus,
      targetPage: number,
      isManual = false
    ) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await adminService.getReportedDecks({
          status: targetStatus,
          page: targetPage,
          pageSize: 15,
        });
        setData(res.data);
      } catch (err) {
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Không thể tải danh sách báo cáo kiểm duyệt."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  React.useEffect(() => {
    let active = true;
    adminService
      .getReportedDecks({ status: statusFilter, page, pageSize: 15 })
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Không thể tải danh sách báo cáo kiểm duyệt."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, page]);

  const openReportDetails = async (deck: ReportedDeckSummaryResponse) => {
    setSelectedDeck(deck);
    setDeckReports([]);
    setLoadingDetails(true);
    try {
      const res = await adminService.getDeckReports(deck.deckId);
      setDeckReports(res.data);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Không thể tải chi tiết báo cáo."
      );
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleResolve = async (action: ModerationAction) => {
    if (!selectedDeck) return;
    setResolving(true);
    try {
      await adminService.resolveDeckReports(selectedDeck.deckId, action);
      toast.success("Đã xử lý báo cáo kiểm duyệt thành công.");
      setSelectedDeck(null);
      await fetchReports(statusFilter, page);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể xử lý báo cáo."
      );
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card/90 p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Flag className="h-5 w-5 text-primary" aria-hidden="true" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Kiểm duyệt báo cáo cộng đồng
            </h1>
            {data && (
              <Badge
                variant={
                  statusFilter === "Pending" && data.totalCount > 0
                    ? "destructive"
                    : "secondary"
                }
                className="font-mono tabular-nums"
              >
                {data.totalCount} bộ đề
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Xem chi tiết từng phản ánh của người dùng, kiểm tra bộ đề công khai
            và đưa ra quyết định xử lý.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => fetchReports(statusFilter, page, true)}
          disabled={refreshing}
        >
          <RefreshCw
            className={cn("h-4 w-4", refreshing && "animate-spin")}
            aria-hidden="true"
          />
          Làm mới
        </Button>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: "Pending", label: "Chờ xử lý" },
            { key: "Resolved", label: "Đã xử lý" },
            { key: "Dismissed", label: "Đã bỏ qua" },
          ] as { key: DeckReportStatus; label: string }[]
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setStatusFilter(item.key);
              setPage(1);
            }}
            className={cn(
              "cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors",
              statusFilter === item.key
                ? "border-primary bg-primary/10 text-primary font-semibold"
                : "border-border bg-card text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Reported Decks Table */}
      <Card className="border-border/80 bg-card/95">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Danh sách bộ đề ({getReportStatusLabel(statusFilter)})
          </CardTitle>
          <CardDescription>
            Nhấn &ldquo;Xem &amp; Xử lý&rdquo; để đọc chi tiết tất cả phản ánh
            cho bộ đề tương ứng.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <CheckCircle2
                className="h-9 w-9 text-success-surface-foreground"
                aria-hidden="true"
              />
              <p className="font-medium text-foreground">
                Không có bộ đề nào ở trạng thái{" "}
                {getReportStatusLabel(statusFilter).toLowerCase()}.
              </p>
              <p className="text-xs text-muted-foreground">
                Cộng đồng học tập đang hoạt động ổn định.
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="py-2.5 pr-4 font-semibold">Bộ đề</th>
                      <th className="py-2.5 pr-4 font-semibold">Chủ sở hữu</th>
                      <th className="py-2.5 pr-4 font-semibold">Hiển thị</th>
                      <th className="py-2.5 pr-4 font-semibold">Số báo cáo</th>
                      <th className="py-2.5 pr-4 font-semibold">
                        Báo cáo gần nhất
                      </th>
                      <th className="py-2.5 text-right font-semibold">
                        Thao tác
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {data.items.map((item) => (
                      <tr
                        key={item.deckId}
                        className="transition-colors hover:bg-secondary/40"
                      >
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-foreground">
                            {item.deckTitle}
                          </p>
                          <Link
                            href={`/share/${item.shareSlug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                          >
                            Mở xem bộ đề
                            <ExternalLink
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                          </Link>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-foreground">
                              {item.ownerDisplayName}
                            </p>
                            <Badge
                              variant={
                                item.ownerStatus === "Active"
                                  ? "secondary"
                                  : "warning"
                              }
                              className="text-[11px]"
                            >
                              {getUserStatusLabel(item.ownerStatus)}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {item.ownerEmail}
                          </p>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={item.isPublic ? "success" : "secondary"}
                          >
                            {item.isPublic ? "Công khai" : "Đã ẩn"}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              statusFilter === "Pending"
                                ? "destructive"
                                : "secondary"
                            }
                            className="font-mono tabular-nums"
                          >
                            {item.reportCount} báo cáo
                          </Badge>
                        </td>
                        <td className="py-3 pr-4 text-xs text-muted-foreground">
                          {formatDateTime(item.latestReportedAt)}
                        </td>
                        <td className="py-3 text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openReportDetails(item)}
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Xem &amp; Xử lý
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {data.totalPages > 1 && (
                <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-4">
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
            </>
          )}
        </CardContent>
      </Card>

      {/* Report Detail & Resolve Dialog */}
      <Dialog
        open={Boolean(selectedDeck)}
        onOpenChange={(open) => !open && setSelectedDeck(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Chi tiết báo cáo kiểm duyệt</DialogTitle>
            <DialogDescription>
              Bộ đề:{" "}
              <span className="font-semibold text-foreground">
                {selectedDeck?.deckTitle}
              </span>{" "}
              — Chủ sở hữu: {selectedDeck?.ownerDisplayName} (
              {selectedDeck?.ownerEmail})
            </DialogDescription>
          </DialogHeader>

          <div className="studio-scroll max-h-[55vh] space-y-3 overflow-y-auto pr-1">
            {loadingDetails ? (
              <div className="space-y-2.5">
                <Skeleton className="h-20 w-full rounded-xl" />
                <Skeleton className="h-20 w-full rounded-xl" />
              </div>
            ) : deckReports.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Không có dữ liệu chi tiết báo cáo.
              </p>
            ) : (
              deckReports.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-border bg-secondary/40 p-3.5 text-sm space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="warning">
                        {getReportReasonLabel(r.reason)}
                      </Badge>
                      <Badge
                        variant={
                          r.status === "Pending"
                            ? "destructive"
                            : r.status === "Resolved"
                              ? "success"
                              : "secondary"
                        }
                      >
                        {getReportStatusLabel(r.status)}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDateTime(r.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Người báo cáo:{" "}
                    <span className="font-medium text-foreground">
                      {r.reporterDisplayName}
                    </span>
                  </p>
                  {r.details && (
                    <p className="rounded-lg bg-card p-2.5 text-sm text-foreground">
                      {r.details}
                    </p>
                  )}
                  {r.reviewedByAdminDisplayName && (
                    <p className="text-xs text-muted-foreground">
                      Đã duyệt bởi{" "}
                      <span className="font-medium text-foreground">
                        {r.reviewedByAdminDisplayName}
                      </span>{" "}
                      vào {formatDateTime(r.reviewedAt)}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
            <Button
              type="button"
              variant="outline"
              disabled={resolving}
              onClick={() => handleResolve("Dismiss")}
            >
              Bỏ qua báo cáo
            </Button>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={resolving}
                onClick={() => handleResolve("Unpublish")}
              >
                Ẩn bộ đề khỏi cộng đồng
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={resolving}
                onClick={() => handleResolve("UnpublishAndLockOwner")}
              >
                Ẩn bộ đề &amp; Khóa tài khoản
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
