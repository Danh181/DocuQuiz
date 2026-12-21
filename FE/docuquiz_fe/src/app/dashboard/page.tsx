"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Coins,
  CreditCard,
  Eye,
  Flag,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { Pagination } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import {
  formatDate,
  formatDateTime,
  formatVnd,
  getOrderStatusLabel,
  getReportReasonLabel,
  getReportStatusLabel,
  getUserStatusLabel,
} from "@/lib/utils";
import { adminService } from "@/services";
import type {
  AdminDashboardSummaryResponse,
  AdminPaymentOrderResponse,
  AdminUserSummaryResponse,
  CreditPackageResponse,
  DeckReportItemResponse,
  DeckReportStatus,
  ModerationAction,
  PaymentOrderStatus,
  ReportedDeckSummaryResponse,
  UserRole,
  UserStatus,
} from "@/types/api";

export default function AdminPage() {
  const router = useRouter();
  const { isAuthenticated, isAdmin, isLoading: authLoading } = useAuth();

  // Dashboard
  const [summary, setSummary] = React.useState<AdminDashboardSummaryResponse | null>(
    null
  );
  const [loadingSummary, setLoadingSummary] = React.useState(true);

  // Users
  const [users, setUsers] = React.useState<AdminUserSummaryResponse[]>([]);
  const [userSearch, setUserSearch] = React.useState("");
  const [userPage, setUserPage] = React.useState(1);
  const [userTotalPages, setUserTotalPages] = React.useState(1);
  const [loadingUsers, setLoadingUsers] = React.useState(false);

  const [createUserOpen, setCreateUserOpen] = React.useState(false);
  const [newUserEmail, setNewUserEmail] = React.useState("");
  const [newUserName, setNewUserName] = React.useState("");
  const [newUserPassword, setNewUserPassword] = React.useState("");
  const [newUserRole, setNewUserRole] = React.useState<UserRole>("User");
  const [savingUser, setSavingUser] = React.useState(false);

  // Packages
  const [packages, setPackages] = React.useState<CreditPackageResponse[]>([]);
  const [loadingPackages, setLoadingPackages] = React.useState(false);
  const [pkgModalOpen, setPkgModalOpen] = React.useState(false);
  const [editingPkg, setEditingPkg] = React.useState<CreditPackageResponse | null>(
    null
  );
  const [pkgCode, setPkgCode] = React.useState("");
  const [pkgName, setPkgName] = React.useState("");
  const [pkgCredits, setPkgCredits] = React.useState("20");
  const [pkgAmount, setPkgAmount] = React.useState("29000");
  const [pkgDesc, setPkgDesc] = React.useState("");
  const [pkgOrder, setPkgOrder] = React.useState("1");
  const [pkgActive, setPkgActive] = React.useState(true);
  const [savingPkg, setSavingPkg] = React.useState(false);

  // Orders
  const [orders, setOrders] = React.useState<AdminPaymentOrderResponse[]>([]);
  const [orderSearch, setOrderSearch] = React.useState("");
  const [orderStatusFilter, setOrderStatusFilter] = React.useState<
    PaymentOrderStatus | ""
  >("");
  const [orderPage, setOrderPage] = React.useState(1);
  const [orderTotalPages, setOrderTotalPages] = React.useState(1);
  const [loadingOrders, setLoadingOrders] = React.useState(false);

  // Moderation
  const [reportedDecks, setReportedDecks] = React.useState<
    ReportedDeckSummaryResponse[]
  >([]);
  const [reportStatus, setReportStatus] =
    React.useState<DeckReportStatus>("Pending");
  const [reportPage, setReportPage] = React.useState(1);
  const [reportTotalPages, setReportTotalPages] = React.useState(1);
  const [loadingReports, setLoadingReports] = React.useState(false);

  const [selectedReportDeck, setSelectedReportDeck] =
    React.useState<ReportedDeckSummaryResponse | null>(null);
  const [reportItems, setReportItems] = React.useState<DeckReportItemResponse[]>([]);
  const [loadingReportItems, setLoadingReportItems] = React.useState(false);
  const [resolving, setResolving] = React.useState(false);

  React.useEffect(() => {
    if (!authLoading && (!isAuthenticated || !isAdmin)) {
      router.replace(isAuthenticated ? "/your-quiz" : "/login");
    }
  }, [authLoading, isAdmin, isAuthenticated, router]);

  const loadSummary = React.useCallback(async () => {
    if (!isAdmin) return;
    setLoadingSummary(true);
    try {
      const res = await adminService.getDashboard();
      setSummary(res.data);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể tải thống kê Admin."
      );
    } finally {
      setLoadingSummary(false);
    }
  }, [isAdmin]);

  const loadUsers = React.useCallback(async () => {
    if (!isAdmin) return;
    setLoadingUsers(true);
    try {
      const res = await adminService.getUsers({
        search: userSearch.trim() || undefined,
        page: userPage,
        pageSize: 10,
      });
      setUsers(res.data.items);
      setUserTotalPages(res.data.totalPages);
    } catch {
      // handled via toast when triggered interactively
    } finally {
      setLoadingUsers(false);
    }
  }, [isAdmin, userPage, userSearch]);

  const loadPackages = React.useCallback(async () => {
    if (!isAdmin) return;
    setLoadingPackages(true);
    try {
      const res = await adminService.getAllPackages();
      setPackages(res.data);
    } finally {
      setLoadingPackages(false);
    }
  }, [isAdmin]);

  const loadOrders = React.useCallback(async () => {
    if (!isAdmin) return;
    setLoadingOrders(true);
    try {
      const res = await adminService.getAllOrders({
        search: orderSearch.trim() || undefined,
        status: orderStatusFilter || undefined,
        page: orderPage,
        pageSize: 10,
      });
      setOrders(res.data.items);
      setOrderTotalPages(res.data.totalPages);
    } finally {
      setLoadingOrders(false);
    }
  }, [isAdmin, orderPage, orderSearch, orderStatusFilter]);

  const loadReports = React.useCallback(async () => {
    if (!isAdmin) return;
    setLoadingReports(true);
    try {
      const res = await adminService.getReportedDecks({
        status: reportStatus,
        page: reportPage,
        pageSize: 10,
      });
      setReportedDecks(res.data.items);
      setReportTotalPages(res.data.totalPages);
    } finally {
      setLoadingReports(false);
    }
  }, [isAdmin, reportPage, reportStatus]);

  React.useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    adminService
      .getDashboard()
      .then((res) => {
        if (active) setSummary(res.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingSummary(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  React.useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    adminService
      .getUsers({
        search: userSearch.trim() || undefined,
        page: userPage,
        pageSize: 10,
      })
      .then((res) => {
        if (!active) return;
        setUsers(res.data.items);
        setUserTotalPages(res.data.totalPages);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingUsers(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, userPage, userSearch]);

  React.useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    adminService
      .getAllPackages()
      .then((res) => {
        if (active) setPackages(res.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingPackages(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  React.useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    adminService
      .getAllOrders({
        search: orderSearch.trim() || undefined,
        status: orderStatusFilter || undefined,
        page: orderPage,
        pageSize: 10,
      })
      .then((res) => {
        if (!active) return;
        setOrders(res.data.items);
        setOrderTotalPages(res.data.totalPages);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingOrders(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, orderPage, orderSearch, orderStatusFilter]);

  React.useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    adminService
      .getReportedDecks({
        status: reportStatus,
        page: reportPage,
        pageSize: 10,
      })
      .then((res) => {
        if (!active) return;
        setReportedDecks(res.data.items);
        setReportTotalPages(res.data.totalPages);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingReports(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, reportPage, reportStatus]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      const res = await adminService.createUser({
        email: newUserEmail.trim(),
        displayName: newUserName.trim(),
        password: newUserPassword,
        role: newUserRole,
      });
      toast.success(res.message);
      setCreateUserOpen(false);
      setNewUserEmail("");
      setNewUserName("");
      setNewUserPassword("");
      await Promise.all([loadUsers(), loadSummary()]);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể tạo tài khoản.");
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleUserStatus = async (u: AdminUserSummaryResponse) => {
    const nextStatus: UserStatus = u.status === "Active" ? "Locked" : "Active";
    try {
      const res = await adminService.updateUserStatus(u.id, nextStatus);
      toast.success(res.message);
      await loadUsers();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể đổi trạng thái.");
    }
  };

  const handleSoftDeleteUser = async (u: AdminUserSummaryResponse) => {
    if (!window.confirm(`Xóa mềm tài khoản ${u.email}?`)) return;
    try {
      const res = await adminService.softDeleteUser(u.id);
      toast.success(res.message);
      await Promise.all([loadUsers(), loadSummary()]);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể xóa tài khoản.");
    }
  };

  const openPackageModal = (pkg: CreditPackageResponse | null) => {
    setEditingPkg(pkg);
    if (pkg) {
      setPkgCode(pkg.code);
      setPkgName(pkg.name);
      setPkgCredits(String(pkg.credits));
      setPkgAmount(String(pkg.amountVnd));
      setPkgDesc(pkg.description ?? "");
      setPkgOrder(String(pkg.displayOrder));
      setPkgActive(pkg.isActive);
    } else {
      setPkgCode("");
      setPkgName("");
      setPkgCredits("20");
      setPkgAmount("29000");
      setPkgDesc("");
      setPkgOrder(String(packages.length + 1));
      setPkgActive(true);
    }
    setPkgModalOpen(true);
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    const creditsNum = Number.parseInt(pkgCredits, 10);
    const amountNum = Number.parseInt(pkgAmount, 10);
    const orderNum = Number.parseInt(pkgOrder || "0", 10);
    if (!Number.isFinite(creditsNum) || creditsNum < 1) {
      toast.error("Số Credit phải lớn hơn hoặc bằng 1.");
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum < 1000) {
      toast.error("Giá tiền phải từ 1,000 VND trở lên.");
      return;
    }

    setSavingPkg(true);
    const payload = {
      code: pkgCode.trim(),
      name: pkgName.trim(),
      credits: creditsNum,
      amountVnd: amountNum,
      description: pkgDesc.trim() || null,
      displayOrder: Number.isFinite(orderNum) ? orderNum : 0,
      isActive: pkgActive,
    };
    try {
      const res = editingPkg
        ? await adminService.updatePackage(editingPkg.id, payload)
        : await adminService.createPackage(payload);
      toast.success(res.message);
      setPkgModalOpen(false);
      await loadPackages();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể lưu gói Credit.");
    } finally {
      setSavingPkg(false);
    }
  };

  const handleTogglePackageStatus = async (pkg: CreditPackageResponse) => {
    try {
      const res = await adminService.updatePackageStatus(pkg.id, !pkg.isActive);
      toast.success(res.message);
      await loadPackages();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể đổi trạng thái gói.");
    }
  };

  const handleConfirmOrder = async (orderCode: string) => {
    if (!window.confirm(`Xác nhận đã nhận tiền và cộng Credit cho đơn ${orderCode}?`)) {
      return;
    }
    try {
      const res = await adminService.confirmOrderManually(orderCode);
      toast.success(res.message);
      await Promise.all([loadOrders(), loadSummary()]);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể xác nhận đơn hàng.");
    }
  };

  const openReportDetail = async (item: ReportedDeckSummaryResponse) => {
    setSelectedReportDeck(item);
    setLoadingReportItems(true);
    try {
      const res = await adminService.getDeckReports(item.deckId);
      setReportItems(res.data);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể tải chi tiết báo cáo."
      );
    } finally {
      setLoadingReportItems(false);
    }
  };

  const handleResolveReports = async (action: ModerationAction) => {
    if (!selectedReportDeck) return;
    setResolving(true);
    try {
      const res = await adminService.resolveDeckReports(
        selectedReportDeck.deckId,
        action
      );
      toast.success(res.message);
      setSelectedReportDeck(null);
      await Promise.all([loadReports(), loadSummary()]);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể xử lý báo cáo.");
    } finally {
      setResolving(false);
    }
  };

  if (authLoading || !isAdmin) {
    return (
      <PageShell variant="workspace">
        <div className="space-y-5">
          <Skeleton className="h-10 w-64" />
          <div className="grid gap-4 sm:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-28 rounded-2xl" />
            ))}
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell variant="workspace">
      <div className="space-y-6">
        <section className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-ai-surface/70 p-6 sm:p-8 shadow-sm">
          <div
            aria-hidden="true"
            className="studio-dot-grid pointer-events-none absolute inset-0 opacity-50"
          />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <Badge variant="ai">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Admin Dashboard</span>
              </Badge>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Bảng điều khiển quản trị
              </h1>
              <p className="text-[15px] text-muted-foreground">
                Theo dõi số liệu hệ thống, quản lý người dùng, gói Credit, đơn
                VNPay và kiểm duyệt cộng đồng.
              </p>
            </div>
            <Button variant="outline" onClick={loadSummary}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Làm mới số liệu</span>
            </Button>
          </div>
        </section>

        <Tabs defaultValue="overview">
          <TabsList className="flex w-full flex-wrap h-auto justify-start">
            <TabsTrigger value="overview">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              <span>Tổng quan</span>
            </TabsTrigger>
            <TabsTrigger value="users">
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>Người dùng</span>
            </TabsTrigger>
            <TabsTrigger value="packages">
              <Coins className="h-4 w-4" aria-hidden="true" />
              <span>Gói Credit</span>
            </TabsTrigger>
            <TabsTrigger value="orders">
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              <span>Đơn thanh toán</span>
            </TabsTrigger>
            <TabsTrigger value="moderation">
              <Flag className="h-4 w-4" aria-hidden="true" />
              <span>
                Kiểm duyệt
                {summary && summary.pendingReports > 0
                  ? ` (${summary.pendingReports})`
                  : ""}
              </span>
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: Overview */}
          <TabsContent value="overview">
            {loadingSummary || !summary ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <Skeleton key={n} className="h-36 rounded-2xl" />
                ))}
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="overflow-hidden">
                  <span
                    aria-hidden="true"
                    className="block h-1 w-full bg-gradient-to-r from-primary to-ai"
                  />
                  <CardContent className="p-6 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-muted-foreground">
                        Tổng người dùng
                      </p>
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
                        <Users className="h-5 w-5" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-3xl font-bold font-mono tabular-nums">
                      {summary.totalUsers}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Hoạt động: {summary.activeUsers} · Hôm nay: +
                      {summary.newUsersToday}
                    </p>
                  </CardContent>
                </Card>

                <Card className="overflow-hidden">
                  <span
                    aria-hidden="true"
                    className="block h-1 w-full bg-gradient-to-r from-info to-primary"
                  />
                  <CardContent className="p-6 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-muted-foreground">
                        Bộ đề &amp; Câu hỏi
                      </p>
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-info-surface text-info-surface-foreground">
                        <BookOpen className="h-5 w-5" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-3xl font-bold font-mono tabular-nums">
                      {summary.totalDecks}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Công khai: {summary.publicDecks} · {summary.totalQuestions}{" "}
                      câu hỏi
                    </p>
                  </CardContent>
                </Card>

                <Card className="overflow-hidden">
                  <span
                    aria-hidden="true"
                    className="block h-1 w-full bg-gradient-to-r from-success to-info"
                  />
                  <CardContent className="p-6 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-muted-foreground">
                        Tổng doanh thu
                      </p>
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-success-surface text-success-surface-foreground">
                        <Coins className="h-5 w-5" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-3xl font-bold font-mono tabular-nums text-success">
                      {formatVnd(summary.totalRevenueVnd)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Hôm nay: {formatVnd(summary.revenueTodayVnd)}
                    </p>
                  </CardContent>
                </Card>

                <Card className="overflow-hidden">
                  <span
                    aria-hidden="true"
                    className="block h-1 w-full bg-gradient-to-r from-warning to-destructive"
                  />
                  <CardContent className="p-6 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-muted-foreground">
                        Đơn hàng &amp; Báo cáo
                      </p>
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning-surface text-warning-surface-foreground">
                        <Flag className="h-5 w-5" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-3xl font-bold font-mono tabular-nums">
                      {summary.totalPaidOrders} đơn
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {summary.totalCreditsSold} Credit bán ·{" "}
                      <span
                        className={
                          summary.pendingReports > 0
                            ? "font-semibold text-destructive"
                            : ""
                        }
                      >
                        {summary.pendingReports} báo cáo chờ
                      </span>
                    </p>
                  </CardContent>
                </Card>
              </div>
            )}
          </TabsContent>

          {/* TAB 2: Users */}
          <TabsContent value="users" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:max-w-sm">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={userSearch}
                  onChange={(e) => {
                    setUserSearch(e.target.value);
                    setUserPage(1);
                  }}
                  placeholder="Tìm theo email hoặc tên..."
                  className="pl-9"
                />
              </div>
              <Button size="sm" onClick={() => setCreateUserOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tạo người dùng</span>
              </Button>
            </div>

            <Card>
              <CardContent className="p-0 overflow-x-auto">
                {loadingUsers ? (
                  <div className="p-5 space-y-3">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-medium">Người dùng</th>
                        <th className="px-4 py-3 font-medium">Vai trò</th>
                        <th className="px-4 py-3 font-medium">Trạng thái</th>
                        <th className="px-4 py-3 font-medium">Credit / Deck</th>
                        <th className="px-4 py-3 font-medium">Ngày tạo</th>
                        <th className="px-4 py-3 font-medium text-right">
                          Thao tác
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {users.map((u) => (
                        <tr key={u.id} className="hover:bg-secondary/30">
                          <td className="px-4 py-3">
                            <p className="font-medium">{u.displayName}</p>
                            <p className="text-xs text-muted-foreground">{u.email}</p>
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={u.role === "Admin" ? "ai" : "secondary"}>
                              {u.role}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant={
                                u.status === "Active"
                                  ? "success"
                                  : u.status === "Locked"
                                    ? "warning"
                                    : "destructive"
                              }
                            >
                              {getUserStatusLabel(u.status)}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums">
                            {u.paidCredits} cr · {u.deckCount} deck
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {formatDate(u.createdAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => handleToggleUserStatus(u)}
                                aria-label={
                                  u.status === "Active"
                                    ? "Khóa tài khoản"
                                    : "Mở khóa tài khoản"
                                }
                                title={
                                  u.status === "Active" ? "Khóa" : "Mở khóa"
                                }
                              >
                                {u.status === "Active" ? (
                                  <Lock className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  <Unlock className="h-4 w-4" aria-hidden="true" />
                                )}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:bg-destructive-surface hover:text-destructive"
                                onClick={() => handleSoftDeleteUser(u)}
                                aria-label="Xóa mềm tài khoản"
                                title="Xóa mềm"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
            <Pagination
              page={userPage}
              totalPages={userTotalPages}
              onPageChange={setUserPage}
            />
          </TabsContent>

          {/* TAB 3: Packages */}
          <TabsContent value="packages" className="space-y-4">
            <div className="flex justify-end">
              <Button size="sm" onClick={() => openPackageModal(null)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tạo gói Credit mới</span>
              </Button>
            </div>

            <Card>
              <CardContent className="p-0 overflow-x-auto">
                {loadingPackages ? (
                  <div className="p-5 space-y-3">
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-medium">Mã / Tên gói</th>
                        <th className="px-4 py-3 font-medium">Credit</th>
                        <th className="px-4 py-3 font-medium">Giá bán</th>
                        <th className="px-4 py-3 font-medium">Trạng thái</th>
                        <th className="px-4 py-3 font-medium text-right">
                          Thao tác
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {packages.map((pkg) => (
                        <tr key={pkg.id} className="hover:bg-secondary/30">
                          <td className="px-4 py-3">
                            <p className="font-medium">
                              <span className="mr-2 font-mono text-xs text-primary">
                                [{pkg.code}]
                              </span>
                              {pkg.name}
                            </p>
                            {pkg.description && (
                              <p className="text-xs text-muted-foreground">
                                {pkg.description}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums">
                            {pkg.credits}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums font-medium">
                            {formatVnd(pkg.amountVnd)}
                          </td>
                          <td className="px-4 py-3">
                            <Switch
                              checked={pkg.isActive}
                              onCheckedChange={() =>
                                handleTogglePackageStatus(pkg)
                              }
                              aria-label={`Bật/tắt gói ${pkg.name}`}
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => openPackageModal(pkg)}
                              aria-label="Sửa gói Credit"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 4: Orders */}
          <TabsContent value="orders" className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <Input
                value={orderSearch}
                onChange={(e) => {
                  setOrderSearch(e.target.value);
                  setOrderPage(1);
                }}
                placeholder="Tìm mã đơn hoặc email..."
                className="sm:max-w-xs"
              />
              <Select
                aria-label="Lọc trạng thái đơn"
                value={orderStatusFilter}
                onChange={(e) => {
                  setOrderStatusFilter(
                    e.target.value as PaymentOrderStatus | ""
                  );
                  setOrderPage(1);
                }}
                className="sm:w-44"
              >
                <option value="">Tất cả trạng thái</option>
                <option value="Pending">Chờ thanh toán</option>
                <option value="Paid">Đã thanh toán</option>
                <option value="Expired">Hết hạn</option>
              </Select>
            </div>

            <Card>
              <CardContent className="p-0 overflow-x-auto">
                {loadingOrders ? (
                  <div className="p-5 space-y-3">
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-medium">Mã đơn</th>
                        <th className="px-4 py-3 font-medium">Người mua</th>
                        <th className="px-4 py-3 font-medium">Số tiền / Credit</th>
                        <th className="px-4 py-3 font-medium">Trạng thái</th>
                        <th className="px-4 py-3 font-medium">Thời gian</th>
                        <th className="px-4 py-3 font-medium text-right">
                          Đối soát
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {orders.map((o) => (
                        <tr key={o.id} className="hover:bg-secondary/30">
                          <td className="px-4 py-3 font-mono text-xs font-semibold">
                            {o.orderCode}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium">{o.userDisplayName}</p>
                            <p className="text-xs text-muted-foreground">
                              {o.userEmail}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums">
                            {formatVnd(o.amountVnd)} (+{o.creditsAdded})
                          </td>
                          <td className="px-4 py-3">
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
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {formatDateTime(o.paidAt ?? o.createdAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {o.status === "Pending" ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => handleConfirmOrder(o.orderCode)}
                              >
                                <CheckCircle2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Xác nhận</span>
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
                )}
              </CardContent>
            </Card>
            <Pagination
              page={orderPage}
              totalPages={orderTotalPages}
              onPageChange={setOrderPage}
            />
          </TabsContent>

          {/* TAB 5: Moderation */}
          <TabsContent value="moderation" className="space-y-4">
            <div className="flex items-center gap-3">
              <Select
                aria-label="Lọc trạng thái báo cáo"
                value={reportStatus}
                onChange={(e) => {
                  setReportStatus(e.target.value as DeckReportStatus);
                  setReportPage(1);
                }}
                className="w-48"
              >
                <option value="Pending">Chờ xử lý</option>
                <option value="Resolved">Đã xử lý</option>
                <option value="Dismissed">Đã bỏ qua</option>
              </Select>
            </div>

            <Card>
              <CardContent className="p-0 overflow-x-auto">
                {loadingReports ? (
                  <div className="p-5 space-y-3">
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : reportedDecks.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">
                    Không có bộ đề nào trong trạng thái{" "}
                    {getReportStatusLabel(reportStatus)}.
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-medium">Bộ đề</th>
                        <th className="px-4 py-3 font-medium">Chủ sở hữu</th>
                        <th className="px-4 py-3 font-medium">Số báo cáo</th>
                        <th className="px-4 py-3 font-medium">Gần nhất</th>
                        <th className="px-4 py-3 font-medium text-right">
                          Kiểm duyệt
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {reportedDecks.map((item) => (
                        <tr key={item.deckId} className="hover:bg-secondary/30">
                          <td className="px-4 py-3">
                            <p className="font-medium">{item.deckTitle}</p>
                            <Link
                              href={`/share/${item.shareSlug}`}
                              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                            >
                              <BookOpen className="h-3 w-3" aria-hidden="true" />
                              <span>Xem bộ đề</span>
                            </Link>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium">{item.ownerDisplayName}</p>
                            <p className="text-xs text-muted-foreground">
                              {item.ownerEmail}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="destructive" className="font-mono">
                              {item.reportCount} báo cáo
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {formatDateTime(item.latestReportedAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => openReportDetail(item)}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Chi tiết &amp; Xử lý</span>
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
            <Pagination
              page={reportPage}
              totalPages={reportTotalPages}
              onPageChange={setReportPage}
            />
          </TabsContent>
        </Tabs>
      </div>

      {/* Create User Modal */}
      <Dialog open={createUserOpen} onOpenChange={setCreateUserOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tạo tài khoản mới</DialogTitle>
            <DialogDescription>
              Tạo tài khoản người dùng hoặc quản trị viên mới trong hệ thống.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="adm-name">Tên hiển thị</Label>
              <Input
                id="adm-name"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adm-email">Email</Label>
              <Input
                id="adm-email"
                type="email"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adm-pwd">Mật khẩu</Label>
              <Input
                id="adm-pwd"
                type="password"
                value={newUserPassword}
                onChange={(e) => setNewUserPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adm-role">Vai trò</Label>
              <Select
                id="adm-role"
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value as UserRole)}
              >
                <option value="User">User</option>
                <option value="Admin">Admin</option>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateUserOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={savingUser}>
                {savingUser && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>Tạo tài khoản</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Upsert Credit Package Modal */}
      <Dialog open={pkgModalOpen} onOpenChange={setPkgModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingPkg ? "Chỉnh sửa gói Credit" : "Tạo gói Credit mới"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSavePackage} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="pkg-code">Mã gói</Label>
                <Input
                  id="pkg-code"
                  value={pkgCode}
                  onChange={(e) => setPkgCode(e.target.value)}
                  placeholder="PRO_50"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pkg-order">Thứ tự hiển thị</Label>
                <Input
                  id="pkg-order"
                  type="text"
                  inputMode="numeric"
                  value={pkgOrder}
                  onChange={(e) =>
                    setPkgOrder(e.target.value.replace(/\D/g, ""))
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pkg-name">Tên gói</Label>
              <Input
                id="pkg-name"
                value={pkgName}
                onChange={(e) => setPkgName(e.target.value)}
                placeholder="Gói Ôn Thi 50 Lượt"
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="pkg-credits">Số Credit</Label>
                <Input
                  id="pkg-credits"
                  type="text"
                  inputMode="numeric"
                  value={pkgCredits}
                  onChange={(e) =>
                    setPkgCredits(e.target.value.replace(/\D/g, ""))
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pkg-amount">Giá (VND)</Label>
                <Input
                  id="pkg-amount"
                  type="text"
                  inputMode="numeric"
                  value={pkgAmount}
                  onChange={(e) =>
                    setPkgAmount(e.target.value.replace(/\D/g, ""))
                  }
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pkg-desc">Mô tả</Label>
              <Textarea
                id="pkg-desc"
                value={pkgDesc}
                onChange={(e) => setPkgDesc(e.target.value)}
                rows={2}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <Label htmlFor="pkg-active">Mở bán ngay</Label>
              <Switch
                id="pkg-active"
                checked={pkgActive}
                onCheckedChange={setPkgActive}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPkgModalOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={savingPkg}>
                {savingPkg && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>Lưu gói</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Moderation Detail Modal */}
      <Dialog
        open={Boolean(selectedReportDeck)}
        onOpenChange={(open) => {
          if (!open) setSelectedReportDeck(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-destructive" aria-hidden="true" />
              <span>Kiểm duyệt: {selectedReportDeck?.deckTitle}</span>
            </DialogTitle>
            <DialogDescription>
              Chủ sở hữu: {selectedReportDeck?.ownerDisplayName} (
              {selectedReportDeck?.ownerEmail})
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 max-h-72 overflow-y-auto">
            {loadingReportItems ? (
              <Skeleton className="h-20 w-full" />
            ) : (
              reportItems.map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg border border-border bg-secondary/40 p-3 text-sm space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="destructive">
                      {getReportReasonLabel(r.reason)}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {r.reporterDisplayName} · {formatDateTime(r.createdAt)}
                    </span>
                  </div>
                  {r.details && (
                    <p className="text-muted-foreground leading-relaxed">
                      {r.details}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>

          <DialogFooter className="flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={resolving}
              onClick={() => handleResolveReports("Dismiss")}
            >
              Bỏ qua báo cáo
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={resolving}
              onClick={() => handleResolveReports("Unpublish")}
            >
              Ẩn khỏi Explore
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={resolving}
              onClick={() => handleResolveReports("UnpublishAndLockOwner")}
            >
              Ẩn &amp; Khóa chủ sở hữu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
