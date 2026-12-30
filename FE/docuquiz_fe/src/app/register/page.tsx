"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Send,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { AuthSplitShell } from "@/components/auth/auth-split-shell";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api";
import { getFieldError } from "@/lib/utils";
import { authService } from "@/services";

export default function RegisterPage() {
  const router = useRouter();
  const { register, login, isAuthenticated } = useAuth();

  const [displayName, setDisplayName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [otpCode, setOtpCode] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);

  const [sendingOtp, setSendingOtp] = React.useState(false);
  const [otpSentEmail, setOtpSentEmail] = React.useState<string | null>(null);
  const [cooldown, setCooldown] = React.useState(0);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[]> | undefined
  >(undefined);

  React.useEffect(() => {
    if (isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthenticated, router]);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleSendOtp = async () => {
    setFormError(null);
    setFieldErrors(undefined);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setFormError("Vui lòng nhập địa chỉ email hợp lệ để nhận mã OTP.");
      return;
    }

    setSendingOtp(true);
    try {
      const res = await authService.sendRegisterOtp({ email: trimmedEmail });
      setOtpSentEmail(trimmedEmail);
      setCooldown(60);
      toast.success(res.message);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        setFieldErrors(err.errors);
      } else {
        setFormError("Không thể gửi mã OTP. Vui lòng thử lại.");
      }
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors(undefined);

    if (!displayName.trim() || !email.trim() || !password) {
      setFormError("Vui lòng điền đầy đủ thông tin đăng ký.");
      return;
    }

    if (!/^\d{6}$/.test(otpCode.trim())) {
      setFormError("Vui lòng nhập mã OTP xác thực gồm đúng 6 chữ số.");
      return;
    }

    if (password.length < 6) {
      setFormError("Mật khẩu phải có ít nhất 6 ký tự.");
      return;
    }

    if (password !== confirmPassword) {
      setFormError("Xác nhận mật khẩu chưa khớp.");
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
        otpCode: otpCode.trim(),
      });
      await login({ email: email.trim(), password });
      toast.success(
        "Đăng ký thành công! Bạn có 5 lượt tạo Quiz AI miễn phí hôm nay."
      );
      router.push("/");
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        setFieldErrors(err.errors);
      } else {
        setFormError("Đăng ký thất bại. Vui lòng thử lại.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const nameError = getFieldError(fieldErrors, "DisplayName");
  const emailError = getFieldError(fieldErrors, "Email");
  const otpError = getFieldError(fieldErrors, "OtpCode");
  const passwordError = getFieldError(fieldErrors, "Password");

  return (
    <AuthSplitShell
      activeTab="register"
      heroEyebrow="Miễn phí 5 lượt AI / ngày"
      heroTitle={
        <>
          Cách học tuyệt nhất.
          <br />
          Đăng ký miễn phí ngay.
        </>
      }
      heroSubtitle="Tự động quét mục lục giáo trình, sinh câu hỏi trắc nghiệm có giải thích kèm số trang và tạo sẵn Flashcard."
    >
      <div className="space-y-5">
        {/* Top Social Signup (Quizlet placement) */}
        <GoogleSignInButton mode="signup" shape="pill" onError={setFormError} />

        {/* Divider */}
        <div className="relative py-0.5">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border/80" />
          </div>
          <div className="relative flex justify-center text-xs font-medium">
            <span className="bg-card px-3 text-muted-foreground">
              hoặc đăng ký bằng email
            </span>
          </div>
        </div>

        {/* Email OTP Registration Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive-surface px-4 py-3 text-sm text-destructive-surface-foreground"
            >
              {formError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="reg-name" className="text-sm font-semibold">
              Tên hiển thị
            </Label>
            <Input
              id="reg-name"
              autoComplete="name"
              placeholder="VD: Nguyễn Minh Anh"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              aria-invalid={Boolean(nameError)}
              className="h-11 rounded-xl border-border/80 bg-secondary/45 px-4 focus-visible:bg-card"
            />
            {nameError && (
              <p className="text-xs text-destructive">{nameError}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-email" className="text-sm font-semibold">
              Email
            </Label>
            <div className="flex gap-2">
              <Input
                id="reg-email"
                type="email"
                autoComplete="email"
                placeholder="sinhvien@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(emailError)}
                className="h-11 flex-1 rounded-xl border-border/80 bg-secondary/45 px-4 focus-visible:bg-card"
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleSendOtp}
                disabled={sendingOtp || cooldown > 0}
                className="h-11 shrink-0 rounded-xl whitespace-nowrap"
              >
                {sendingOtp ? (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {cooldown > 0 ? `Gửi lại (${cooldown}s)` : "Gửi mã OTP"}
                </span>
              </Button>
            </div>
            {emailError && (
              <p className="text-xs text-destructive">{emailError}</p>
            )}
            {otpSentEmail && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-success-surface-foreground">
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  Đã gửi mã OTP đến <strong>{otpSentEmail}</strong> (hiệu lực 5
                  phút).
                </span>
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="reg-otp"
              className="flex items-center gap-1.5 text-sm font-semibold"
            >
              <Mail className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Mã OTP xác thực (6 chữ số)</span>
            </Label>
            <Input
              id="reg-otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              autoComplete="one-time-code"
              placeholder="Nhập 6 chữ số từ email"
              value={otpCode}
              onChange={(e) =>
                setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              aria-invalid={Boolean(otpError)}
              className="h-11 rounded-xl border-border/80 bg-secondary/45 text-center font-mono text-base font-semibold tracking-[0.3em] focus-visible:bg-card"
            />
            {otpError && <p className="text-xs text-destructive">{otpError}</p>}
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="reg-password" className="text-sm font-semibold">
                Mật khẩu
              </Label>
              <div className="relative">
                <Input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Tối thiểu 6 ký tự"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={Boolean(passwordError)}
                  className="h-11 rounded-xl border-border/80 bg-secondary/45 px-3.5 pr-10 focus-visible:bg-card"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {passwordError && (
                <p className="text-xs text-destructive">{passwordError}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reg-confirm" className="text-sm font-semibold">
                Xác nhận mật khẩu
              </Label>
              <Input
                id="reg-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Nhập lại mật khẩu"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-11 rounded-xl border-border/80 bg-secondary/45 px-3.5 focus-visible:bg-card"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <Button
              type="submit"
              className="h-12 w-full rounded-full text-[15px] font-semibold shadow-sm"
              size="lg"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isSubmitting ? "Đang tạo tài khoản..." : "Đăng ký tài khoản"}
              </span>
            </Button>

            <Button
              type="button"
              variant="outline"
              className="h-12 w-full rounded-full border-border/90 bg-secondary/35 text-sm font-semibold text-foreground hover:bg-secondary/70"
              asChild
            >
              <Link href="/login">Đã có tài khoản? Đăng nhập</Link>
            </Button>
          </div>
        </form>
      </div>
    </AuthSplitShell>
  );
}
