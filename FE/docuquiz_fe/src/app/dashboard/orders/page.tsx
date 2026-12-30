"use client";

import * as React from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  RefreshCw,
  Search,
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
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, type PagedResult } from "@/lib/api";
import {
  cn,
  formatDateTime,
  formatVnd,
  getOrderStatusLabel,
} from "@/lib/utils";
import { adminService } from "@/services";
import type {
  AdminPaymentOrderResponse,
  PaymentOrderStatus,
} from "@/types/api";

export default function AdminOrdersPage() {
  const [data, setData] =
    React.useState<PagedResult<AdminPaymentOrderResponse> | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");
  const [page, setPage] = React.useState(1);

  const [confirmingOrder, setConfirmingOrder] =
    React.useState<AdminPaymentOrderResponse | null>(null);
  const [submittingConfirm, setSubmittingConfirm] = React.useState(false);

  const fetchOrders = React.useCallback(
    async (
      targetPage: number,
      targetSearch: string,
      targetStatus: string,
      isManual = false
    ) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await adminService.getAllOrders({
          search: targetSearch.trim() || undefined,
          status:
            targetStatus === "ALL"
              ? undefined
              : (targetStatus as PaymentOrderStatus),
          page: targetPage,
          pageSize: 15,
        });
        setData(res.data);
      } catch (err) {
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Không thể tải danh sách đơn thanh toán."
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
      .getAllOrders({
        search: search.trim() || undefined,
        status:
          statusFilter === "ALL"
            ? undefined
            : (statusFilter as PaymentOrderStatus),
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
            : "Không thể tải danh sách đơn thanh toán."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, search, statusFilter]);

  const handleConfirmManual = async () => {
    if (!confirmingOrder) return;
    setSubmittingConfirm(true);
    try {
      await adminService.confirmOrderManually(confirmingOrder.orderCode);
      toast.success(
        `Đã xác nhận đơn ${confirmingOrder.orderCode} và cộng +${confirmingOrder.creditsAdded} Credit cho người dùng.`
      );
      setConfirmingOrder(null);
      await fetchOrders(page, search, statusFilter);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Không thể xác nhận đơn thanh toán."
      );
    } finally {
      setSubmittingConfirm(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card/90 p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" aria-hidden="true" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Đơn thanh toán VNPay
            </h1>
            {data && (
              <Badge variant="secondary" className="font-mono tabular-nums">
                {data.totalCount} giao dịch
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Tra cứu lịch sử đơn nạp Credit, lọc theo trạng thái và đối soát xác
            nhận thủ công khi cần.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => fetchOrders(page, search, statusFilter, true)}
          disabled={refreshing}
        >
          <RefreshCw
            className={cn("h-4 w-4", refreshing && "animate-spin")}
            aria-hidden="true"
          />
          Làm mới
        </Button>
      </div>

      {/* Filter Bar */}
      <Card className="border-border/80 bg-card/95">
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm theo mã đơn hàng hoặc email người dùng..."
                className="pl-9"
              />
            </div>

            <Select
              aria-label="Lọc theo trạng thái đơn"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-[185px]"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="Pending">Chờ thanh toán</option>
              <option value="Paid">Đã thanh toán</option>
              <option value="Expired">Hết hạn</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card className="border-border/80 bg-card/95">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Danh sách giao dịch</CardTitle>
          <CardDescription>
            Chỉ các đơn ở trạng thái Chờ thanh toán mới hỗ trợ xác nhận thủ công.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : !data || data.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Không có giao dịch nào phù hợp với bộ lọc hiện tại.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="py-2.5 pr-4 font-semibold">Mã đơn</th>
                      <th className="py-2.5 pr-4 font-semibold">Khách hàng</th>
                      <th className="py-2.5 pr-4 font-semibold">Credit</th>
                      <th className="py-2.5 pr-4 font-semibold">Số tiền</th>
                      <th className="py-2.5 pr-4 font-semibold">Trạng thái</th>
                      <th className="py-2.5 pr-4 font-semibold">
                        Tạo lúc / Thanh toán
                      </th>
                      <th className="py-2.5 text-right font-semibold">
                        Đối soát
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {data.items.map((o) => (
                      <tr
                        key={o.id}
                        className="transition-colors hover:bg-secondary/40"
                      >
                        <td className="py-3 pr-4 font-mono font-semibold text-foreground">
                          {o.orderCode}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-foreground">
                            {o.userDisplayName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {o.userEmail}
                          </p>
                        </td>
                        <td className="py-3 pr-4 font-mono tabular-nums text-foreground">
                          +{o.creditsAdded}
                        </td>
                        <td className="py-3 pr-4 font-mono font-semibold tabular-nums text-foreground">
                          {formatVnd(o.amountVnd)}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              o.status === "Paid"
                                ? "success"
                                : o.status === "Pending"
                                  ? "warning"
                                  : "secondary"
                            }
                          >
                            {getOrderStatusLabel(o.status)}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4 text-xs text-muted-foreground">
                          <p>Tạo: {formatDateTime(o.createdAt)}</p>
                          {o.paidAt && (
                            <p className="text-success-surface-foreground font-medium">
                              TT: {formatDateTime(o.paidAt)}
                            </p>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          {o.status === "Pending" ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setConfirmingOrder(o)}
                            >
                              <CheckCircle2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Xác nhận thủ công
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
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

      {/* Manual Confirmation Modal */}
      <Dialog
        open={Boolean(confirmingOrder)}
        onOpenChange={(open) => !open && setConfirmingOrder(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận thanh toán thủ công</DialogTitle>
            <DialogDescription>
              Bạn sắp đánh dấu đơn{" "}
              <span className="font-mono font-semibold text-foreground">
                {confirmingOrder?.orderCode}
              </span>{" "}
              ({formatVnd(confirmingOrder?.amountVnd ?? 0)}) là Đã thanh toán và
              cộng ngay{" "}
              <span className="font-semibold text-foreground">
                +{confirmingOrder?.creditsAdded} Credit
              </span>{" "}
              cho {confirmingOrder?.userDisplayName} (
              {confirmingOrder?.userEmail}).
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmingOrder(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              onClick={handleConfirmManual}
              disabled={submittingConfirm}
            >
              {submittingConfirm ? "Đang xác nhận..." : "Xác nhận & Cộng Credit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
