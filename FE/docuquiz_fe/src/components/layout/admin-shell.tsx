"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Coins,
  CreditCard,
  Flag,
  Home,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { adminService } from "@/services";

interface AdminNavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: "analytics" | "management";
  exact?: boolean;
  showReportBadge?: boolean;
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    href: "/dashboard",
    label: "Tổng quan & Doanh thu",
    icon: BarChart3,
    group: "analytics",
    exact: true,
  },
  {
    href: "/dashboard/users",
    label: "Quản lý người dùng",
    icon: Users,
    group: "management",
  },
  {
    href: "/dashboard/packages",
    label: "Quản lý gói Credit",
    icon: Coins,
    group: "management",
  },
  {
    href: "/dashboard/orders",
    label: "Đơn thanh toán VNPay",
    icon: CreditCard,
    group: "management",
  },
  {
    href: "/dashboard/moderation",
    label: "Kiểm duyệt báo cáo",
    icon: Flag,
    group: "management",
    showReportBadge: true,
  },
];

function getAdminPageMeta(pathname: string): {
  title: string;
  subtitle: string;
} {
  if (pathname.startsWith("/dashboard/users")) {
    return {
      title: "Quản lý người dùng",
      subtitle: "Tạo tài khoản, phân quyền, khóa/mở khóa và theo dõi hoạt động",
    };
  }
  if (pathname.startsWith("/dashboard/packages")) {
    return {
      title: "Quản lý gói Credit",
      subtitle: "Cấu hình giá bán, số lượt AI và bật/tắt các gói nạp",
    };
  }
  if (pathname.startsWith("/dashboard/orders")) {
    return {
      title: "Đơn thanh toán VNPay",
      subtitle: "Theo dõi giao dịch hệ thống và đối soát xác nhận thủ công",
    };
  }
  if (pathname.startsWith("/dashboard/moderation")) {
    return {
      title: "Kiểm duyệt báo cáo",
      subtitle: "Xem xét bộ đề bị báo cáo và xử lý vi phạm cộng đồng",
    };
  }
  return {
    title: "Tổng quan & Doanh thu",
    subtitle: "Theo dõi tăng trưởng người dùng, doanh thu VNPay và hiệu suất hệ thống",
  };
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isAdmin, isLoading, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [pendingReports, setPendingReports] = React.useState<number>(0);

  React.useEffect(() => {
    if (!isLoading && (!isAuthenticated || !isAdmin)) {
      router.replace(isAuthenticated ? "/your-quiz" : "/login");
    }
  }, [isAdmin, isAuthenticated, isLoading, router]);

  React.useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    adminService
      .getDashboard()
      .then((res) => {
        if (active) setPendingReports(res.data.pendingReports);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAdmin, pathname]);

  const handleLogout = async () => {
    await logout();
    setDrawerOpen(false);
    toast.success("Đã đăng xuất tài khoản.");
    router.push("/");
  };

  if (isLoading || !isAdmin || !user) {
    return (
      <div className="studio-mesh-bg flex min-h-screen bg-background">
        <div className="hidden w-[276px] shrink-0 border-r border-border bg-card p-5 lg:block space-y-4">
          <Skeleton className="h-10 w-44" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="flex-1 p-8 space-y-6">
          <Skeleton className="h-12 w-72" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-32 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  const pageMeta = getAdminPageMeta(pathname);
  const userInitial = user.displayName?.trim()?.charAt(0)?.toUpperCase() || "A";
  const analyticsItems = ADMIN_NAV_ITEMS.filter((i) => i.group === "analytics");
  const managementItems = ADMIN_NAV_ITEMS.filter((i) => i.group === "management");

  const renderNavItem = (item: AdminNavItem) => {
    const Icon = item.icon;
    const isActive = item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setDrawerOpen(false)}
        className={cn(
          "group relative flex min-h-11 items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition-all duration-150",
          isActive
            ? "bg-primary/10 text-primary font-semibold shadow-[inset_0_0_0_1px_oklch(0.511_0.262_276.966/0.2)] dark:bg-primary/15"
            : "text-muted-foreground hover:bg-secondary/80 hover:text-foreground"
        )}
      >
        {isActive && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-primary"
          />
        )}
        <span className="flex min-w-0 items-center gap-3">
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
              isActive
                ? "bg-primary text-primary-foreground shadow-xs"
                : "bg-secondary/80 text-muted-foreground group-hover:bg-card group-hover:text-foreground"
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="truncate">{item.label}</span>
        </span>

        {item.showReportBadge && pendingReports > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 font-mono text-xs font-bold text-destructive-foreground">
            {pendingReports}
          </span>
        )}
      </Link>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-card/95 backdrop-blur-xl">
      {/* Dedicated Admin Brand Header */}
      <div className="flex h-[72px] items-center justify-between border-b border-border/80 px-5">
        <Link
          href="/"
          onClick={() => setDrawerOpen(false)}
          className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 via-primary to-ai text-white shadow-sm ring-1 ring-primary/25 dark:from-primary dark:to-ai">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <span className="block text-lg font-bold tracking-tight text-foreground">
              Docu<span className="text-primary">Quiz</span>
            </span>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-primary">
              Admin Console
            </span>
          </div>
        </Link>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-label="Đóng thanh quản trị"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </Button>
      </div>

      {/* Grouped Admin Navigation */}
      <nav
        aria-label="Điều hướng quản trị"
        className="studio-scroll flex-1 space-y-6 overflow-y-auto px-3 py-5"
      >
        <div className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
            Phân tích &amp; Doanh thu
          </p>
          {analyticsItems.map(renderNavItem)}
        </div>

        <div className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
            Vận hành hệ thống
          </p>
          {managementItems.map(renderNavItem)}
        </div>
      </nav>

      {/* Bottom Switcher back to Main Site */}
      <div className="border-t border-border/80 p-4 space-y-2">
        <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
          Chuyển giao diện
        </p>
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start"
          asChild
          onClick={() => setDrawerOpen(false)}
        >
          <Link href="/">
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Trang chủ công khai</span>
          </Link>
        </Button>
      </div>
    </div>
  );

  return (
    <div className="studio-mesh-bg flex min-h-screen bg-background text-foreground">
      {/* Desktop Admin Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[276px] shrink-0 border-r border-border/80 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Đóng menu quản trị"
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 h-full w-[284px] max-w-[85vw] border-r border-border bg-card shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Admin Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-4 border-b border-border/75 bg-card/80 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Mở menu quản trị"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </Button>

            <div className="min-w-0 leading-tight">
              <p className="truncate text-base sm:text-lg font-bold tracking-tight text-foreground">
                {pageMeta.title}
              </p>
              <p className="hidden sm:block truncate text-xs text-muted-foreground">
                {pageMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <NotificationBell />
            <ThemeToggle />

            <Link
              href="/profile"
              className="inline-flex items-center gap-2.5 rounded-full border border-border/90 bg-card/90 py-1.5 pl-1.5 pr-3.5 text-sm font-medium text-foreground shadow-2xs transition-colors hover:border-primary/40 hover:bg-accent"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-primary to-ai text-xs font-bold text-primary-foreground">
                {userInitial}
              </span>
              <span className="hidden sm:inline max-w-[140px] truncate">
                {user.displayName}
              </span>
            </Link>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLogout}
              aria-label="Đăng xuất"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </Button>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 lg:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
