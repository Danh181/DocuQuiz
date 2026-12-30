"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookMarked,
  Check,
  CheckCircle2,
  Compass,
  FileCheck2,
  GraduationCap,
  Images,
  Lightbulb,
  ListChecks,
  ListTree,
  PenSquare,
  Sparkles,
  UploadCloud,
  Users,
} from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { DeckCard } from "@/components/shared/deck-card";
import { HomeDeckSearch } from "@/components/shared/home-deck-search";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { exploreService } from "@/services";
import type { DeckSummaryResponse } from "@/types/api";

const WORKFLOW_STEPS = [
  {
    step: "01",
    icon: UploadCloud,
    title: "Tải lên mọi loại tài liệu",
    description:
      "Chọn giáo trình PDF (kể cả bản scan), file Word DOCX hoặc tối đa 10 ảnh chụp đề cương, trang sách.",
  },
  {
    step: "02",
    icon: ListTree,
    title: "Chọn chương & cấu hình AI",
    description:
      "Hệ thống tự quét mục lục theo trang/chương để bạn chọn đúng phần sắp thi, tùy chỉnh số câu và độ khó.",
  },
  {
    step: "03",
    icon: ListChecks,
    title: "Ôn Quiz, Thi thử & Flashcard",
    description:
      "Luyện trắc nghiệm có giải thích + số trang nguồn, lật thẻ Flashcard 3D hoặc chia sẻ link cho cả lớp.",
  },
];

const MINI_TOC_DEMO = [
  { idx: 1, title: "Chương I: Cơ sở hình thành và phát triển", pages: "tr. 25–56", active: true },
  { idx: 2, title: "Chương II: Vấn đề dân tộc & giải phóng", pages: "tr. 57–96", active: false },
  { idx: 3, title: "Chương III: Chủ nghĩa xã hội ở Việt Nam", pages: "tr. 97–127", active: false },
];

const AUDIENCES = [
  {
    icon: GraduationCap,
    badge: "Học sinh · Sinh viên",
    title: "Ôn thi nhanh gấp 5 lần từ chính giáo trình",
    topBar: "from-primary to-ai",
    iconBox: "bg-primary/12 text-primary",
    points: [
      "Tặng 5 lượt tạo Quiz AI miễn phí mỗi ngày, hỗ trợ tới 100 câu hỏi/lượt.",
      "Chọn chế độ Luyện tập (xem đáp án + số trang ngay) hoặc Thi thử tự chấm điểm.",
      "Lật Flashcard mượt mà, đánh dấu thẻ đã thuộc và ôn riêng danh sách câu làm sai.",
    ],
  },
  {
    icon: Users,
    badge: "Giáo viên · Giảng viên",
    title: "Soạn bộ đề kiểm tra cho lớp chỉ trong 1 phút",
    topBar: "from-success to-info",
    iconBox: "bg-success-surface text-success-surface-foreground",
    points: [
      "Trích xuất ngân hàng câu hỏi PDF/DOCX có sẵn đáp án mà không cần gõ tay lại.",
      "Hỗ trợ câu hỏi chọn nhiều đáp án đúng (A–J), sắp xếp và chỉnh sửa chi tiết từng câu.",
      "Chia sẻ 1 đường link duy nhất để học sinh vào ôn tập trực tiếp không rườm rà.",
    ],
  },
];

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  const [featuredDecks, setFeaturedDecks] = React.useState<DeckSummaryResponse[]>([]);
  const [loadingDecks, setLoadingDecks] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    exploreService
      .getPublicDecks({ sortBy: "topRated", page: 1, pageSize: 3 })
      .then((res) => {
        if (active) setFeaturedDecks(res.data.items);
      })
      .catch(() => {
        // Silently ignore if backend is offline.
      })
      .finally(() => {
        if (active) setLoadingDecks(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <PageShell>
      {/* CENTERED HERO SECTION */}
      <section className="relative border-b border-border/80 bg-gradient-to-b from-primary/8 via-card/60 to-background">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="studio-dot-grid absolute inset-0 opacity-45" />
          <div className="absolute -top-24 left-1/2 h-80 w-[760px] -translate-x-1/2 rounded-full bg-gradient-to-r from-primary/18 via-ai/15 to-info/18 blur-3xl" />
        </div>

        <div className="relative mx-auto flex max-w-4xl flex-col items-center px-4 py-16 text-center sm:px-6 lg:py-24 lg:px-8">
          <Badge variant="ai" className="px-4 py-1.5 text-sm shadow-2xs">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>AI Study Studio cho Học sinh, Sinh viên &amp; Giáo viên</span>
          </Badge>

          <h1 className="mt-6 text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-[58px] text-balance leading-[1.12]">
            Biến giáo trình &amp; đề cương thành{" "}
            <span className="bg-gradient-to-r from-primary via-ai to-primary bg-clip-text text-transparent">
              Quiz ôn thi bằng AI
            </span>
          </h1>

          <p className="mt-5 max-w-2xl text-base sm:text-lg text-muted-foreground leading-relaxed">
            Tải lên PDF văn bản, PDF bản scan, DOCX hay ảnh chụp bài giảng.
            DocuQuiz tự động quét mục lục, sinh câu hỏi trắc nghiệm có{" "}
            <span className="font-semibold text-foreground">
              giải thích kèm số trang tham chiếu
            </span>{" "}
            và tạo sẵn Flashcard trong vài giây.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Button
              variant="ai"
              size="lg"
              className="shadow-md shadow-primary/20"
              asChild
            >
              <Link href={isAuthenticated ? "/create" : "/register"}>
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                <span>
                  {isAuthenticated ? "Vào Studio tạo Quiz" : "Bắt đầu miễn phí"}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/explore">
                <Compass className="h-5 w-5" aria-hidden="true" />
                <span>Khám phá bộ đề</span>
              </Link>
            </Button>
          </div>

          {/* 3 Clear Studio Highlight Cards */}
          <div className="mt-12 grid w-full max-w-3xl gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-border/90 bg-card/95 px-5 py-4 text-center shadow-xs">
              <p className="text-xl sm:text-2xl font-bold text-primary">
                5 lượt miễn phí
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Tạo Quiz bằng AI mỗi ngày
              </p>
            </div>
            <div className="rounded-2xl border border-border/90 bg-card/95 px-5 py-4 text-center shadow-xs">
              <p className="text-xl sm:text-2xl font-bold text-foreground">
                Tối đa 200 trang
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Quét mục lục &amp; đọc PDF bản scan
              </p>
            </div>
            <div className="rounded-2xl border border-border/90 bg-card/95 px-5 py-4 text-center shadow-xs">
              <p className="text-xl sm:text-2xl font-bold text-foreground">
                Tối đa 100 câu hỏi
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Sinh nhanh trong mỗi lượt AI
              </p>
            </div>
          </div>

          {/* Live Autocomplete Search Bar */}
          <HomeDeckSearch />
        </div>
      </section>

      {/* 3-STEP WORKFLOW */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto mb-10 max-w-2xl text-center space-y-2.5">
          <Badge variant="default">Quy trình 3 bước</Badge>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-balance">
            Từ tài liệu dày cộm đến thuộc bài chỉ trong 1 phút
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {WORKFLOW_STEPS.map((s) => {
            const Icon = s.icon;
            return (
              <Card
                key={s.step}
                className="relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40"
              >
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/12 text-primary">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-3xl font-bold text-primary/20">
                      {s.step}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-lg font-bold">{s.title}</h3>
                    <p className="text-[15px] text-muted-foreground leading-relaxed">
                      {s.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* ASYMMETRIC BENTO FEATURE SHOWCASE */}
      <section className="border-y border-border/80 bg-card/45">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-10">
          <div className="mx-auto max-w-2xl text-center space-y-2.5">
            <Badge variant="ai">4 chế độ linh hoạt · Đủ mọi loại học liệu</Badge>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-balance">
              Thiết kế riêng cho cách ôn tập thực tế tại trường
            </h2>
            <p className="text-base text-muted-foreground leading-relaxed">
              Không chỉ sinh câu hỏi ngẫu nhiên — DocuQuiz hiểu cấu trúc chương
              mục, đọc được cả tài liệu scan và giữ quyền riêng tư cho tệp gốc.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Large Bento Card 1 (7 cols): TOC + Scan PDF */}
            <Card className="overflow-hidden lg:col-span-7">
              <span
                aria-hidden="true"
                className="block h-1 w-full bg-gradient-to-r from-primary to-ai"
              />
              <CardContent className="grid h-full items-center gap-6 p-6 sm:p-7 md:grid-cols-12">
                <div className="space-y-3 md:col-span-6">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/12 text-primary">
                    <ListTree className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <Badge variant="ai">PDF Văn bản &amp; PDF Scan OCR</Badge>
                  <h3 className="text-xl font-bold leading-snug">
                    Quét mục lục tự động &amp; chọn đúng chương sắp thi
                  </h3>
                  <p className="text-[15px] text-muted-foreground leading-relaxed">
                    Tải giáo trình dài hàng trăm trang — AI tự nhận diện các
                    chương, mục con và chia nhỏ batch để sinh tới 100 câu sát
                    nội dung.
                  </p>
                </div>

                <div className="space-y-2 rounded-2xl border border-border bg-secondary/45 p-3.5 md:col-span-6">
                  <div className="flex items-center justify-between px-1 pb-1 text-xs font-semibold text-muted-foreground">
                    <span>Mục lục tự động</span>
                    <span className="font-mono text-primary">293 trang</span>
                  </div>
                  {MINI_TOC_DEMO.map((row) => (
                    <div
                      key={row.idx}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs",
                        row.active
                          ? "border-primary/40 bg-card font-semibold text-primary shadow-2xs"
                          : "border-border/70 bg-card/70 text-muted-foreground"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[11px]",
                            row.active
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-muted-foreground"
                          )}
                        >
                          {row.active ? (
                            <Check className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            row.idx
                          )}
                        </span>
                        <span className="truncate">{row.title}</span>
                      </span>
                      <span className="shrink-0 font-mono">{row.pages}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Large Bento Card 2 (5 cols): Source Citations */}
            <Card className="overflow-hidden lg:col-span-5">
              <span
                aria-hidden="true"
                className="block h-1 w-full bg-gradient-to-r from-info to-primary"
              />
              <CardContent className="flex h-full flex-col justify-between p-6 sm:p-7 space-y-5">
                <div className="space-y-3">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-info-surface text-info-surface-foreground">
                    <BookMarked className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-xl font-bold leading-snug">
                    Giải thích rõ ràng, trỏ đúng số trang tài liệu
                  </h3>
                  <p className="text-[15px] text-muted-foreground leading-relaxed">
                    Mỗi câu hỏi đều đi kèm giải thích súc tích và thẻ trích dẫn
                    vị trí trong tài liệu gốc để bạn mở lại đối chiếu ngay khi
                    làm sai.
                  </p>
                </div>

                <div className="rounded-xl border border-info/30 bg-info-surface p-3.5 text-sm text-info-surface-foreground space-y-2">
                  <div className="flex items-start gap-2">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="text-[13px] leading-relaxed">
                      Đối chiếu trực tiếp kiến thức chuẩn từ sách giáo khoa,
                      giảm học vẹt.
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-info/30 bg-card px-3 py-0.5 text-xs font-semibold text-foreground">
                    <BookMarked className="h-3.5 w-3.5 text-info" aria-hidden="true" />
                    <span>Giao_trinh_Kinh_te.pdf — Trang 64</span>
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Row 2: 3 equal Bento Cards (4 cols each) */}
            <Card className="overflow-hidden lg:col-span-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40">
              <span
                aria-hidden="true"
                className="block h-1 w-full bg-gradient-to-r from-success to-info"
              />
              <CardContent className="p-6 space-y-3">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-success-surface text-success-surface-foreground">
                  <FileCheck2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="text-lg font-bold">Tài liệu có sẵn đáp án</h3>
                <p className="text-[15px] text-muted-foreground leading-relaxed">
                  Biến đề thi cũ, đề cương PDF/DOCX có sẵn đáp án thành bộ Quiz
                  tương tác tới 100 câu mà không mất công copy-paste.
                </p>
              </CardContent>
            </Card>

            <Card className="overflow-hidden lg:col-span-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40">
              <span
                aria-hidden="true"
                className="block h-1 w-full bg-gradient-to-r from-ai to-primary"
              />
              <CardContent className="p-6 space-y-3">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-ai-surface text-ai-surface-foreground">
                  <Images className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="text-lg font-bold">Chụp tối đa 10 ảnh/lượt</h3>
                <p className="text-[15px] text-muted-foreground leading-relaxed">
                  Chụp slide giảng đường, trang sách in hoặc ghi chú — AI đọc
                  trực tiếp hình ảnh và tạo bộ câu hỏi đa ngôn ngữ.
                </p>
              </CardContent>
            </Card>

            <Card className="overflow-hidden lg:col-span-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40">
              <span
                aria-hidden="true"
                className="block h-1 w-full bg-gradient-to-r from-primary to-info"
              />
              <CardContent className="p-6 space-y-3">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/12 text-primary">
                  <PenSquare className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="text-lg font-bold">Soạn tay &amp; Chọn nhiều (A–J)</h3>
                <p className="text-[15px] text-muted-foreground leading-relaxed">
                  Tự soạn miễn phí hoàn toàn, hỗ trợ từ 2 đến 10 phương án và
                  câu hỏi có nhiều đáp án đúng chuẩn thi chứng chỉ.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* AUDIENCE BENEFITS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          {AUDIENCES.map((group) => {
            const Icon = group.icon;
            return (
              <Card key={group.title} className="overflow-hidden">
                <span
                  aria-hidden="true"
                  className={`block h-1 w-full bg-gradient-to-r ${group.topBar}`}
                />
                <CardContent className="p-7 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`flex h-12 w-12 items-center justify-center rounded-xl ${group.iconBox}`}
                    >
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <Badge variant="outline">{group.badge}</Badge>
                  </div>
                  <h3 className="text-xl font-bold leading-snug">{group.title}</h3>
                  <ul className="space-y-3 text-[15px] text-muted-foreground leading-relaxed">
                    {group.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <CheckCircle2
                          className="mt-0.5 h-5 w-5 shrink-0 text-success"
                          aria-hidden="true"
                        />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* FEATURED COMMUNITY DECKS */}
      {(loadingDecks || featuredDecks.length > 0) && (
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Bộ đề nổi bật từ cộng đồng
              </h2>
              <p className="text-[15px] sm:text-base text-muted-foreground">
                Vào làm Quiz hoặc lật Flashcard trực tiếp ngay lập tức.
              </p>
            </div>
            <Button variant="outline" asChild>
              <Link href="/explore">
                <span>Xem tất cả</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          {loadingDecks ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <Card key={n}>
                  <CardContent className="p-6 space-y-3">
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="h-6 w-4/5" />
                    <Skeleton className="h-4 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featuredDecks.map((deck) => (
                <DeckCard
                  key={deck.id}
                  deck={deck}
                  href={`/share/${deck.shareSlug}`}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* FINAL CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-primary/25 bg-gradient-to-br from-primary/12 via-card to-ai-surface/80 px-6 py-12 text-center sm:px-12 shadow-sm">
          <div
            aria-hidden="true"
            className="studio-dot-grid pointer-events-none absolute inset-0 opacity-50"
          />
          <div className="relative">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-balance">
              Sẵn sàng biến tài liệu thành điểm số cao hơn?
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-base sm:text-lg text-muted-foreground">
              Đăng ký miễn phí để nhận 5 lượt tạo Quiz AI mỗi ngày và lưu trữ
              toàn bộ bộ đề ôn thi của riêng bạn.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
              <Button variant="ai" size="lg" asChild>
                <Link href={isAuthenticated ? "/create" : "/register"}>
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                  <span>
                    {isAuthenticated
                      ? "Vào Studio tạo Quiz"
                      : "Tạo tài khoản miễn phí"}
                  </span>
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/credits">Xem các gói Credit</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
