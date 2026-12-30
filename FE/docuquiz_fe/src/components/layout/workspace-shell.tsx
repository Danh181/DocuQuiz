"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  BookOpenCheck,
  Coins,
  Compass,
  LogOut,
  Menu,
  Plus,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface SidebarNavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: "study" | "account";
  authOnly?: boolean;
}

const SIDEBAR_ITEMS: SidebarNavItem[] = [
  {
    href: "/your-quiz",
    label: "Bộ đề của tôi",
    icon: BookOpen,
    group: "study",
    authOnly: true,
  },
  {
    href: "/bookmarks",
    label: "Bộ đề đã lưu",
    icon: Bookmark,
    group: "study",
    authOnly: true,
  },
  {
    href: "/explore",
    label: "Khám phá cộng đồng",
    icon: Compass,
    group: "study",
  },
  {
    href: "/create",
    label: "Studio tạo Quiz",
    icon: Sparkles,
    group: "study",
    authOnly: true,
  },
  {
    href: "/credits",
    label: "Gói Credit",
    icon: Coins,
    group: "account",
  },
];

function getSectionMeta(pathname: string): { title: string; subtitle: string } {
  if (pathname.startsWith("/your-quiz")) {
    return {
      title: "Bộ đề của tôi",
      subtitle: "Quản lý học liệu và tiếp tục ôn tập",
    };
  }
  if (pathname.startsWith("/bookmarks")) {
    return {
      title: "Bộ đề đã lưu",
      subtitle: "Danh sách bộ đề yêu thích để mở ôn luyện nhanh",
    };
  }
  if (pathname.startsWith("/explore")) {
    return {
      title: "Khám phá cộng đồng",
      subtitle: "Tìm bộ đề công khai từ sinh viên & giáo viên",
    };
  }
  if (pathname.startsWith("/create")) {
    return {
      title: "AI Study Studio",
      subtitle: "Biến PDF, DOCX, ảnh chụp thành Quiz & Flashcard",
    };
  }
  if (pathname.startsWith("/credits")) {
    return {
      title: "Gói Credit AI",
      subtitle: "Lượt vĩnh viễn không hết hạn, thanh toán VNPay",
    };
  }
  if (pathname.startsWith("/profile")) {
    return {
      title: "Tài khoản cá nhân",
      subtitle: "Hồ sơ, hạn mức AI và bảo mật",
    };
  }
  if (pathname.startsWith("/notifications")) {
    return {
      title: "Thông báo",
      subtitle: "Theo dõi đánh giá bộ đề, lượt AI, thanh toán và kiểm duyệt",
    };
  }
  return { title: "DocuQuiz", subtitle: "AI Study Studio" };
}

interface WorkspaceShellProps {
  children: React.ReactNode;
  className?: string;
}

export function WorkspaceShell({ children, className }: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const visibleItems = SIDEBAR_ITEMS.filter((item) => {
    if (item.authOnly) return isAuthenticated;
    return true;
  });

  const studyItems = visibleItems.filter((i) => i.group === "study");
  const accountItems = visibleItems.filter((i) => i.group === "account");

  const handleLogout = async () => {
    await logout();
    setDrawerOpen(false);
    toast.success("Đã đăng xuất tài khoản.");
    router.push("/");
  };

  const userInitial = user?.displayName?.trim()?.charAt(0)?.toUpperCase() || "U";
  const freePercent = user
    ? Math.round(
        (user.quota.dailyFreeRemaining / Math.max(user.quota.dailyFreeLimit, 1)) *
          100
      )
    : 0;
  const sectionMeta = getSectionMeta(pathname);

  const renderNavLink = (item: SidebarNavItem) => {
    const Icon = item.icon;
    const isActive =
      pathname === item.href ||
      (item.href !== "/" && pathname.startsWith(`${item.href}/`));

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setDrawerOpen(false)}
        className={cn(
          "group relative flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition-all duration-150",
          isActive
            ? "bg-primary/10 text-primary font-semibold shadow-[inset_0_0_0_1px_oklch(0.511_0.262_276.966/0.18)] dark:bg-primary/15"
            : "text-muted-foreground hover:bg-secondary/80 hover:text-foreground"
        )}
      >
        {isActive && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-primary"
          />
        )}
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
      </Link>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-card/95 backdrop-blur-xl">
      {/* Brand */}
      <div className="flex h-[72px] items-center justify-between border-b border-border/80 px-5">
        <Link
          href="/"
          onClick={() => setDrawerOpen(false)}
          className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary via-primary to-ai text-primary-foreground shadow-sm ring-1 ring-primary/20">
            <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <span className="block text-xl font-bold tracking-tight text-foreground">
              Docu<span className="text-primary">Quiz</span>
            </span>
            <span className="block text-xs font-medium text-muted-foreground">
              AI Study Studio
            </span>
          </div>
        </Link>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-label="Đóng thanh điều hướng"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </Button>
      </div>

      {/* Primary Action */}
      <div className="p-4 pb-3">
        <Button
          variant="ai"
          size="lg"
          className="w-full justify-center rounded-xl shadow-md shadow-primary/15"
          asChild
          onClick={() => setDrawerOpen(false)}
        >
          <Link href={isAuthenticated ? "/create" : "/register"}>
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>Tạo bộ đề mới</span>
          </Link>
        </Button>
      </div>

      {/* Grouped Navigation */}
      <nav
        aria-label="Điều hướng không gian làm việc"
        className="studio-scroll flex-1 space-y-5 overflow-y-auto px-3 py-2"
      >
        <div className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
            Học tập &amp; Sáng tạo
          </p>
          {studyItems.map(renderNavLink)}
        </div>

        <div className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
            Quản lý &amp; Tiện ích
          </p>
          {accountItems.map(renderNavLink)}
        </div>
      </nav>

      {/* Bottom Quota or Auth CTA */}
      <div className="border-t border-border/80 p-4">
        {isAuthenticated && user ? (
          <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/8 via-card to-ai-surface/60 p-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <Zap className="h-4 w-4 text-primary" aria-hidden="true" />
                Lượt AI miễn phí
              </span>
              <span className="font-mono font-bold text-primary tabular-nums">
                {user.quota.dailyFreeRemaining}/{user.quota.dailyFreeLimit}
              </span>
            </div>

            <Progress value={freePercent} className="h-2 bg-card/80" />

            <div className="flex items-center justify-between pt-0.5 text-sm">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Coins
                  className="h-4 w-4 text-warning-surface-foreground"
                  aria-hidden="true"
                />
                Credit vĩnh viễn
              </span>
              <span className="font-mono font-bold text-foreground tabular-nums">
                {user.quota.paidCredits}
              </span>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="w-full bg-card/90 hover:bg-card"
              asChild
              onClick={() => setDrawerOpen(false)}
            >
              <Link href="/credits">
                <span>Nạp thêm Credit</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        ) : !isLoading ? (
          <div className="rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-ai-surface/60 p-4 space-y-3">
            <p className="text-sm font-semibold text-foreground">
              Tặng 5 lượt AI miễn phí mỗi ngày
            </p>
            <p className="text-[13px] text-muted-foreground leading-relaxed">
              Đăng nhập để lưu bộ đề, tạo Quiz từ PDF/DOCX và ảnh chụp.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                asChild
                onClick={() => setDrawerOpen(false)}
              >
                <Link href="/login">Đăng nhập</Link>
              </Button>
              <Button size="sm" asChild onClick={() => setDrawerOpen(false)}>
                <Link href="/register">Đăng ký</Link>
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="studio-mesh-bg flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[276px] shrink-0 border-r border-border/80 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Đóng menu"
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 h-full w-[284px] max-w-[85vw] border-r border-border bg-card shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Frosted Topbar */}
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-4 border-b border-border/75 bg-card/75 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Mở menu điều hướng"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </Button>

            <div className="min-w-0 leading-tight">
              <p className="truncate text-base sm:text-lg font-bold tracking-tight text-foreground">
                {sectionMeta.title}
              </p>
              <p className="hidden sm:block truncate text-xs text-muted-foreground">
                {sectionMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <NotificationBell />
            <ThemeToggle />

            {!isLoading && isAuthenticated && user ? (
              <>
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
              </>
            ) : !isLoading ? (
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/login">Đăng nhập</Link>
                </Button>
                <Button size="sm" asChild>
                  <Link href="/register">Đăng ký</Link>
                </Button>
              </div>
            ) : null}
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main
          id="main-content"
          className={cn(
            "mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 lg:px-8",
            className
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
