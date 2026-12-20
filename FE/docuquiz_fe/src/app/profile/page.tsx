"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Coins,
  KeyRound,
  Loader2,
  Save,
  Shield,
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
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { formatDate, formatDateTime, getFieldError } from "@/lib/utils";
import { authService } from "@/services";

export default function ProfilePage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, refreshUser } = useAuth();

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
        <div className="space-y-5">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell variant="workspace">
      <div className="max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Tài khoản cá nhân
            </h1>
            <p className="text-sm text-muted-foreground">
              Quản lý hồ sơ, hạn mức tạo Quiz AI và bảo mật tài khoản.
            </p>
          </div>
          <Badge variant={user.role === "Admin" ? "ai" : "secondary"}>
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Vai trò: {user.role}</span>
          </Badge>
        </div>

        {/* Quota Overview */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Hạn mức AI hiện tại</CardTitle>
            <CardDescription>
              Tham gia từ ngày {formatDate(user.createdAt)} · Lượt miễn phí đặt
              lại vào {formatDateTime(user.quota.nextFreeResetUtc)}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-secondary/45 p-5">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Zap className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Miễn phí hôm nay</span>
              </div>
              <p className="mt-2 text-3xl font-bold font-mono tabular-nums">
                {user.quota.dailyFreeRemaining} / {user.quota.dailyFreeLimit}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-secondary/45 p-5">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Coins
                  className="h-4 w-4 text-warning-surface-foreground"
                  aria-hidden="true"
                />
                <span>Credit vĩnh viễn</span>
              </div>
              <p className="mt-2 text-3xl font-bold font-mono tabular-nums">
                {user.quota.paidCredits}
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-primary/25 bg-accent/55 p-5">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Tổng lượt khả dụng
                </p>
                <p className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-primary">
                  {user.quota.totalAvailable}
                </p>
              </div>
              <Link
                href="/credits"
                className="mt-2 text-sm font-semibold text-primary hover:underline"
              >
                Mua thêm Credit →
              </Link>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Update Profile */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <User className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Thông tin hiển thị</span>
              </CardTitle>
              <CardDescription>
                Tên hiển thị sẽ xuất hiện trên các bộ đề bạn chia sẻ.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="profile-email">Email</Label>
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

                <Button type="submit" disabled={savingProfile}>
                  {savingProfile ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Lưu thay đổi</span>
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Change Password */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Đổi mật khẩu</span>
              </CardTitle>
              <CardDescription>
                Sử dụng mật khẩu tối thiểu 6 ký tự và không trùng mật khẩu cũ.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-4">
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

                <Button type="submit" disabled={savingPassword}>
                  {savingPassword ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Cập nhật mật khẩu</span>
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
