"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Coins,
  KeyRound,
  Loader2,
  Mail,
  Save,
  Shield,
  ShieldCheck,
  User,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { formatDate, formatDateTime, getFieldError } from "@/lib/utils";
import { authService } from "@/services";

export default function ProfilePage() {
  const router = useRouter();
  const { user, isAuthenticated, isAdmin, isLoading, refreshUser } = useAuth();

  const [draftDisplayName, setDraftDisplayName] = React.useState<string | null>(
    null
  );
  const displayName = draftDisplayName ?? user?.displayName ?? "";
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmNewPassword, setConfirmNewPassword] = React.useState("");
  const [savingPassword, setSavingPassword] = React.useState(false);
  const [passwordErrors, setPasswordErrors] = React.useState<
    Record<string, string[]> | undefined
  >(undefined);

  React.useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, isLoading, router]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (displayName.trim().length < 2) {
      toast.error("Tên hiển thị phải có ít nhất 2 ký tự.");
      return;
    }
    setSavingProfile(true);
    try {
      const res = await authService.updateProfile({
        displayName: displayName.trim(),
      });
      await refreshUser();
      setDraftDisplayName(null);
      toast.success(res.message);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể cập nhật hồ sơ."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordErrors(undefined);

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      toast.error("Vui lòng điền đầy đủ các trường mật khẩu.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error("Xác nhận mật khẩu mới chưa khớp.");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await authService.changePassword({
        currentPassword,
        newPassword,
        confirmNewPassword,
      });
      toast.success(res.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
    } catch (err) {
      if (err instanceof ApiError) {
        setPasswordErrors(err.errors);
        toast.error(err.message);
      } else {
        toast.error("Không thể đổi mật khẩu.");
      }
    } finally {
      setSavingPassword(false);
    }
  };

  if (isLoading || !isAuthenticated || !user) {
    return (
      <PageShell variant="workspace">
        <div className="space-y-6">
          <Skeleton className="h-32 w-full rounded-3xl" />
          <div className="grid gap-5 md:grid-cols-3">
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-80 rounded-2xl" />
            <Skeleton className="h-80 rounded-2xl" />
          </div>
        </div>
      </PageShell>
    );
  }

  const userInitial = user.displayName?.trim()?.charAt(0)?.toUpperCase() || "U";
  const freePercent = Math.round(
    (user.quota.dailyFreeRemaining / Math.max(user.quota.dailyFreeLimit, 1)) *
      100
  );

  return (
    <PageShell variant="workspace">
      <div className="space-y-7">
        {/* Profile Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-ai-surface/70 p-6 sm:p-8 shadow-sm">
          <div
            aria-hidden="true"
            className="studio-dot-grid pointer-events-none absolute inset-0 opacity-50"
          />
          <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex items-center gap-4 min-w-0">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-ai text-2xl font-bold text-primary-foreground shadow-md">
                {userInitial}
              </span>
              <div className="min-w-0 space-y-1">
                <h1 className="truncate text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                  {user.displayName}
                </h1>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{user.email}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Tham gia {formatDate(user.createdAt)}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Role Badge + Google Linked + Admin Console CTA */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {user.isGoogleLinked && (
                <Badge variant="success" className="px-3 py-1.5 text-sm">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Liên kết Google</span>
                </Badge>
              )}

              <Badge
                variant={isAdmin ? "ai" : "secondary"}
                className="px-3.5 py-1.5 text-sm"
              >
                <Shield className="h-4 w-4" aria-hidden="true" />
                <span>Vai trò: {user.role}</span>
              </Badge>

              {isAdmin && (
                <Button variant="ai" size="sm" asChild>
                  <Link href="/dashboard">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Vào Quản trị</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </section>

        {/* Balanced 3-Column Quota Bento */}
        <section className="grid gap-5 md:grid-cols-3">
          <Card>
            <CardContent className="p-6 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">
                    Miễn phí hôm nay
                  </p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-foreground">
                    {user.quota.dailyFreeRemaining}
                    <span className="text-xl font-medium text-muted-foreground">
                      {" "}
                      / {user.quota.dailyFreeLimit}
                    </span>
                  </p>
                </div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/12 text-primary">
                  <Zap className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <Progress value={freePercent} className="h-2" />
              <p className="text-xs sm:text-sm text-muted-foreground">
                Đặt lại vào {formatDateTime(user.quota.nextFreeResetUtc)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex h-full flex-col justify-between p-6 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">
                    Credit vĩnh viễn
                  </p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-foreground">
                    {user.quota.paidCredits}
                    <span className="ml-1.5 text-base font-medium font-sans text-muted-foreground">
                      lượt
                    </span>
                  </p>
                </div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-warning-surface text-warning-surface-foreground">
                  <Coins className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                Không hết hạn, tự động dùng sau khi hết lượt miễn phí.
              </p>
            </CardContent>
          </Card>

          <Card className="border-primary/25 bg-gradient-to-br from-primary/6 via-card to-card">
            <CardContent className="flex h-full flex-col justify-between p-6 space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">
                  Tổng lượt AI khả dụng
                </p>
                <p className="text-3xl font-bold font-mono tabular-nums text-primary">
                  {user.quota.totalAvailable}
                  <span className="ml-1.5 text-base font-medium font-sans text-muted-foreground">
                    lượt
                  </span>
                </p>
              </div>
              <Link
                href="/credits"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                <span>Mua thêm gói Credit</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        </section>

        {/* Equal-Height 2-Column Account Settings */}
        <section className="grid items-stretch gap-6 lg:grid-cols-2">
          {/* Update Profile */}
          <Card className="flex flex-col">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/12 text-primary">
                  <User className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>Thông tin hiển thị</span>
              </CardTitle>
              <CardDescription>
                Tên hiển thị sẽ xuất hiện trên các bộ đề bạn tạo và chia sẻ cho
                cộng đồng.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col">
              <form
                onSubmit={handleSaveProfile}
                className="flex flex-1 flex-col gap-4"
              >
                <div className="space-y-2">
                  <Label htmlFor="profile-email">Email đăng nhập</Label>
                  <Input id="profile-email" value={user.email} disabled />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="profile-name">Tên hiển thị</Label>
                  <Input
                    id="profile-name"
                    value={displayName}
                    onChange={(e) => setDraftDisplayName(e.target.value)}
                    maxLength={150}
                  />
                </div>

                <div className="rounded-xl border border-border bg-secondary/40 px-4 py-3 text-sm text-muted-foreground flex items-center justify-between gap-2">
                  <span>Loại tài khoản</span>
                  <span className="font-semibold text-foreground">
                    {isAdmin ? "Quản trị viên (Admin)" : "Thành viên (User)"}
                  </span>
                </div>

                <div className="mt-auto pt-2">
                  <Button type="submit" disabled={savingProfile}>
                    {savingProfile ? (
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Save className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>Lưu thay đổi</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Change Password / Set Password for Google-only accounts */}
          <Card className="flex flex-col">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/12 text-primary">
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>
                  {user.hasPassword ? "Đổi mật khẩu" : "Thiết lập mật khẩu"}
                </span>
              </CardTitle>
              <CardDescription>
                {user.hasPassword
                  ? "Sử dụng mật khẩu tối thiểu 6 ký tự và không trùng mật khẩu hiện tại."
                  : "Tài khoản của bạn đăng nhập qua Google và chưa có mật khẩu riêng."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col">
              {user.hasPassword ? (
                <form
                  onSubmit={handleChangePassword}
                  className="flex flex-1 flex-col gap-4"
                >
                  <div className="space-y-2">
                    <Label htmlFor="cur-pwd">Mật khẩu hiện tại</Label>
                    <Input
                      id="cur-pwd"
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                    />
                    {getFieldError(passwordErrors, "CurrentPassword") && (
                      <p className="text-xs text-destructive">
                        {getFieldError(passwordErrors, "CurrentPassword")}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="new-pwd">Mật khẩu mới</Label>
                    <Input
                      id="new-pwd"
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                    {getFieldError(passwordErrors, "NewPassword") && (
                      <p className="text-xs text-destructive">
                        {getFieldError(passwordErrors, "NewPassword")}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirm-pwd">Xác nhận mật khẩu mới</Label>
                    <Input
                      id="confirm-pwd"
                      type="password"
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                    />
                    {getFieldError(passwordErrors, "ConfirmNewPassword") && (
                      <p className="text-xs text-destructive">
                        {getFieldError(passwordErrors, "ConfirmNewPassword")}
                      </p>
                    )}
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
                    <Button type="submit" disabled={savingPassword}>
                      {savingPassword ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>Cập nhật mật khẩu</span>
                    </Button>
                    <Link
                      href={`/forgot-password?email=${encodeURIComponent(
                        user.email
                      )}`}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Quên mật khẩu hiện tại?
                    </Link>
                  </div>
                </form>
              ) : (
                <div className="flex flex-1 flex-col justify-between gap-5 rounded-2xl border border-border bg-secondary/40 p-5">
                  <div className="space-y-2 text-sm text-muted-foreground leading-relaxed">
                    <p className="font-semibold text-foreground">
                      Đăng nhập linh hoạt bằng cả Google và Email
                    </p>
                    <p>
                      Bạn có thể tạo thêm mật khẩu bất cứ lúc nào bằng cách xác
                      thực mã OTP gửi tới{" "}
                      <strong className="text-foreground">{user.email}</strong>.
                    </p>
                  </div>
                  <div>
                    <Button asChild>
                      <Link
                        href={`/forgot-password?email=${encodeURIComponent(
                          user.email
                        )}`}
                      >
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                        <span>Đổi mật khẩu</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </PageShell>
  );
}
