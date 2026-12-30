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
  Sparkles,
  User,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  authOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/explore", label: "Khám phá", icon: Compass },
  { href: "/your-quiz", label: "Bộ đề của tôi", icon: BookOpen, authOnly: true },
  { href: "/create", label: "Tạo Quiz", icon: Sparkles, authOnly: true },
  { href: "/credits", label: "Nạp Credit", icon: Coins },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => {
    if (item.authOnly) return isAuthenticated;
    return true;
  });

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    toast.success("Đã đăng xuất tài khoản.");
    router.push("/");
  };

  const userInitial = user?.displayName?.trim()?.charAt(0)?.toUpperCase() || "U";

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-card/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-ai text-primary-foreground shadow-sm">
            <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-xl font-bold tracking-tight whitespace-nowrap">
            Docu<span className="text-primary">Quiz</span>
          </span>
        </Link>

        {/* Center: 4 Balanced Nav Buttons (Single-line, never wrapping) */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden lg:flex items-center justify-center gap-1 rounded-full border border-border/80 bg-secondary/55 p-1"
        >
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href !== "/" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-all duration-150",
                  isActive
                    ? "bg-card text-primary font-semibold shadow-2xs"
                    : "text-muted-foreground hover:bg-card/70 hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right: Quota + Theme + User + Logout */}
        <div className="flex shrink-0 items-center gap-2">
          {isAuthenticated && user && (
            <Link
              href="/credits"
              title="Lượt tạo AI còn lại (Miễn phí hôm nay + Credit)"
              className="hidden sm:inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-border bg-secondary/70 px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent"
            >
              <span className="inline-flex items-center gap-1 text-primary font-mono font-semibold tabular-nums">
                <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
                {user.quota.dailyFreeRemaining}/{user.quota.dailyFreeLimit}
              </span>
              <span className="text-border">|</span>
              <span className="inline-flex items-center gap-1 text-warning-surface-foreground font-mono font-semibold tabular-nums">
                <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
                {user.quota.paidCredits}
              </span>
            </Link>
          )}

          <NotificationBell />
          <ThemeToggle />

          {!isLoading && (
            <div className="hidden md:flex items-center gap-2">
              {isAuthenticated && user ? (
                <>
                  <Link
                    href="/profile"
                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-border bg-card py-1.5 pl-1.5 pr-3.5 text-sm font-medium text-foreground shadow-2xs hover:border-primary/40 hover:bg-accent transition-colors"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-ai text-xs font-bold text-primary-foreground">
                      {userInitial}
                    </span>
                    <span className="max-w-[130px] truncate">{user.displayName}</span>
                  </Link>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleLogout}
                    aria-label="Đăng xuất"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Đăng xuất</span>
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/login">Đăng nhập</Link>
                  </Button>
                  <Button size="sm" asChild>
                    <Link href="/register">Đăng ký miễn phí</Link>
                  </Button>
                </>
              )}
            </div>
          )}

          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Đóng menu" : "Mở menu điều hướng"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-border bg-card px-4 py-4 lg:hidden">
          {isAuthenticated && user && (
            <div className="mb-3 flex items-center justify-between rounded-xl border border-border bg-secondary/50 px-3.5 py-3">
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold">
                  {user.displayName}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {user.email}
                </p>
              </div>
              <Link
                href="/credits"
                onClick={() => setMobileOpen(false)}
                className="flex shrink-0 items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-sm font-mono tabular-nums"
              >
                <span className="inline-flex items-center gap-1 text-primary">
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  {user.quota.dailyFreeRemaining}/{user.quota.dailyFreeLimit}
                </span>
                <span className="inline-flex items-center gap-1 text-warning-surface-foreground">
                  <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                  {user.quota.paidCredits}
                </span>
              </Link>
            </div>
          )}

          <nav className="flex flex-col gap-1.5" aria-label="Menu di động">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href !== "/" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium",
                    isActive
                      ? "bg-primary/12 text-primary font-semibold"
                      : "text-foreground hover:bg-secondary"
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {isAuthenticated ? (
              <>
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium text-foreground hover:bg-secondary"
                >
                  <User className="h-5 w-5" aria-hidden="true" />
                  <span>Tài khoản cá nhân</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[15px] font-medium text-destructive hover:bg-destructive-surface cursor-pointer"
                >
                  <LogOut className="h-5 w-5" aria-hidden="true" />
                  <span>Đăng xuất</span>
                </button>
              </>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2 pt-3 border-t border-border">
                <Button
                  variant="outline"
                  asChild
                  onClick={() => setMobileOpen(false)}
                >
                  <Link href="/login">Đăng nhập</Link>
                </Button>
                <Button asChild onClick={() => setMobileOpen(false)}>
                  <Link href="/register">Đăng ký</Link>
                </Button>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
