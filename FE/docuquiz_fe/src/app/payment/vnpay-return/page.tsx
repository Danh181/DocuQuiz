"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, Sparkles, XCircle } from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ApiError } from "@/lib/api";
import { formatDateTime, formatVnd } from "@/lib/utils";
import { paymentService } from "@/services";
import type { VnPayPaymentResultResponse } from "@/types/api";

function VnPayReturnContent() {
  const searchParams = useSearchParams();
  const { refreshUser } = useAuth();

  const paramsObj = React.useMemo(() => {
    const obj: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      obj[key] = value;
    });
    return obj;
  }, [searchParams]);

  const hasParams = Object.keys(paramsObj).length > 0;

  const [result, setResult] = React.useState<VnPayPaymentResultResponse | null>(
    null
  );
  const [error, setError] = React.useState<string | null>(
    hasParams ? null : "Không tìm thấy tham số kết quả thanh toán từ VNPay."
  );
  const [isLoading, setIsLoading] = React.useState(hasParams);

  React.useEffect(() => {
    if (!hasParams) return;

    let active = true;
    paymentService
      .verifyVnPayReturn(paramsObj)
      .then(async (res) => {
        if (!active) return;
        setResult(res.data);
        await refreshUser();
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Không thể xác thực kết quả thanh toán."
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [hasParams, paramsObj, refreshUser]);

  return (
    <div className="mx-auto max-w-lg px-4 py-14">
      <Card>
        <CardContent className="p-7 text-center space-y-5">
          {isLoading ? (
            <div className="py-8 space-y-3">
              <Loader2
                className="mx-auto h-10 w-10 animate-spin text-primary"
                aria-hidden="true"
              />
              <h1 className="text-lg font-semibold">
                Đang xác thực giao dịch VNPay...
              </h1>
              <p className="text-sm text-muted-foreground">
                Vui lòng chờ trong giây lát, không đóng trình duyệt.
              </p>
            </div>
          ) : error || !result ? (
            <>
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-destructive-surface text-destructive-surface-foreground">
                <XCircle className="h-8 w-8" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <h1 className="text-xl font-bold">Xác thực thanh toán thất bại</h1>
                <p className="text-sm text-muted-foreground">{error}</p>
              </div>
              <Button asChild>
                <Link href="/credits">Quay lại trang Nạp Credit</Link>
              </Button>
            </>
          ) : (
            <>
              <span
                className={
                  result.success
                    ? "mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-surface text-success-surface-foreground"
                    : "mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-destructive-surface text-destructive-surface-foreground"
                }
              >
                {result.success ? (
                  <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
                ) : (
                  <XCircle className="h-8 w-8" aria-hidden="true" />
                )}
              </span>

              <div className="space-y-1.5">
                <Badge variant={result.success ? "success" : "destructive"}>
                  {result.success ? "Thanh toán thành công" : "Giao dịch chưa hoàn tất"}
                </Badge>
                <h1 className="text-xl font-bold">{result.message}</h1>
              </div>

              <div className="rounded-xl border border-border bg-secondary/40 p-4 text-left text-sm space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Mã đơn hàng</span>
                  <span className="font-mono font-semibold">{result.orderCode}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Số tiền</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatVnd(result.amountVnd)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Credit nhận được</span>
                  <span className="font-mono font-semibold text-primary tabular-nums">
                    +{result.creditsAdded} lượt AI
                  </span>
                </div>
                {result.bankCode && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Ngân hàng</span>
                    <span className="font-mono">{result.bankCode}</span>
                  </div>
                )}
                {result.transactionNo && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Mã GD VNPay</span>
                    <span className="font-mono">{result.transactionNo}</span>
                  </div>
                )}
                {result.paidAt && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Thời gian</span>
                    <span>{formatDateTime(result.paidAt)}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap justify-center gap-3 pt-1">
                <Button asChild>
                  <Link href="/create">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Tạo Quiz AI ngay</span>
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/credits">Xem lịch sử đơn hàng</Link>
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function VnPayReturnPage() {
  return (
    <PageShell>
      <React.Suspense
        fallback={
          <div className="mx-auto max-w-lg px-4 py-14 text-center">
            <Loader2
              className="mx-auto h-8 w-8 animate-spin text-primary"
              aria-hidden="true"
            />
          </div>
        }
      >
        <VnPayReturnContent />
      </React.Suspense>
    </PageShell>
  );
}
