"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Coins,
  Copy,
  FileCheck2,
  Globe,
  Images,
  ListTree,
  Lock,
  PenSquare,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { DeckCard } from "@/components/shared/deck-card";
import { Pagination } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import { deckService } from "@/services";
import type { DeckSourceType, DeckSummaryResponse } from "@/types/api";

const QUICK_CREATE_MODES = [
  {
    href: "/create?mode=raw-doc",
    icon: ListTree,
    badge: "Phổ biến nhất",
    title: "Từ giáo trình PDF / DOCX",
    description:
      "Quét mục lục tự động, chọn đúng chương cần ôn và tạo trắc nghiệm kèm số trang.",
    iconBox:
      "bg-primary/12 text-primary group-hover:bg-primary group-hover:text-primary-foreground",
    topBar: "from-primary to-ai",
  },
  {
    href: "/create?mode=doc-key",
    icon: FileCheck2,
    badge: "Nhanh & chuẩn",
    title: "Tài liệu có sẵn đáp án",
    description:
      "Chuyển đề cương, ngân hàng câu hỏi có sẵn thành bài Quiz để luyện ngay.",
    iconBox:
      "bg-success-surface text-success-surface-foreground group-hover:bg-success group-hover:text-success-foreground",
    topBar: "from-success to-info",
  },
  {
    href: "/create?mode=images",
    icon: Images,
    badge: "Tối đa 10 ảnh",
    title: "Chụp ảnh đề cương / sách",
    description:
      "Tải ảnh chụp trang sách, slide bài giảng — AI đọc và tạo bộ câu hỏi tự động.",
    iconBox:
      "bg-ai-surface text-ai-surface-foreground group-hover:bg-ai group-hover:text-ai-foreground",
    topBar: "from-ai to-primary",
  },
  {
    href: "/create?mode=manual",
    icon: PenSquare,
    badge: "Miễn phí",
    title: "Tự soạn thủ công",
    description:
      "Chủ động nhập câu hỏi, nhiều đáp án đúng (A–J) và giải thích không tốn lượt AI.",
    iconBox:
      "bg-info-surface text-info-surface-foreground group-hover:bg-info group-hover:text-info-foreground",
    topBar: "from-info to-primary",
  },
];

export default function DashboardPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();

  const [searchInput, setSearchInput] = React.useState("");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sourceType, setSourceType] = React.useState<DeckSourceType | "">("");
  const [visibility, setVisibility] = React.useState<"all" | "public" | "private">(
    "all"
  );
  const [page, setPage] = React.useState(1);

  const [decks, setDecks] = React.useState<DeckSummaryResponse[]>([]);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalCount, setTotalCount] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authLoading, isAuthenticated, router]);

  const loadDecks = React.useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await deckService.getMyDecks({
        search: searchQuery || undefined,
        sourceType: sourceType || undefined,
        isPublic: visibility === "all" ? undefined : visibility === "public",
        page,
        pageSize: 12,
      });
      setDecks(res.data.items);
      setTotalPages(res.data.totalPages);
      setTotalCount(res.data.totalCount);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Không thể tải danh sách bộ đề của bạn."
      );
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, page, searchQuery, sourceType, visibility]);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    deckService
      .getMyDecks({
        search: searchQuery || undefined,
        sourceType: sourceType || undefined,
        isPublic: visibility === "all" ? undefined : visibility === "public",
        page,
        pageSize: 12,
      })
      .then((res) => {
        if (!active) return;
        setDecks(res.data.items);
        setTotalPages(res.data.totalPages);
        setTotalCount(res.data.totalCount);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Không thể tải danh sách bộ đề của bạn."
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, page, searchQuery, sourceType, visibility]);

  const handleToggleVisibility = async (deck: DeckSummaryResponse) => {
    setBusyId(deck.id);
    try {
      const res = await deckService.updateVisibility(deck.id, !deck.isPublic);
      toast.success(res.message);
      await loadDecks();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Không thể cập nhật quyền chia sẻ."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (deck: DeckSummaryResponse) => {
    if (
      !window.confirm(
        `Xóa bộ đề "${deck.title}"? Hành động này không thể hoàn tác.`
      )
    ) {
      return;
    }
    setBusyId(deck.id);
    try {
      const res = await deckService.deleteDeck(deck.id);
      toast.success(res.message);
      await loadDecks();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể xóa bộ đề."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyShare = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/share/${slug}`
      );
      toast.success("Đã sao chép liên kết chia sẻ.");
    } catch {
      toast.error("Không thể sao chép liên kết.");
    }
  };

  if (authLoading || !isAuthenticated || !user) {
    return (
      <PageShell variant="workspace">
        <div className="space-y-6">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <div className="grid gap-5 md:grid-cols-3">
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-36 rounded-2xl" />
          </div>
        </div>
      </PageShell>
    );
  }

  const freePercent = Math.round(
    (user.quota.dailyFreeRemaining / Math.max(user.quota.dailyFreeLimit, 1)) *
      100
  );
  const hasFilters = Boolean(searchQuery || sourceType || visibility !== "all");

  return (
    <PageShell variant="workspace">
      <div className="space-y-7">
        {/* Modern Welcome Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/12 via-card to-ai-surface/75 p-6 sm:p-8 shadow-sm">
          <div
            aria-hidden="true"
            className="studio-dot-grid pointer-events-none absolute inset-0 opacity-55"
          />
          <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="space-y-2 max-w-2xl">
              <Badge variant="ai">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Không gian học tập cá nhân</span>
              </Badge>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-foreground text-balance">
                Chào mừng trở lại, {user.displayName}
              </h1>
              <p className="text-[15px] sm:text-base text-muted-foreground leading-relaxed">
                Biến tài liệu học tập thành bộ Quiz trắc nghiệm có giải thích
                chi tiết và Flashcard ôn thi chỉ trong vài giây.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Button variant="ai" size="lg" asChild>
                <Link href="/create">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                  <span>Tạo bộ đề mới</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Bento KPI Row */}
        <section className="grid gap-5 md:grid-cols-3">
          <Card>
            <CardContent className="p-6 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">
                    Lượt AI miễn phí hôm nay
                  </p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-foreground">
                    {user.quota.dailyFreeRemaining}
                    <span className="text-xl font-medium text-muted-foreground">
                      {" "}
                      / {user.quota.dailyFreeLimit}
                    </span>
                  </p>
                </div>
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/12 text-primary">
                  <Zap className="h-6 w-6" aria-hidden="true" />
                </span>
              </div>
              <Progress value={freePercent} className="h-2" />
              <p className="text-sm text-muted-foreground">
                Làm mới vào {formatDateTime(user.quota.nextFreeResetUtc)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex h-full flex-col justify-between p-6 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">
                    Credit vĩnh viễn
                  </p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-foreground">
                    {user.quota.paidCredits}
                    <span className="ml-1.5 text-base font-medium text-muted-foreground font-sans">
                      lượt
                    </span>
                  </p>
                </div>
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-warning-surface text-warning-surface-foreground">
                  <Coins className="h-6 w-6" aria-hidden="true" />
                </span>
              </div>
              <Link
                href="/credits"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                <span>Mua thêm gói Credit</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex h-full flex-col justify-between p-6 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">
                    Tổng bộ đề của bạn
                  </p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-foreground">
                    {totalCount}
                  </p>
                </div>
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                  <BookOpen className="h-6 w-6" aria-hidden="true" />
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                Tổng lượt AI sẵn sàng:{" "}
                <span className="font-mono font-bold text-foreground">
                  {user.quota.totalAvailable} lượt
                </span>
              </p>
            </CardContent>
          </Card>
        </section>

        {/* Search & Filter Toolbar */}
        <Card>
          <CardContent className="p-4 sm:p-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                setSearchQuery(searchInput.trim());
              }}
              className="grid gap-3 md:grid-cols-12"
            >
              <div className="relative md:col-span-5">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tìm kiếm theo tên bộ đề, môn học hoặc tài liệu..."
                  className="pl-11"
                  aria-label="Tìm kiếm bộ đề của tôi"
                />
              </div>

              <div className="md:col-span-3">
                <Select
                  aria-label="Lọc theo nguồn"
                  value={sourceType}
                  onChange={(e) => {
                    setSourceType(e.target.value as DeckSourceType | "");
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả nguồn tạo</option>
                  <option value="RawDoc">Giáo trình AI</option>
                  <option value="DocWithKey">Tài liệu có đáp án</option>
                  <option value="Images">Ảnh chụp AI</option>
                  <option value="Manual">Nhập tay</option>
                </Select>
              </div>

              <div className="md:col-span-2">
                <Select
                  aria-label="Lọc theo chế độ chia sẻ"
                  value={visibility}
                  onChange={(e) => {
                    setVisibility(
                      e.target.value as "all" | "public" | "private"
                    );
                    setPage(1);
                  }}
                >
                  <option value="all">Tất cả chế độ</option>
                  <option value="public">Công khai</option>
                  <option value="private">Riêng tư</option>
                </Select>
              </div>

              <div className="md:col-span-2">
                <Button type="submit" className="w-full">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>Lọc bộ đề</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Deck List or Actionable Quick-Start Bento */}
        {isLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Card key={n}>
                <CardContent className="p-6 space-y-3">
                  <Skeleton className="h-6 w-28" />
                  <Skeleton className="h-7 w-4/5" />
                  <Skeleton className="h-5 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : error ? (
          <Card>
            <CardContent className="py-14 text-center space-y-4">
              <p className="text-base text-destructive">{error}</p>
              <Button variant="outline" onClick={loadDecks}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Thử lại</span>
              </Button>
            </CardContent>
          </Card>
        ) : decks.length === 0 ? (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold tracking-tight">
                  {hasFilters
                    ? "Không tìm thấy bộ đề khớp bộ lọc"
                    : "Bắt đầu tạo bộ đề đầu tiên của bạn"}
                </h2>
                <p className="mt-1 text-[15px] text-muted-foreground">
                  {hasFilters
                    ? "Thử xóa bộ lọc hiện tại hoặc chọn một trong 4 cách tạo bộ đề mới bên dưới."
                    : "Chọn ngay cách nhập tài liệu phù hợp nhất với môn học của bạn:"}
                </p>
              </div>
              {hasFilters && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSearchInput("");
                    setSearchQuery("");
                    setSourceType("");
                    setVisibility("all");
                    setPage(1);
                  }}
                >
                  Xóa bộ lọc
                </Button>
              )}
            </div>

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {QUICK_CREATE_MODES.map((mode) => {
                const Icon = mode.icon;
                return (
                  <Link
                    key={mode.href}
                    href={mode.href}
                    className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Card className="relative h-full overflow-hidden transition-all duration-200 group-hover:-translate-y-1 group-hover:border-primary/50 group-hover:shadow-lg">
                      <span
                        aria-hidden="true"
                        className={`block h-1 w-full bg-gradient-to-r ${mode.topBar} opacity-75 transition-opacity group-hover:opacity-100`}
                      />
                      <CardContent className="flex h-full flex-col p-6 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors ${mode.iconBox}`}
                          >
                            <Icon className="h-6 w-6" aria-hidden="true" />
                          </span>
                          <Badge variant="outline">{mode.badge}</Badge>
                        </div>

                        <div className="space-y-1.5 flex-1">
                          <h3 className="text-lg font-semibold leading-snug text-foreground group-hover:text-primary transition-colors">
                            {mode.title}
                          </h3>
                          <p className="text-[15px] text-muted-foreground leading-relaxed">
                            {mode.description}
                          </p>
                        </div>

                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                          <span>Bắt đầu ngay</span>
                          <ArrowRight
                            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </span>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {decks.map((deck) => (
                <DeckCard
                  key={deck.id}
                  deck={deck}
                  href={`/decks/${deck.id}`}
                  showVisibility
                  actions={
                    <>
                      <Button size="sm" className="flex-1" asChild>
                        <Link href={`/decks/${deck.id}`}>Mở &amp; Học</Link>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-9.5 w-9.5"
                        onClick={() => handleCopyShare(deck.shareSlug)}
                        aria-label="Sao chép liên kết chia sẻ"
                        title="Sao chép link chia sẻ"
                      >
                        <Copy className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-9.5 w-9.5"
                        disabled={busyId === deck.id}
                        onClick={() => handleToggleVisibility(deck)}
                        aria-label={
                          deck.isPublic
                            ? "Chuyển sang riêng tư"
                            : "Công khai bộ đề"
                        }
                        title={deck.isPublic ? "Đặt riêng tư" : "Công khai"}
                      >
                        {deck.isPublic ? (
                          <Lock className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Globe className="h-4 w-4" aria-hidden="true" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-9.5 w-9.5 text-destructive hover:bg-destructive-surface hover:text-destructive"
                        disabled={busyId === deck.id}
                        onClick={() => handleDelete(deck)}
                        aria-label="Xóa bộ đề"
                        title="Xóa bộ đề"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </>
                  }
                />
              ))}
            </div>

            <Pagination
              page={page}
              totalPages={totalPages}
              totalCount={totalCount}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </PageShell>
  );
}
