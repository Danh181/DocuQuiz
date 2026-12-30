"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Coins,
  CreditCard,
  Flag,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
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
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import {
  cn,
  formatDate,
  formatDateTime,
  formatVnd,
  getOrderStatusLabel,
} from "@/lib/utils";
import { adminService } from "@/services";
import type {
  AdminDashboardSummaryResponse,
  AdminPaymentOrderResponse,
  AdminRevenuePeriod,
  AdminRevenueReportResponse,
  RevenuePointResponse,
} from "@/types/api";

const PERIOD_COUNT_OPTIONS: Record<AdminRevenuePeriod, number[]> = {
  day: [7, 14, 30],
  week: [4, 8, 12],
  month: [6, 12],
};

const PERIOD_DEFAULT_COUNT: Record<AdminRevenuePeriod, number> = {
  day: 14,
  week: 8,
  month: 6,
};

const PERIOD_UNIT_LABEL: Record<AdminRevenuePeriod, string> = {
  day: "ngày",
  week: "tuần",
  month: "tháng",
};

function formatCompactVnd(value: number): string {
  if (value <= 0) return "0 đ";
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(1).replace(/\.0$/, "")} tỷ`;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")} tr`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)}k`;
  }
  return `${value} đ`;
}

function formatPointTooltipTitle(
  point: RevenuePointResponse,
  period: AdminRevenuePeriod
): string {
  if (period === "day") {
    return `Ngày ${formatDate(point.periodStartDate)}`;
  }
  if (period === "week") {
    return `Tuần ${formatDate(point.periodStartDate)} – ${formatDate(
      point.periodEndDate
    )}`;
  }
  return `Tháng ${point.label}`;
}

function computeNiceMax(rawMax: number): number {
  if (rawMax <= 0) return 20_000;
  const target = rawMax * 1.15;
  const roughStep = target / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const normalized = roughStep / magnitude;

  let niceNormalized: number;
  if (normalized <= 1) niceNormalized = 1;
  else if (normalized <= 1.5) niceNormalized = 1.5;
  else if (normalized <= 2) niceNormalized = 2;
  else if (normalized <= 2.5) niceNormalized = 2.5;
  else if (normalized <= 5) niceNormalized = 5;
  else niceNormalized = 10;

  return Math.round(niceNormalized * magnitude * 4);
}

function getShortXAxisLabel(
  point: RevenuePointResponse,
  period: AdminRevenuePeriod
): string {
  if (period === "week") {
    return point.label.replace(" - ", "–");
  }
  return point.label;
}

export default function AdminOverviewPage() {
  const [summary, setSummary] =
    React.useState<AdminDashboardSummaryResponse | null>(null);
  const [orders, setOrders] = React.useState<AdminPaymentOrderResponse[]>([]);
  const [revenueReport, setRevenueReport] =
    React.useState<AdminRevenueReportResponse | null>(null);

  const [loading, setLoading] = React.useState(true);
  const [loadingChart, setLoadingChart] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);

  const [period, setPeriod] = React.useState<AdminRevenuePeriod>("day");
  const [count, setCount] = React.useState<number>(14);
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);

  // Initial load for summary + recent orders
  React.useEffect(() => {
    let active = true;
    Promise.all([
      adminService.getDashboard(),
      adminService.getAllOrders({ page: 1, pageSize: 50 }),
    ])
      .then(([summaryRes, ordersRes]) => {
        if (!active) return;
        setSummary(summaryRes.data);
        setOrders(ordersRes.data.items);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Không thể tải dữ liệu tổng quan quản trị."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Load BE revenue report whenever period or count changes
  React.useEffect(() => {
    let active = true;
    adminService
      .getRevenueReport({ period, count })
      .then((res) => {
        if (!active) return;
        setRevenueReport(res.data);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Không thể tải biểu đồ doanh thu."
        );
      })
      .finally(() => {
        if (active) setLoadingChart(false);
      });

    return () => {
      active = false;
    };
  }, [period, count]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      const [summaryRes, ordersRes, revenueRes] = await Promise.all([
        adminService.getDashboard(),
        adminService.getAllOrders({ page: 1, pageSize: 50 }),
        adminService.getRevenueReport({ period, count }),
      ]);
      setSummary(summaryRes.data);
      setOrders(ordersRes.data.items);
      setRevenueReport(revenueRes.data);
      toast.success("Đã cập nhật số liệu hệ thống.");
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Không thể làm mới dữ liệu quản trị."
      );
    } finally {
      setRefreshing(false);
    }
  };

  const handleSelectPeriod = (nextPeriod: AdminRevenuePeriod) => {
    if (nextPeriod === period) return;
    setLoadingChart(true);
    setHoveredIdx(null);
    setPeriod(nextPeriod);
    setCount(PERIOD_DEFAULT_COUNT[nextPeriod]);
  };

  const handleSelectCount = (nextCount: number) => {
    if (nextCount === count) return;
    setLoadingChart(true);
    setHoveredIdx(null);
    setCount(nextCount);
  };

  const points = revenueReport?.points ?? [];
  const avgOrderInPeriod =
    revenueReport && revenueReport.totalPaidOrders > 0
      ? Math.round(
          revenueReport.totalRevenueVnd / revenueReport.totalPaidOrders
        )
      : 0;

  const orderStatusCounts = React.useMemo(() => {
    let paid = 0;
    let pending = 0;
    let expired = 0;
    for (const o of orders) {
      if (o.status === "Paid") paid++;
      else if (o.status === "Pending") pending++;
      else expired++;
    }
    return { paid, pending, expired, total: orders.length };
  }, [orders]);

  // Chart SVG dimensions — show EVERY single date/week/month label cleanly
  const rotateXLabels =
    (period === "day" && points.length > 14) ||
    (period === "week" && points.length > 6);
  const chartW = 760;
  const chartH = rotateXLabels ? 296 : 268;
  const padL = 62;
  const padR = 18;
  const padT = 26;
  const padB = rotateXLabels ? 62 : 38;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const rawMax = Math.max(...points.map((p) => p.revenueVnd), 0);
  const niceMax = computeNiceMax(rawMax);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    ratio,
    value: Math.round(niceMax * ratio),
    y: padT + plotH - ratio * plotH,
  }));

  const stepW = plotW / Math.max(points.length, 1);
  const barW = Math.max(
    10,
    Math.min(
      points.length <= 8 ? 38 : points.length <= 14 ? 24 : 13,
      stepW * 0.62
    )
  );

  const activePoint =
    hoveredIdx !== null && points[hoveredIdx] ? points[hoveredIdx] : null;

  // Donut chart geometry
  const donutRadius = 54;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutTotal = Math.max(orderStatusCounts.total, 1);
  const paidLen = (orderStatusCounts.paid / donutTotal) * donutCircumference;
  const pendingLen =
    (orderStatusCounts.pending / donutTotal) * donutCircumference;
  const expiredLen =
    (orderStatusCounts.expired / donutTotal) * donutCircumference;

  const publicDeckRatio = summary
    ? Math.round(
        (summary.publicDecks / Math.max(summary.totalDecks, 1)) * 100
      )
    : 0;
  const activeUserRatio = summary
    ? Math.round(
        (summary.activeUsers / Math.max(summary.totalUsers, 1)) * 100
      )
    : 0;

  return (
    <div className="space-y-6">
      {/* Executive Header Strip */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card/90 p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="ai" className="gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Bảng điều hành hệ thống
            </Badge>
            {summary && summary.pendingReports > 0 && (
              <Link
                href="/dashboard/moderation"
                className="inline-flex items-center gap-1.5 rounded-full border border-destructive/30 bg-destructive-surface px-2.5 py-0.5 text-xs font-semibold text-destructive-surface-foreground transition-colors hover:bg-destructive/15"
              >
                <Flag className="h-3 w-3" aria-hidden="true" />
                {summary.pendingReports} báo cáo cần duyệt
              </Link>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Tổng quan &amp; Doanh thu
          </h1>
          <p className="text-sm text-muted-foreground">
            Theo dõi dòng tiền VNPay theo ngày/tuần/tháng, tăng trưởng người
            dùng và kiểm duyệt cộng đồng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/orders">
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              Đơn thanh toán
            </Link>
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={handleManualRefresh}
            disabled={refreshing}
          >
            <RefreshCw
              className={cn("h-4 w-4", refreshing && "animate-spin")}
              aria-hidden="true"
            />
            Làm mới số liệu
          </Button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      {loading || !summary ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-[138px] rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Revenue */}
          <Card className="relative overflow-hidden border-border/80 bg-card/95">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500"
            />
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">
                  Tổng doanh thu
                </p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-success-surface text-success-surface-foreground">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="font-mono text-2xl font-bold tracking-tight text-success-surface-foreground tabular-nums sm:text-[26px]">
                {formatVnd(summary.totalRevenueVnd)}
              </p>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Hôm nay: +{formatVnd(summary.revenueTodayVnd)}</span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  Tháng: {formatCompactVnd(summary.revenueThisMonthVnd)}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Paid Orders & Credits */}
          <Card className="relative overflow-hidden border-border/80 bg-card/95">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-500 to-orange-500"
            />
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">
                  Đơn thành công
                </p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-warning-surface text-warning-surface-foreground">
                  <Coins className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-[26px]">
                {summary.totalPaidOrders.toLocaleString("vi-VN")} đơn
              </p>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Tổng Credit đã bán</span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {summary.totalCreditsSold.toLocaleString("vi-VN")} lượt
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Users */}
          <Card className="relative overflow-hidden border-border/80 bg-card/95">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary to-ai"
            />
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">
                  Tổng người dùng
                </p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Users className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-[26px]">
                {summary.totalUsers.toLocaleString("vi-VN")}
              </p>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Hoạt động: {summary.activeUsers} ({activeUserRatio}%)
                </span>
                <span className="font-mono font-semibold text-primary tabular-nums">
                  +{summary.newUsersToday} hôm nay
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Total Decks (without totalQuestions) */}
          <Card className="relative overflow-hidden border-border/80 bg-card/95">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-500 to-indigo-500"
            />
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">
                  Tổng bộ đề
                </p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-info-surface text-info-surface-foreground">
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-[26px]">
                {summary.totalDecks.toLocaleString("vi-VN")} bộ đề
              </p>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Bộ đề công khai</span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {summary.publicDecks.toLocaleString("vi-VN")}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main Analytics Grid: Revenue Chart + Right Breakdown */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Interactive Revenue Bar Chart (Powered by BE GET /api/admin/dashboard/revenue) */}
        <Card className="xl:col-span-8 border-border/80 bg-card/95">
          <CardHeader className="flex flex-col gap-4 pb-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <TrendingUp
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                <CardTitle className="text-lg">
                  Biểu đồ doanh thu VNPay
                </CardTitle>
              </div>
              <CardDescription>
                {revenueReport
                  ? `Số liệu từ ${formatDate(
                      revenueReport.fromDate
                    )} đến ${formatDate(revenueReport.toDate)} (múi giờ Việt Nam).`
                  : "Thống kê doanh thu trực tiếp từ hệ thống theo ngày, tuần hoặc tháng."}
              </CardDescription>
            </div>

            {/* Period + Count Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Period Tabs: Ngày / Tuần / Tháng */}
              <div
                role="group"
                aria-label="Chọn chu kỳ biểu đồ doanh thu"
                className="inline-flex rounded-xl border border-border bg-secondary/70 p-1"
              >
                {(
                  [
                    { key: "day", label: "Ngày" },
                    { key: "week", label: "Tuần" },
                    { key: "month", label: "Tháng" },
                  ] as { key: AdminRevenuePeriod; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => handleSelectPeriod(tab.key)}
                    className={cn(
                      "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                      period === tab.key
                        ? "bg-card text-primary shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Count Options */}
              <div
                role="group"
                aria-label="Chọn số lượng mốc thời gian"
                className="inline-flex rounded-xl border border-border bg-secondary/70 p-1"
              >
                {PERIOD_COUNT_OPTIONS[period].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelectCount(opt)}
                    className={cn(
                      "cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all",
                      count === opt
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {opt} {PERIOD_UNIT_LABEL[period]}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            {/* Quick Today / Week / Month Strip from Summary */}
            {summary && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="flex items-center justify-between rounded-xl border border-border/70 bg-background/70 px-3.5 py-2.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Hôm nay
                  </span>
                  <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                    {formatVnd(summary.revenueTodayVnd)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-border/70 bg-background/70 px-3.5 py-2.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Tuần này
                  </span>
                  <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                    {formatVnd(summary.revenueThisWeekVnd)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-border/70 bg-background/70 px-3.5 py-2.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Tháng này
                  </span>
                  <span className="font-mono text-sm font-bold text-primary tabular-nums">
                    {formatVnd(summary.revenueThisMonthVnd)}
                  </span>
                </div>
              </div>
            )}

            {/* Selected Range Totals */}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-border/70 bg-secondary/40 p-3.5 sm:grid-cols-4">
              <div>
                <p className="text-xs text-muted-foreground">
                  Doanh thu ({count} {PERIOD_UNIT_LABEL[period]})
                </p>
                <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                  {formatVnd(revenueReport?.totalRevenueVnd ?? 0)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Đơn thành công</p>
                <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                  {revenueReport?.totalPaidOrders ?? 0} đơn
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Credit đã bán</p>
                <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                  {revenueReport?.totalCreditsSold ?? 0} lượt
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">TB / đơn</p>
                <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                  {formatVnd(avgOrderInPeriod)}
                </p>
              </div>
            </div>

            {/* Active / Hovered Readout Bar */}
            <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/70 px-3.5 py-2 text-xs">
              {activePoint ? (
                <>
                  <span className="font-semibold text-foreground">
                    {formatPointTooltipTitle(activePoint, period)}
                  </span>
                  <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                    <span className="font-bold text-primary">
                      {formatVnd(activePoint.revenueVnd)}
                    </span>
                    <span className="text-muted-foreground">
                      {activePoint.paidOrderCount} đơn
                    </span>
                    <span className="text-muted-foreground">
                      +{activePoint.creditsSold} Credit
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <span className="text-muted-foreground">
                    Di chuột hoặc nhấn vào từng cột để xem chi tiết doanh thu,
                    số đơn và Credit bán ra.
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-sm bg-primary"
                    />
                    Doanh thu VNPay (VND)
                  </span>
                </>
              )}
            </div>

            {/* Responsive SVG Bar Chart */}
            {loading || (loadingChart && !revenueReport) ? (
              <Skeleton className="h-[264px] w-full rounded-xl" />
            ) : (
              <div
                className={cn(
                  "w-full overflow-x-auto transition-opacity",
                  loadingChart && "opacity-60"
                )}
              >
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  role="img"
                  aria-label={`Biểu đồ cột doanh thu VNPay ${count} ${PERIOD_UNIT_LABEL[period]} gần nhất`}
                  className={cn(
                    "w-full min-w-[560px] select-none",
                    rotateXLabels ? "h-[296px]" : "h-[268px]"
                  )}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <defs>
                    <linearGradient
                      id="adminRevenueBarGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="var(--color-primary)"
                        stopOpacity="0.95"
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--color-ai)"
                        stopOpacity="0.55"
                      />
                    </linearGradient>
                  </defs>

                  {/* Horizontal Y Gridlines & Labels */}
                  {yTicks.map((tick) => (
                    <g key={tick.ratio}>
                      <line
                        x1={padL}
                        x2={chartW - padR}
                        y1={tick.y}
                        y2={tick.y}
                        stroke="var(--color-border)"
                        strokeDasharray={tick.ratio === 0 ? undefined : "4 4"}
                        strokeWidth={1}
                      />
                      <text
                        x={padL - 10}
                        y={tick.y + 4}
                        textAnchor="end"
                        fill="var(--color-muted-foreground)"
                        fontSize={11}
                        fontFamily="var(--font-mono)"
                      >
                        {formatCompactVnd(tick.value)}
                      </text>
                    </g>
                  ))}

                  {/* Bars & Interactive Hit Zones */}
                  {points.map((pt, idx) => {
                    const cx = padL + idx * stepW + stepW / 2;
                    const hasRevenue = pt.revenueVnd > 0;
                    const barHeight = hasRevenue
                      ? Math.max(6, (pt.revenueVnd / niceMax) * plotH)
                      : 2;
                    const y = padT + plotH - barHeight;
                    const isHovered = hoveredIdx === idx;
                    const axisY = padT + plotH;
                    const xLabel = getShortXAxisLabel(pt, period);

                    return (
                      <g
                        key={`${pt.periodStartDate}-${pt.label}`}
                        className="cursor-pointer outline-none"
                        tabIndex={0}
                        role="button"
                        aria-label={`${formatPointTooltipTitle(
                          pt,
                          period
                        )}: ${formatVnd(pt.revenueVnd)}, ${
                          pt.paidOrderCount
                        } đơn`}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onFocus={() => setHoveredIdx(idx)}
                        onBlur={() => setHoveredIdx(null)}
                      >
                        {/* Column hover backdrop */}
                        <rect
                          x={padL + idx * stepW + 1}
                          y={padT}
                          width={Math.max(stepW - 2, 4)}
                          height={plotH}
                          rx={6}
                          fill={
                            isHovered ? "var(--color-primary)" : "transparent"
                          }
                          fillOpacity={isHovered ? 0.1 : 0}
                        />

                        {/* Revenue Bar */}
                        <rect
                          x={cx - barW / 2}
                          y={y}
                          width={barW}
                          height={barHeight}
                          rx={Math.min(6, barW / 2)}
                          fill={
                            hasRevenue
                              ? "url(#adminRevenueBarGrad)"
                              : "var(--color-border)"
                          }
                          fillOpacity={
                            hasRevenue ? (isHovered ? 1 : 0.88) : 0.65
                          }
                        />

                        {/* Value label above every non-zero bar (always visible so admin sees revenue immediately) */}
                        {hasRevenue && (
                          <text
                            x={cx}
                            y={Math.max(padT - 6, y - 7)}
                            textAnchor="middle"
                            fill={
                              isHovered
                                ? "var(--color-primary)"
                                : "var(--color-foreground)"
                            }
                            fontSize={10.5}
                            fontWeight={700}
                            fontFamily="var(--font-mono)"
                          >
                            {formatCompactVnd(pt.revenueVnd)}
                          </text>
                        )}

                        {/* Small X-axis tick mark for exact alignment */}
                        <line
                          x1={cx}
                          x2={cx}
                          y1={axisY}
                          y2={axisY + 5}
                          stroke={
                            hasRevenue || isHovered
                              ? "var(--color-primary)"
                              : "var(--color-border)"
                          }
                          strokeWidth={hasRevenue || isHovered ? 1.5 : 1}
                        />

                        {/* X-Axis Label — ALWAYS rendered for every single bar */}
                        {rotateXLabels ? (
                          <text
                            x={cx}
                            y={axisY + 14}
                            textAnchor="end"
                            transform={`rotate(-45 ${cx} ${axisY + 14})`}
                            fill={
                              isHovered || hasRevenue
                                ? "var(--color-primary)"
                                : "var(--color-muted-foreground)"
                            }
                            fontWeight={isHovered || hasRevenue ? 700 : 500}
                            fontSize={10}
                            fontFamily="var(--font-mono)"
                          >
                            {xLabel}
                          </text>
                        ) : (
                          <text
                            x={cx}
                            y={axisY + 20}
                            textAnchor="middle"
                            fill={
                              isHovered || hasRevenue
                                ? "var(--color-primary)"
                                : "var(--color-muted-foreground)"
                            }
                            fontWeight={isHovered || hasRevenue ? 700 : 500}
                            fontSize={period === "week" ? 10 : 11}
                            fontFamily="var(--font-mono)"
                          >
                            {xLabel}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Side: Order Status Donut + Platform Health */}
        <div className="space-y-6 xl:col-span-4">
          {/* Order Status Donut */}
          <Card className="border-border/80 bg-card/95">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <BarChart3
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                <CardTitle className="text-lg">Tỷ lệ đơn thanh toán</CardTitle>
              </div>
              <CardDescription>
                Phân bổ trạng thái trong {orderStatusCounts.total} giao dịch gần
                nhất
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loading ? (
                <Skeleton className="h-44 w-full rounded-xl" />
              ) : (
                <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col">
                  {/* Donut SVG */}
                  <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                    <svg
                      viewBox="0 0 140 140"
                      className="h-36 w-36 -rotate-90"
                      role="img"
                      aria-label={`Tỷ lệ đơn: ${orderStatusCounts.paid} đã thanh toán, ${orderStatusCounts.pending} chờ thanh toán, ${orderStatusCounts.expired} hết hạn`}
                    >
                      <circle
                        cx="70"
                        cy="70"
                        r={donutRadius}
                        fill="none"
                        stroke="var(--color-secondary)"
                        strokeWidth="16"
                      />
                      {orderStatusCounts.total > 0 && (
                        <>
                          {paidLen > 0 && (
                            <circle
                              cx="70"
                              cy="70"
                              r={donutRadius}
                              fill="none"
                              stroke="#10b981"
                              strokeWidth="16"
                              strokeDasharray={`${paidLen} ${donutCircumference}`}
                              strokeDashoffset={0}
                            />
                          )}
                          {pendingLen > 0 && (
                            <circle
                              cx="70"
                              cy="70"
                              r={donutRadius}
                              fill="none"
                              stroke="#f59e0b"
                              strokeWidth="16"
                              strokeDasharray={`${pendingLen} ${donutCircumference}`}
                              strokeDashoffset={-paidLen}
                            />
                          )}
                          {expiredLen > 0 && (
                            <circle
                              cx="70"
                              cy="70"
                              r={donutRadius}
                              fill="none"
                              stroke="#94a3b8"
                              strokeWidth="16"
                              strokeDasharray={`${expiredLen} ${donutCircumference}`}
                              strokeDashoffset={-(paidLen + pendingLen)}
                            />
                          )}
                        </>
                      )}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="font-mono text-2xl font-bold text-foreground tabular-nums">
                        {orderStatusCounts.total}
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Tổng đơn
                      </span>
                    </div>
                  </div>

                  {/* Accessible Legend */}
                  <div className="w-full space-y-2.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full bg-emerald-500"
                        />
                        Đã thanh toán
                      </span>
                      <span className="font-mono font-semibold text-foreground tabular-nums">
                        {orderStatusCounts.paid} (
                        {orderStatusCounts.total > 0
                          ? Math.round(
                              (orderStatusCounts.paid /
                                orderStatusCounts.total) *
                                100
                            )
                          : 0}
                        %)
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full bg-amber-500"
                        />
                        Chờ thanh toán
                      </span>
                      <span className="font-mono font-semibold text-foreground tabular-nums">
                        {orderStatusCounts.pending} (
                        {orderStatusCounts.total > 0
                          ? Math.round(
                              (orderStatusCounts.pending /
                                orderStatusCounts.total) *
                                100
                            )
                          : 0}
                        %)
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full bg-slate-400"
                        />
                        Hết hạn
                      </span>
                      <span className="font-mono font-semibold text-foreground tabular-nums">
                        {orderStatusCounts.expired} (
                        {orderStatusCounts.total > 0
                          ? Math.round(
                              (orderStatusCounts.expired /
                                orderStatusCounts.total) *
                                100
                            )
                          : 0}
                        %)
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Content & Moderation Health */}
          <Card className="border-border/80 bg-card/95">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Sức khỏe cộng đồng</CardTitle>
              <CardDescription>
                Tỷ lệ bộ đề công khai &amp; trạng thái kiểm duyệt
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loading || !summary ? (
                <Skeleton className="h-28 w-full rounded-xl" />
              ) : (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">
                        Bộ đề công khai
                      </span>
                      <span className="font-mono font-semibold text-foreground tabular-nums">
                        {summary.publicDecks}/{summary.totalDecks} (
                        {publicDeckRatio}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-primary to-ai transition-all"
                        style={{ width: `${publicDeckRatio}%` }}
                      />
                    </div>
                  </div>

                  {summary.pendingReports > 0 ? (
                    <div className="rounded-xl border border-warning-surface-foreground/25 bg-warning-surface p-3.5 space-y-2.5">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-warning-surface-foreground"
                          aria-hidden="true"
                        />
                        <div className="text-sm">
                          <p className="font-semibold text-warning-surface-foreground">
                            Có {summary.pendingReports} báo cáo đang chờ xử lý
                          </p>
                          <p className="text-xs text-warning-surface-foreground/85">
                            Kiểm tra sớm để đảm bảo chất lượng bộ đề công khai.
                          </p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        asChild
                        className="w-full bg-card"
                      >
                        <Link href="/dashboard/moderation">
                          Mở hàng đợi kiểm duyệt
                          <ArrowRight
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </Link>
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 rounded-xl border border-success-surface-foreground/20 bg-success-surface p-3.5 text-sm text-success-surface-foreground">
                      <CheckCircle2
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-medium">
                        Không có báo cáo vi phạm nào đang chờ xử lý.
                      </span>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recent VNPay Transactions Preview */}
      <Card className="border-border/80 bg-card/95">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Giao dịch VNPay gần đây</CardTitle>
            <CardDescription>
              6 đơn nạp Credit mới nhất trên toàn hệ thống
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/orders">
              Xem tất cả đơn
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Chưa có giao dịch thanh toán nào trên hệ thống.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="py-2.5 pr-4 font-semibold">Mã đơn</th>
                    <th className="py-2.5 pr-4 font-semibold">Người dùng</th>
                    <th className="py-2.5 pr-4 font-semibold">Credit</th>
                    <th className="py-2.5 pr-4 font-semibold">Số tiền</th>
                    <th className="py-2.5 pr-4 font-semibold">Trạng thái</th>
                    <th className="py-2.5 font-semibold">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {orders.slice(0, 6).map((o) => (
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
                      <td className="py-3 text-xs text-muted-foreground">
                        {formatDateTime(o.paidAt ?? o.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
