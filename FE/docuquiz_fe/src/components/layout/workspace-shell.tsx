"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  BookOpenCheck,
  Coins,
  Compass,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  Sparkles,
  User,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface SidebarNavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  authOnly?: boolean;
  adminOnly?: boolean;
}

const SIDEBAR_ITEMS: SidebarNavItem[] = [
  { href: "/dashboard", label: "Bộ đề của tôi", icon: BookOpen, authOnly: true },
  { href: "/explore", label: "Khám phá cộng đồng", icon: Compass },
  { href: "/create", label: "Studio tạo Quiz", icon: Sparkles, authOnly: true },
  { href: "/credits", label: "Gói Credit", icon: Coins },
  { href: "/profile", label: "Tài khoản", icon: User, authOnly: true },
  { href: "/admin", label: "Quản trị hệ thống", icon: ShieldCheck, adminOnly: true },
];

function getSectionTitle(pathname: string): string {
  if (pathname.startsWith("/dashboard")) return "Bộ đề của tôi";
  if (pathname.startsWith("/explore")) return "Khám phá cộng đồng";
  if (pathname.startsWith("/create")) return "Studio tạo Quiz & Flashcard";
  if (pathname.startsWith("/credits")) return "Nạp Credit AI";
  if (pathname.startsWith("/profile")) return "Tài khoản cá nhân";
  if (pathname.startsWith("/admin")) return "Bảng điều khiển quản trị";
  return "DocuQuiz";
}

interface WorkspaceShellProps {
  children: React.ReactNode;
  className?: string;
}

export function WorkspaceShell({ children, className }: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isAdmin, isLoading, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const visibleItems = SIDEBAR_ITEMS.filter((item) => {
    if (item.adminOnly) return isAdmin;
    if (item.authOnly) return isAuthenticated;
    return true;
  });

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

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-18 items-center justify-between border-b border-border px-5">
        <Link
          href="/"
          onClick={() => setDrawerOpen(false)}
          className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-ai text-primary-foreground shadow-sm">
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
      <div className="p-4 pb-2">
        <Button
          variant="ai"
          size="lg"
          className="w-full justify-center rounded-xl"
          asChild
          onClick={() => setDrawerOpen(false)}
        >
          <Link href={isAuthenticated ? "/create" : "/register"}>
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>Tạo bộ đề mới</span>
          </Link>
        </Button>
      </div>

      {/* Navigation */}
      <nav
        aria-label="Điều hướng không gian làm việc"
        className="flex-1 space-y-1.5 overflow-y-auto px-3 py-3"
      >
        {visibleItems.map((item) => {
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
                "flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition-all duration-150",
                isActive
                  ? "bg-primary/12 text-primary font-semibold shadow-2xs"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              <Icon
                className={cn(
                  "h-5 w-5 shrink-0",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
                aria-hidden="true"
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom Quota or Auth CTA */}
      <div className="border-t border-border p-4">
        {isAuthenticated && user ? (
          <div className="rounded-xl border border-border bg-secondary/55 p-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <Zap className="h-4 w-4 text-primary" aria-hidden="true" />
                Lượt AI miễn phí
              </span>
              <span className="font-mono font-bold text-primary tabular-nums">
                {user.quota.dailyFreeRemaining}/{user.quota.dailyFreeLimit}
              </span>
            </div>

            <Progress value={freePercent} className="h-2" />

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
              className="w-full"
              asChild
              onClick={() => setDrawerOpen(false)}
            >
              <Link href="/credits">Nạp thêm Credit</Link>
            </Button>
          </div>
        ) : !isLoading ? (
          <div className="rounded-xl border border-primary/25 bg-accent/60 p-4 space-y-3">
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
              <Button
                size="sm"
                asChild
                onClick={() => setDrawerOpen(false)}
              >
                <Link href="/register">Đăng ký</Link>
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[272px] shrink-0 border-r border-border bg-card lg:block">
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
          <aside className="relative z-10 h-full w-[280px] max-w-[85vw] border-r border-border bg-card shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-18 items-center justify-between gap-4 border-b border-border bg-card/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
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

            <div className="min-w-0">
              <p className="truncate text-base sm:text-lg font-semibold tracking-tight text-foreground">
                {getSectionTitle(pathname)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />

            {!isLoading && isAuthenticated && user ? (
              <>
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-2.5 rounded-full border border-border bg-secondary/60 py-1.5 pl-1.5 pr-3.5 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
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
