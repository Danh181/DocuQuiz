"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookMarked,
  CheckCircle2,
  Compass,
  FileCheck2,
  GraduationCap,
  Images,
  Layers,
  Lightbulb,
  ListTree,
  PenSquare,
  Share2,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { DeckCard } from "@/components/shared/deck-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { exploreService } from "@/services";
import type { DeckSummaryResponse } from "@/types/api";

const CREATION_MODES = [
  {
    icon: ListTree,
    badge: "Quét mục lục tự động",
    title: "Giáo trình thô theo chương",
    description:
      "Tải lên PDF hoặc DOCX dài hàng trăm trang, quét mục lục và chọn đúng chương cần ôn để AI tạo câu hỏi trọng tâm.",
  },
  {
    icon: FileCheck2,
    badge: "Trích xuất chuẩn xác",
    title: "Tài liệu có sẵn đáp án",
    description:
      "Chuyển ngân hàng câu hỏi, đề cương ôn tập dạng PDF/DOCX thành bộ Quiz tương tác trong vài giây mà không cần gõ lại.",
  },
  {
    icon: Images,
    badge: "Tối đa 10 ảnh/lượt",
    title: "Chụp trang sách & slide",
    description:
      "Chụp ảnh bài giảng trên lớp, đề cương in giấy hoặc slide bài học — AI đọc nội dung ảnh và sinh trắc nghiệm ngay.",
  },
  {
    icon: PenSquare,
    badge: "Chủ động 100%",
    title: "Soạn thủ công & chỉnh sửa",
    description:
      "Giáo viên và sinh viên tự soạn câu hỏi, thêm hàng loạt, sắp xếp thứ tự và cập nhật ghi chú giải thích bất cứ lúc nào.",
  },
];

const AUDIENCES = [
  {
    icon: GraduationCap,
    title: "Dành cho Học sinh & Sinh viên",
    points: [
      "Tặng 5 lượt tạo Quiz bằng AI miễn phí mỗi ngày, không cần thẻ ngân hàng.",
      "Học bằng cả 2 chế độ: Luyện tập (xem đáp án + số trang ngay) và Thi thử.",
      "Lật Flashcard mượt mà, đánh dấu thẻ đã thuộc và ôn riêng những câu làm sai.",
    ],
  },
  {
    icon: Users,
    title: "Dành cho Giáo viên & Giảng viên",
    points: [
      "Biến giáo án PDF/DOCX thành đề luyện tập cho lớp chỉ trong 1 phút.",
      "Chia sẻ bộ đề nhanh cho học sinh qua 1 đường link, vào học ngay không rườm rà.",
      "Chủ động chỉnh sửa câu hỏi, trích dẫn số trang và bật/tắt chế độ Công khai.",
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
        // Silently ignore if backend is not running yet.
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
      {/* Hero Section */}
      <section className="border-b border-border bg-gradient-to-b from-primary/6 via-card/60 to-background">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24 lg:px-8">
          <div className="space-y-6 lg:col-span-6">
            <Badge variant="ai" className="px-3.5 py-1.5 text-sm">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Trợ lý AI tạo Quiz &amp; Flashcard từ tài liệu</span>
            </Badge>

            <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-[54px] text-balance leading-[1.12]">
              Biến giáo trình &amp; đề cương thành{" "}
              <span className="text-primary">Quiz ôn thi</span> chỉ trong vài giây
            </h1>

            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-xl">
              Tải lên file PDF, DOCX hoặc ảnh chụp bài giảng. DocuQuiz tự động
              sinh câu hỏi trắc nghiệm có giải thích rõ ràng, trỏ đúng vị trí
              trang tài liệu và tạo sẵn Flashcard để bạn học thuộc nhanh hơn.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Button variant="ai" size="lg" asChild>
                <Link href={isAuthenticated ? "/create" : "/register"}>
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                  <span>
                    {isAuthenticated ? "Tạo bộ đề ngay" : "Bắt đầu miễn phí"}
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

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-primary" aria-hidden="true" />
                5 lượt AI miễn phí mỗi ngày
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
                Quiz &amp; Flashcard đồng bộ
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Share2 className="h-4 w-4 text-primary" aria-hidden="true" />
                Chia sẻ 1 chạm cho lớp học
              </span>
            </div>
          </div>

          {/* Interactive-style Static Preview Card */}
          <div className="lg:col-span-6">
            <Card className="border-primary/25 shadow-sm">
              <CardContent className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="secondary" className="font-mono">
                    Câu 04 / 20 · Luyện tập
                  </Badge>
                  <Badge variant="ai">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    <span>Sinh từ Chương 2.pdf</span>
                  </Badge>
                </div>

                <p className="text-base sm:text-lg font-semibold leading-relaxed text-foreground">
                  Trong quá trình quang hợp ở thực vật, pha sáng diễn ra tại vị
                  trí nào của lục lạp?
                </p>

                <div className="space-y-2">
                  <div className="flex items-center gap-2.5 rounded-lg border border-border bg-background/70 px-3.5 py-2.5 text-sm text-muted-foreground">
                    <span className="font-mono text-xs font-semibold">A.</span>
                    <span>Chất nền (Stroma)</span>
                  </div>
                  <div className="flex items-center justify-between gap-2.5 rounded-lg border border-success bg-success-surface px-3.5 py-2.5 text-sm font-medium text-success-surface-foreground">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-semibold">B.</span>
                      <span>Màng Tilacoit (Thylakoid)</span>
                    </div>
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </div>
                  <div className="flex items-center gap-2.5 rounded-lg border border-border bg-background/70 px-3.5 py-2.5 text-sm text-muted-foreground">
                    <span className="font-mono text-xs font-semibold">C.</span>
                    <span>Màng ngoài của lục lạp</span>
                  </div>
                </div>

                <div className="rounded-lg border border-info/30 bg-info-surface p-3.5 text-xs sm:text-sm text-info-surface-foreground space-y-2">
                  <div className="flex items-start gap-2 leading-relaxed">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Pha sáng sử dụng hệ sắc tố quang hợp nằm trên màng tilacoit
                      để hấp thụ ánh sáng và tổng hợp ATP, NADPH.
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-info/30 bg-card/85 px-2.5 py-0.5 text-xs font-medium text-foreground">
                    <BookMarked className="h-3.5 w-3.5 text-info" aria-hidden="true" />
                    <span>Nguồn: Sinh_hoc_11.pdf — Trang 38</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* 4 Creation Modes */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-22">
        <div className="mx-auto max-w-2xl text-center space-y-3 mb-12">
          <Badge variant="default">4 chế độ linh hoạt</Badge>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-balance">
            Tạo bộ đề từ mọi loại tài liệu bạn đang có
          </h2>
          <p className="text-base text-muted-foreground leading-relaxed">
            Dù là giáo trình PDF dài, file Word đề cương hay ảnh chụp bảng viết,
            DocuQuiz đều xử lý gọn nhẹ mà không lưu trữ file gốc của bạn.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {CREATION_MODES.map((item) => {
            const Icon = item.icon;
            return (
              <Card
                key={item.title}
                className="flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-md"
              >
                <CardContent className="flex flex-1 flex-col p-6 space-y-3.5">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/12 text-primary">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <Badge variant="outline" className="w-fit">
                    {item.badge}
                  </Badge>
                  <h3 className="text-lg font-semibold leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-[15px] text-muted-foreground leading-relaxed">
                    {item.description}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Audience Benefits */}
      <section className="border-y border-border bg-card/60">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2">
            {AUDIENCES.map((group) => {
              const Icon = group.icon;
              return (
                <Card key={group.title}>
                  <CardContent className="p-7 space-y-4">
                    <div className="flex items-center gap-3.5">
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/12 text-primary">
                        <Icon className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <h3 className="text-xl font-bold">{group.title}</h3>
                    </div>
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
        </div>
      </section>

      {/* Featured Community Decks */}
      {(loadingDecks || featuredDecks.length > 0) && (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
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
                  <CardContent className="p-5 space-y-3">
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="h-6 w-4/5" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-2/3" />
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

      {/* Final CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-ai-surface/70 px-6 py-12 text-center sm:px-12 shadow-xs">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-balance">
            Sẵn sàng biến tài liệu thành điểm số cao hơn?
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-base sm:text-lg text-muted-foreground">
            Đăng ký tài khoản miễn phí để nhận ngay 5 lượt tạo Quiz bằng AI mỗi
            ngày và quản lý toàn bộ bộ đề học tập của riêng bạn.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
            <Button variant="ai" size="lg" asChild>
              <Link href={isAuthenticated ? "/create" : "/register"}>
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                <span>
                  {isAuthenticated ? "Vào Studio tạo Quiz" : "Tạo tài khoản miễn phí"}
                </span>
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/credits">Xem các gói Credit</Link>
            </Button>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
