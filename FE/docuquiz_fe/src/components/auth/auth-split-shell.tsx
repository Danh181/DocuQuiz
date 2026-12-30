"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpenCheck, Home, Sparkles } from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AuthSplitShellProps {
  activeTab?: "login" | "register";
  heroEyebrow?: string;
  heroTitle: React.ReactNode;
  heroSubtitle: string;
  children: React.ReactNode;
}

export function AuthSplitShell({
  activeTab,
  heroEyebrow = "AI Study Studio",
  heroTitle,
  heroSubtitle,
  children,
}: AuthSplitShellProps) {
  return (
    <div className="grid min-h-screen w-full lg:grid-cols-2 bg-card text-foreground">
      {/* Left Half: Quizlet-inspired Full-Bleed Illustrated Study Panel */}
      <aside
        aria-label="Giới thiệu DocuQuiz"
        className="relative hidden lg:flex flex-col justify-between overflow-hidden border-r border-border/60 bg-[#FAF9F5] dark:bg-[#141926] p-7 xl:p-10"
      >
        {/* Light Mode Study Background Illustration */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center bg-no-repeat dark:hidden"
          style={{ backgroundImage: "url('/images/auth-study-bg.jpg')" }}
        />

        {/* Dark Mode Study Background Illustration */}
        <div
          aria-hidden="true"
          className="absolute inset-0 hidden bg-cover bg-center bg-no-repeat dark:block"
          style={{ backgroundImage: "url('/images/auth-study-bg-dark.jpg')" }}
        />

        {/* Subtle radial center glow for crisp text legibility (Light & Dark) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,254,250,0.88)_0%,rgba(255,254,250,0.58)_42%,rgba(255,254,250,0.06)_78%)] dark:bg-[radial-gradient(circle_at_center,rgba(20,25,38,0.85)_0%,rgba(20,25,38,0.52)_44%,rgba(20,25,38,0.05)_78%)]"
        />

        {/* Top Eyebrow */}
        <div className="relative z-10 flex items-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/90 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-xs backdrop-blur-sm dark:border-indigo-400/30 dark:bg-slate-900/75 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{heroEyebrow}</span>
          </span>
        </div>

        {/* Center Editorial Headline */}
        <div className="relative z-10 mx-auto max-w-md text-center space-y-4 px-4">
          <h2 className="text-3xl xl:text-[38px] font-extrabold leading-[1.18] tracking-tight text-slate-900 dark:text-white text-balance">
            {heroTitle}
          </h2>
          <p className="text-[15px] xl:text-base font-medium leading-relaxed text-slate-700 dark:text-slate-300">
            {heroSubtitle}
          </p>
        </div>

        {/* Bottom-Left Transparent Brand Wordmark (tucked neatly into bottom-left corner) */}
        <div className="relative z-10 flex items-center">
          <Link
            href="/"
            className="-ml-1 -mb-1 inline-flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-ai text-primary-foreground shadow-sm">
              <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Docu<span className="text-primary">Quiz</span>
            </span>
          </Link>
        </div>
      </aside>

      {/* Right Half: Clean Full-Height Form Panel */}
      <div className="flex min-h-screen flex-col bg-card">
        {/* Top Utility Header */}
        <header className="flex h-[72px] shrink-0 items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-lg lg:invisible focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-ai text-primary-foreground shadow-xs">
              <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold tracking-tight text-foreground">
              Docu<span className="text-primary">Quiz</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" asChild>
              <Link href="/">
                <Home className="h-4 w-4" aria-hidden="true" />
                <span>Trang chủ</span>
              </Link>
            </Button>
          </div>
        </header>

        {/* Mobile Banner Preview */}
        <div className="relative mx-5 mb-2 overflow-hidden rounded-2xl border border-border/70 bg-[#FAF9F5] dark:bg-[#141926] px-5 py-6 text-center lg:hidden">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center bg-no-repeat dark:hidden"
            style={{ backgroundImage: "url('/images/auth-study-bg.jpg')" }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 hidden bg-cover bg-center bg-no-repeat dark:block"
            style={{ backgroundImage: "url('/images/auth-study-bg-dark.jpg')" }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-white/75 dark:bg-[#141926]/75 backdrop-blur-[1px]"
          />
          <div className="relative z-10 space-y-1">
            <p className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              {heroTitle}
            </p>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {heroSubtitle}
            </p>
          </div>
        </div>

        {/* Form Main Area */}
        <main
          id="main-content"
          className="flex flex-1 items-center justify-center px-5 py-6 sm:px-10 sm:py-10"
        >
          <div className="w-full max-w-[430px] space-y-6">
            {/* Quizlet-style Top Tab Switcher (Đăng nhập first, Đăng ký second) */}
            {activeTab && (
              <nav
                aria-label="Chuyển đổi đăng nhập và đăng ký"
                className="flex items-center gap-7 border-b border-border/70 pb-3"
              >
                <Link
                  href="/login"
                  className={cn(
                    "relative pb-1 text-xl font-bold tracking-tight transition-colors",
                    activeTab === "login"
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>Đăng nhập</span>
                  {activeTab === "login" && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[13px] h-[3px] rounded-full bg-gradient-to-r from-primary to-ai"
                    />
                  )}
                </Link>

                <Link
                  href="/register"
                  className={cn(
                    "relative pb-1 text-xl font-bold tracking-tight transition-colors",
                    activeTab === "register"
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>Đăng ký</span>
                  {activeTab === "register" && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[13px] h-[3px] rounded-full bg-gradient-to-r from-primary to-ai"
                    />
                  )}
                </Link>
              </nav>
            )}

            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
