"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Send,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AuthSplitShell } from "@/components/auth/auth-split-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api";
import { cn, getFieldError } from "@/lib/utils";
import { authService } from "@/services";

type ResetStep = 1 | 2 | 3;

function ForgotPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") ?? "";

  const [step, setStep] = React.useState<ResetStep>(1);
  const [email, setEmail] = React.useState(initialEmail);
  const [otpCode, setOtpCode] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmNewPassword, setConfirmNewPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);

  const [cooldown, setCooldown] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[]> | undefined
  >(undefined);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setFormError(null);
    setFieldErrors(undefined);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setFormError("Vui lòng nhập email hợp lệ.");
      return;
    }

    setBusy(true);
    try {
      const res = await authService.sendForgotPasswordOtp({
        email: trimmedEmail,
      });
      toast.success(res.message);
      setCooldown(60);
      setStep(2);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        setFieldErrors(err.errors);
      } else {
        setFormError("Không thể gửi mã OTP. Vui lòng thử lại.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors(undefined);

    if (!/^\d{6}$/.test(otpCode.trim())) {
      setFormError("Mã OTP phải gồm đúng 6 chữ số.");
      return;
    }

    setBusy(true);
    try {
      const res = await authService.verifyForgotPasswordOtp({
        email: email.trim(),
        otpCode: otpCode.trim(),
      });
      toast.success(res.message);
      setStep(3);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        setFieldErrors(err.errors);
      } else {
        setFormError("Mã OTP không hợp lệ hoặc đã hết hạn.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors(undefined);

    if (newPassword.length < 6) {
      setFormError("Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setFormError("Xác nhận mật khẩu mới chưa khớp.");
      return;
    }

    setBusy(true);
    try {
      const res = await authService.resetPassword({
        email: email.trim(),
        otpCode: otpCode.trim(),
        newPassword,
        confirmNewPassword,
      });
      toast.success(res.message);
      router.push("/login");
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        setFieldErrors(err.errors);
      } else {
        setFormError("Không thể đặt lại mật khẩu. Vui lòng thử lại.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {step === 1 && "Đặt lại mật khẩu"}
          {step === 2 && "Nhập mã OTP xác thực"}
          {step === 3 && "Thiết lập mật khẩu mới"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {step === 1 &&
            "Nhập email tài khoản để nhận mã xác thực 6 chữ số (hiệu lực 5 phút)."}
          {step === 2 &&
            `Kiểm tra hộp thư ${email} và nhập mã OTP để tiếp tục.`}
          {step === 3 &&
            "Nhập mật khẩu mới (tối thiểu 6 ký tự) cho tài khoản của bạn."}
        </p>
      </div>

      {/* 3-Step Indicator */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { num: 1 as ResetStep, label: "1. Email" },
          { num: 2 as ResetStep, label: "2. Mã OTP" },
          { num: 3 as ResetStep, label: "3. Mật khẩu" },
        ].map((item) => (
          <div
            key={item.num}
            className={cn(
              "rounded-xl border px-2.5 py-2 text-center text-xs font-semibold transition-colors",
              step === item.num
                ? "border-primary bg-primary/10 text-primary"
                : step > item.num
                  ? "border-success-surface-foreground/25 bg-success-surface text-success-surface-foreground"
                  : "border-border bg-secondary/40 text-muted-foreground"
            )}
          >
            {item.label}
          </div>
        ))}
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive-surface px-4 py-3 text-sm text-destructive-surface-foreground"
        >
          {formError}
        </div>
      )}

      {step === 1 && (
        <form onSubmit={handleSendOtp} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="fp-email" className="text-sm font-semibold">
              Email đã đăng ký
            </Label>
            <Input
              id="fp-email"
              type="email"
              autoComplete="email"
              placeholder="sinhvien@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 rounded-xl border-border/80 bg-secondary/45 px-4 focus-visible:bg-card"
            />
            {getFieldError(fieldErrors, "Email") && (
              <p className="text-xs text-destructive">
                {getFieldError(fieldErrors, "Email")}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="h-12 w-full rounded-full text-[15px] font-semibold"
            disabled={busy}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{busy ? "Đang gửi OTP..." : "Gửi mã OTP"}</span>
          </Button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={handleVerifyOtp} className="space-y-4" noValidate>
          <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/45 px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground truncate">
              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <strong className="text-foreground truncate">{email}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setFormError(null);
              }}
              className="shrink-0 font-semibold text-primary hover:underline cursor-pointer"
            >
              Đổi email
            </button>
          </div>

          <div className="space-y-2">
            <Label htmlFor="fp-otp" className="text-sm font-semibold">
              Mã OTP (6 chữ số)
            </Label>
            <Input
              id="fp-otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              autoComplete="one-time-code"
              placeholder="000000"
              value={otpCode}
              onChange={(e) =>
                setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className="h-12 rounded-xl border-border/80 bg-secondary/45 text-center font-mono text-lg font-bold tracking-[0.35em] focus-visible:bg-card"
            />
            {getFieldError(fieldErrors, "OtpCode") && (
              <p className="text-xs text-destructive">
                {getFieldError(fieldErrors, "OtpCode")}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="h-12 w-full rounded-full text-[15px] font-semibold"
            disabled={busy}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{busy ? "Đang xác thực..." : "Xác thực mã OTP"}</span>
          </Button>

          <div className="text-center">
            <button
              type="button"
              disabled={busy || cooldown > 0}
              onClick={() => handleSendOtp()}
              className="text-xs font-semibold text-primary hover:underline disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {cooldown > 0
                ? `Gửi lại mã OTP sau ${cooldown}s`
                : "Chưa nhận được mã? Gửi lại OTP"}
            </button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
          <div className="flex items-center gap-2 rounded-xl border border-success-surface-foreground/25 bg-success-surface px-3.5 py-2.5 text-xs font-medium text-success-surface-foreground">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Đã xác thực OTP cho {email}</span>
          </div>

          <div className="space-y-2">
            <Label htmlFor="fp-new-pwd" className="text-sm font-semibold">
              Mật khẩu mới
            </Label>
            <div className="relative">
              <Input
                id="fp-new-pwd"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Tối thiểu 6 ký tự"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-12 rounded-xl border-border/80 bg-secondary/45 px-4 pr-11 focus-visible:bg-card"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute top-1/2 right-3 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {getFieldError(fieldErrors, "NewPassword") && (
              <p className="text-xs text-destructive">
                {getFieldError(fieldErrors, "NewPassword")}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="fp-confirm-pwd" className="text-sm font-semibold">
              Xác nhận mật khẩu mới
            </Label>
            <Input
              id="fp-confirm-pwd"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu mới"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              className="h-12 rounded-xl border-border/80 bg-secondary/45 px-4 focus-visible:bg-card"
            />
            {getFieldError(fieldErrors, "ConfirmNewPassword") && (
              <p className="text-xs text-destructive">
                {getFieldError(fieldErrors, "ConfirmNewPassword")}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="h-12 w-full rounded-full text-[15px] font-semibold"
            disabled={busy}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{busy ? "Đang cập nhật..." : "Đặt lại mật khẩu mới"}</span>
          </Button>
        </form>
      )}

      <div className="pt-1 text-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại đăng nhập</span>
        </Link>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <AuthSplitShell
      heroEyebrow="Khôi phục tài khoản"
      heroTitle={
        <>
          Lấy lại quyền truy cập
          <br />
          nhanh chóng &amp; an toàn.
        </>
      }
      heroSubtitle="Xác thực bằng mã OTP 6 chữ số gửi trực tiếp về email để đặt lại hoặc tạo mật khẩu mới."
    >
      <React.Suspense
        fallback={
          <div className="py-12 text-center text-sm text-muted-foreground">
            Đang tải...
          </div>
        }
      >
        <ForgotPasswordContent />
      </React.Suspense>
    </AuthSplitShell>
  );
}
