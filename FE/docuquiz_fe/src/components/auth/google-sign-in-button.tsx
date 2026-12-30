"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { ApiError } from "@/lib/api";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdApi {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with";
      shape?: "rectangular" | "pill";
      width?: number;
      locale?: string;
    }
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleIdApi;
      };
    };
  }
}

const GOOGLE_SCRIPT_ID = "docuquiz-google-gsi-script";

function loadGoogleGsiScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.google?.accounts?.id) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.getElementById(
      GOOGLE_SCRIPT_ID
    ) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Không thể tải Google Identity Services.")),
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.id = GOOGLE_SCRIPT_ID;
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Không thể tải Google Identity Services."));
    document.head.appendChild(script);
  });
}

interface GoogleSignInButtonProps {
  mode?: "signin" | "signup";
  shape?: "rectangular" | "pill";
  onError?: (message: string) => void;
}

export function GoogleSignInButton({
  mode = "signin",
  shape = "pill",
  onError,
}: GoogleSignInButtonProps) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const { googleLogin } = useAuth();

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || "";
  const buttonRef = React.useRef<HTMLDivElement>(null);
  const onErrorRef = React.useRef(onError);
  const [submitting, setSubmitting] = React.useState(false);
  const [scriptFailed, setScriptFailed] = React.useState(false);

  React.useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  React.useEffect(() => {
    if (!clientId) return;
    let active = true;

    loadGoogleGsiScript()
      .then(() => {
        if (!active || !buttonRef.current || !window.google?.accounts?.id) {
          return;
        }
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            if (!response.credential) {
              const msg = "Không nhận được Google ID Token. Vui lòng thử lại.";
              onErrorRef.current?.(msg);
              toast.error(msg);
              return;
            }
            setSubmitting(true);
            try {
              const profile = await googleLogin(response.credential);
              toast.success(`Chào mừng ${profile.displayName}!`);
              router.replace(profile.role === "Admin" ? "/dashboard" : "/");
            } catch (err) {
              const msg =
                err instanceof ApiError
                  ? err.message
                  : "Đăng nhập bằng Google thất bại. Vui lòng thử lại.";
              onErrorRef.current?.(msg);
              toast.error(msg);
            } finally {
              if (active) setSubmitting(false);
            }
          },
        });

        buttonRef.current.innerHTML = "";
        const width = Math.min(
          Math.max(buttonRef.current.offsetWidth || 360, 240),
          400
        );
        window.google.accounts.id.renderButton(buttonRef.current, {
          theme: resolvedTheme === "dark" ? "filled_black" : "outline",
          size: "large",
          text: mode === "signup" ? "signup_with" : "continue_with",
          shape,
          width,
          locale: "vi",
        });
      })
      .catch(() => {
        if (active) setScriptFailed(true);
      });

    return () => {
      active = false;
    };
  }, [clientId, googleLogin, mode, resolvedTheme, router, shape]);

  if (!clientId) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-secondary/40 px-3.5 py-2.5 text-center text-xs text-muted-foreground">
        Đăng nhập Google chưa được cấu hình (<code>NEXT_PUBLIC_GOOGLE_CLIENT_ID</code>).
      </div>
    );
  }

  if (scriptFailed) {
    return (
      <div className="rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5 text-center text-xs text-muted-foreground">
        Không thể tải nút đăng nhập Google. Vui lòng kiểm tra kết nối mạng.
      </div>
    );
  }

  return (
    <div className="relative w-full flex justify-center">
      {/* colorScheme: 'light' matches Google GSI iframe so browsers keep its background transparent in dark mode */}
      <div
        ref={buttonRef}
        style={{ colorScheme: "light" }}
        className="flex min-h-[44px] w-full items-center justify-center overflow-hidden rounded-full"
      />
      {submitting && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-full bg-card/85 text-sm font-medium text-foreground backdrop-blur-[1px]">
          <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          <span>Đang xác thực Google...</span>
        </div>
      )}
    </div>
  );
}
