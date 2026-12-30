import * as React from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { cn } from "@/lib/utils";

interface PageShellProps {
  children: React.ReactNode;
  className?: string;
  hideFooter?: boolean;
  variant?: "public" | "workspace";
}

export function PageShell({
  children,
  className,
  hideFooter = false,
  variant = "public",
}: PageShellProps) {
  if (variant === "workspace") {
    return <WorkspaceShell className={className}>{children}</WorkspaceShell>;
  }

  return (
    <div className="studio-mesh-bg flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main id="main-content" className={cn("flex-1", className)}>
        {children}
      </main>
      {!hideFooter && <Footer />}
    </div>
  );
}
