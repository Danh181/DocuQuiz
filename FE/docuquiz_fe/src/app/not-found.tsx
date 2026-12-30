import Link from "next/link";
import { Compass, FileQuestion, Home } from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function NotFound() {
  return (
    <PageShell>
      <div className="mx-auto max-w-lg px-4 py-20">
        <Card>
          <CardContent className="p-8 text-center space-y-4">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <FileQuestion className="h-7 w-7" aria-hidden="true" />
            </span>
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
              404 — Không tìm thấy trang
            </p>
            <h1 className="text-2xl font-bold tracking-tight">
              Trang bạn tìm không tồn tại
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Liên kết có thể đã bị thay đổi hoặc bộ đề đã được chuyển sang chế
              độ riêng tư.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Button asChild>
                <Link href="/">
                  <Home className="h-4 w-4" aria-hidden="true" />
                  <span>Về trang chủ</span>
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/explore">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>Khám phá bộ đề</span>
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </PageShell>
  );
}
