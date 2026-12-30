"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Coins,
  CreditCard,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { Pagination } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import {
  formatDateTime,
  formatVnd,
  getOrderStatusLabel,
  isSafeExternalHttpsUrl,
} from "@/lib/utils";
import { paymentService } from "@/services";
import type {
  CreditPackageResponse,
  PaymentOrderResponse,
  PaymentOrderStatus,
} from "@/types/api";

function orderStatusVariant(status: PaymentOrderStatus) {
  switch (status) {
    case "Paid":
      return "success" as const;
    case "Pending":
      return "warning" as const;
    case "Expired":
      return "secondary" as const;
  }
}

export default function CreditsPage() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();

  const [packages, setPackages] = React.useState<CreditPackageResponse[]>([]);
  const [loadingPackages, setLoadingPackages] = React.useState(true);
  const [packagesError, setPackagesError] = React.useState<string | null>(null);
  const [buyingCode, setBuyingCode] = React.useState<string | null>(null);

  const [orders, setOrders] = React.useState<PaymentOrderResponse[]>([]);
  const [ordersPage, setOrdersPage] = React.useState(1);
  const [ordersTotalPages, setOrdersTotalPages] = React.useState(1);
  const [ordersTotalCount, setOrdersTotalCount] = React.useState(0);
  const [loadingOrders, setLoadingOrders] = React.useState(false);

  const loadPackages = React.useCallback(async () => {
    setLoadingPackages(true);
    setPackagesError(null);
    try {
      const res = await paymentService.getPackages();
      setPackages(res.data);
    } catch (err) {
      setPackagesError(
        err instanceof ApiError
          ? err.message
          : "Không thể tải danh sách gói Credit."
      );
    } finally {
      setLoadingPackages(false);
    }
  }, []);

  const loadOrders = React.useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingOrders(true);
    try {
      const res = await paymentService.getMyOrders(ordersPage, 8);
      setOrders(res.data.items);
      setOrdersTotalPages(res.data.totalPages);
      setOrdersTotalCount(res.data.totalCount);
    } catch {
      // Handled gracefully
    } finally {
      setLoadingOrders(false);
    }
  }, [isAuthenticated, ordersPage]);

  React.useEffect(() => {
    let active = true;
    paymentService
      .getPackages()
      .then((res) => {
        if (active) setPackages(res.data);
      })
      .catch((err) => {
        if (active) {
          setPackagesError(
            err instanceof ApiError
              ? err.message
              : "Không thể tải danh sách gói Credit."
          );
        }
      })
      .finally(() => {
        if (active) setLoadingPackages(false);
      });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    paymentService
      .getMyOrders(ordersPage, 8)
      .then((res) => {
        if (!active) return;
        setOrders(res.data.items);
        setOrdersTotalPages(res.data.totalPages);
        setOrdersTotalCount(res.data.totalCount);
      })
      .catch(() => {
        // Handled gracefully
      })
      .finally(() => {
        if (active) setLoadingOrders(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, ordersPage]);

  const handleBuy = async (pkg: CreditPackageResponse) => {
    if (!isAuthenticated) {
      toast.info("Vui lòng đăng nhập để mua gói Credit.");
      router.push("/login");
      return;
    }

    setBuyingCode(pkg.code);
    try {
      const res = await paymentService.createOrder(pkg.code);
      const order = res.data;
      if (order.paymentUrl) {
        if (!isSafeExternalHttpsUrl(order.paymentUrl)) {
          toast.error("Đường dẫn thanh toán không hợp lệ. Vui lòng thử lại.");
          return;
        }
        toast.success("Đang chuyển sang cổng thanh toán VNPay...");
        window.location.assign(order.paymentUrl);
      } else {
        toast.success(`Đã tạo đơn hàng ${order.orderCode}.`);
        await loadOrders();
      }
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Không thể tạo đơn thanh toán VNPay."
      );
    } finally {
      setBuyingCode(null);
    }
  };

  return (
    <PageShell variant="workspace">
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <Badge variant="warning">
              <Coins className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Credit vĩnh viễn — Không hết hạn</span>
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Nạp Credit tạo Quiz AI
            </h1>
            <p className="max-w-2xl text-sm sm:text-base text-muted-foreground">
              Hệ thống luôn ưu tiên dùng hết{" "}
              <span className="font-medium text-foreground">
                5 lượt miễn phí mỗi ngày
              </span>{" "}
              trước, sau đó mới trừ vào Credit bạn đã mua. Thanh toán an toàn qua
              cổng VNPay.
            </p>
          </div>

          {isAuthenticated && user && (
            <Card className="border-primary/25">
              <CardContent className="flex items-center gap-4 px-4 py-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Miễn phí hôm nay</p>
                  <p className="font-mono font-bold text-primary tabular-nums">
                    {user.quota.dailyFreeRemaining}/{user.quota.dailyFreeLimit}
                  </p>
                </div>
                <span className="h-8 w-px bg-border" />
                <div>
                  <p className="text-xs text-muted-foreground">Credit hiện có</p>
                  <p className="font-mono font-bold text-foreground tabular-nums">
                    {user.quota.paidCredits} lượt
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Packages Grid */}
        {loadingPackages ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <Card key={n}>
                <CardContent className="p-6 space-y-4">
                  <Skeleton className="h-6 w-32" />
                  <Skeleton className="h-9 w-40" />
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-10 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : packagesError ? (
          <Card>
            <CardContent className="py-12 text-center space-y-3">
              <p className="text-sm text-destructive">{packagesError}</p>
              <Button variant="outline" size="sm" onClick={loadPackages}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Thử lại</span>
              </Button>
            </CardContent>
          </Card>
        ) : packages.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Hiện chưa có gói Credit nào đang mở bán.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {packages.map((pkg, idx) => {
              const isHighlighted = idx === 1;
              const pricePerCredit = Math.round(pkg.amountVnd / pkg.credits);

              return (
                <Card
                  key={pkg.id}
                  className={
                    isHighlighted
                      ? "flex flex-col border-primary ring-1 ring-primary/30 shadow-sm"
                      : "flex flex-col"
                  }
                >
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={isHighlighted ? "default" : "secondary"}>
                        {pkg.code}
                      </Badge>
                      {isHighlighted && <Badge variant="ai">Phổ biến</Badge>}
                    </div>
                    <CardTitle className="mt-2 text-xl">{pkg.name}</CardTitle>
                    {pkg.description && (
                      <CardDescription>{pkg.description}</CardDescription>
                    )}
                  </CardHeader>

                  <CardContent className="flex-1 space-y-4">
                    <div>
                      <p className="text-3xl font-bold font-mono tabular-nums text-foreground">
                        {formatVnd(pkg.amountVnd)}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground font-mono tabular-nums">
                        +{pkg.credits} Credit AI (~{formatVnd(pricePerCredit)}/lượt)
                      </p>
                    </div>

                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li className="flex items-center gap-2">
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-success"
                          aria-hidden="true"
                        />
                        <span>Cộng ngay {pkg.credits} lượt tạo AI vào tài khoản</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Zap
                          className="h-4 w-4 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <span>Không có hạn sử dụng, dùng cho mọi chế độ AI</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <ShieldCheck
                          className="h-4 w-4 shrink-0 text-info"
                          aria-hidden="true"
                        />
                        <span>Không trừ lượt nếu AI gặp lỗi xử lý</span>
                      </li>
                    </ul>
                  </CardContent>

                  <CardFooter>
                    <Button
                      type="button"
                      size="lg"
                      variant={isHighlighted ? "default" : "outline"}
                      className="w-full"
                      disabled={buyingCode === pkg.code}
                      onClick={() => handleBuy(pkg)}
                    >
                      {buyingCode === pkg.code ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <CreditCard className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>Thanh toán qua VNPay</span>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}

        {/* Order History */}
        {isAuthenticated && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-bold tracking-tight">
                Lịch sử giao dịch của bạn
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={loadOrders}
                disabled={loadingOrders}
              >
                <RefreshCw
                  className={
                    loadingOrders ? "h-4 w-4 animate-spin" : "h-4 w-4"
                  }
                  aria-hidden="true"
                />
                <span>Làm mới</span>
              </Button>
            </div>

            <Card>
              <CardContent className="p-0">
                {loadingOrders ? (
                  <div className="p-6 space-y-3">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : orders.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">
                    Bạn chưa có giao dịch mua Credit nào.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-[15px]">
                      <thead className="border-b border-border bg-muted/60 text-left text-sm text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3 font-medium">Mã đơn</th>
                          <th className="px-4 py-3 font-medium">Credit</th>
                          <th className="px-4 py-3 font-medium">Số tiền</th>
                          <th className="px-4 py-3 font-medium">Trạng thái</th>
                          <th className="px-4 py-3 font-medium">Thời gian</th>
                          <th className="px-4 py-3 font-medium text-right">
                            Thao tác
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {orders.map((order) => (
                          <tr key={order.id} className="hover:bg-secondary/30">
                            <td className="px-4 py-3 font-mono text-xs font-semibold">
                              {order.orderCode}
                            </td>
                            <td className="px-4 py-3 font-mono tabular-nums">
                              +{order.creditsAdded}
                            </td>
                            <td className="px-4 py-3 font-mono tabular-nums font-medium">
                              {formatVnd(order.amountVnd)}
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant={orderStatusVariant(order.status)}>
                                {getOrderStatusLabel(order.status)}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-xs text-muted-foreground">
                              {formatDateTime(order.paidAt ?? order.createdAt)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {order.status === "Pending" && order.paymentUrl ? (
                                <Button size="sm" variant="outline" asChild>
                                  <a href={order.paymentUrl}>
                                    <span>Thanh toán</span>
                                    <ExternalLink
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  </a>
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
                )}
              </CardContent>
            </Card>

            <Pagination
              page={ordersPage}
              totalPages={ordersTotalPages}
              totalCount={ordersTotalCount}
              onPageChange={setOrdersPage}
            />
          </section>
        )}
      </div>
    </PageShell>
  );
}
