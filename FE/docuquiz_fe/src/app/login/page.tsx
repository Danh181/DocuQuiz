"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { toast } from "sonner";
import { AuthSplitShell } from "@/components/auth/auth-split-shell";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api";
import { getFieldError } from "@/lib/utils";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isAdmin } = useAuth();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[]> | undefined
  >(undefined);

  React.useEffect(() => {
    if (isAuthenticated) {
      router.replace(isAdmin ? "/dashboard" : "/");
    }
  }, [isAdmin, isAuthenticated, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors(undefined);

    if (!email.trim() || !password) {
      setFormError("Vui lòng nhập đầy đủ email và mật khẩu.");
      return;
    }

    setIsSubmitting(true);
    try {
      const profile = await login({ email: email.trim(), password });
      toast.success(`Chào mừng trở lại, ${profile.displayName}!`);
      router.replace(profile.role === "Admin" ? "/dashboard" : "/");
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        setFieldErrors(err.errors);
      } else {
        setFormError("Đăng nhập thất bại. Vui lòng thử lại.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const emailError = getFieldError(fieldErrors, "Email");
  const passwordError = getFieldError(fieldErrors, "Password");

  return (
    <AuthSplitShell
      activeTab="login"
      heroEyebrow="AI Study Studio"
      heroTitle={
        <>
          Học thông minh hơn.
          <br />
          Ôn thi hiệu quả cùng AI.
        </>
      }
      heroSubtitle="Tải lên PDF, DOCX hay ảnh chụp bài giảng để tạo Quiz trắc nghiệm và Flashcard chỉ trong vài giây."
    >
      <div className="space-y-5">
        {/* Top Social Login (Quizlet placement) */}
        <GoogleSignInButton mode="signin" shape="pill" onError={setFormError} />

        {/* Divider */}
        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border/80" />
          </div>
          <div className="relative flex justify-center text-xs font-medium">
            <span className="bg-card px-3 text-muted-foreground">
              hoặc bằng email
            </span>
          </div>
        </div>

        {/* Email Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive-surface px-4 py-3 text-sm text-destructive-surface-foreground"
            >
              {formError}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="login-email" className="text-sm font-semibold">
              Email
            </Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="sinhvien@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(emailError)}
              className="h-12 rounded-xl border-border/80 bg-secondary/45 px-4 focus-visible:bg-card"
            />
            {emailError && (
              <p className="text-xs text-destructive">{emailError}</p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="login-password" className="text-sm font-semibold">
                Mật khẩu
              </Label>
              <Link
                href={
                  email.trim()
                    ? `/forgot-password?email=${encodeURIComponent(
                        email.trim()
                      )}`
                    : "/forgot-password"
                }
                className="text-xs font-semibold text-primary hover:underline"
              >
                Quên mật khẩu?
              </Link>
            </div>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Nhập mật khẩu của bạn"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(passwordError)}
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
            {passwordError && (
              <p className="text-xs text-destructive">{passwordError}</p>
            )}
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
                <LogIn className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              className="h-12 w-full rounded-full border-border/90 bg-secondary/35 text-sm font-semibold text-foreground hover:bg-secondary/70"
              asChild
            >
              <Link href="/register">Chưa có tài khoản? Đăng ký miễn phí</Link>
            </Button>
          </div>
        </form>
      </div>
    </AuthSplitShell>
  );
}
