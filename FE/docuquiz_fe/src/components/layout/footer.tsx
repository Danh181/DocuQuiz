import Link from "next/link";
import { BookOpenCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border bg-card/70">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-[15px] text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 text-foreground">
          <BookOpenCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="font-semibold">DocuQuiz</span>
          <span className="text-muted-foreground">
            — Học nhanh hơn từ chính tài liệu của bạn
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/explore" className="hover:text-foreground transition-colors">
            Khám phá bộ đề
          </Link>
          <Link href="/create" className="hover:text-foreground transition-colors">
            Tạo Quiz AI
          </Link>
          <Link href="/credits" className="hover:text-foreground transition-colors">
            Gói Credit
          </Link>
        </div>
      </div>
    </footer>
  );
}
