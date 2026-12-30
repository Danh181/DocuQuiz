"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  Compass,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { DeckCard } from "@/components/shared/deck-card";
import { EmptyState, Pagination } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { bookmarkService } from "@/services";
import type { BookmarkedDeckResponse, DeckSourceType } from "@/types/api";

export default function BookmarksPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [searchInput, setSearchInput] = React.useState("");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sourceType, setSourceType] = React.useState<DeckSourceType | "">("");
  const [page, setPage] = React.useState(1);

  const [items, setItems] = React.useState<BookmarkedDeckResponse[]>([]);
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

  const loadBookmarks = React.useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await bookmarkService.getMyBookmarks({
        search: searchQuery || undefined,
        sourceType: sourceType || undefined,
        page,
        pageSize: 12,
      });
      setItems(res.data.items);
      setTotalPages(res.data.totalPages);
      setTotalCount(res.data.totalCount);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Không thể tải danh sách bộ đề đã lưu."
      );
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, page, searchQuery, sourceType]);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    bookmarkService
      .getMyBookmarks({
        search: searchQuery || undefined,
        sourceType: sourceType || undefined,
        page,
        pageSize: 12,
      })
      .then((res) => {
        if (!active) return;
        setItems(res.data.items);
        setTotalPages(res.data.totalPages);
        setTotalCount(res.data.totalCount);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Không thể tải danh sách bộ đề đã lưu."
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, page, searchQuery, sourceType]);

  const handleRemoveBookmark = async (deckId: string) => {
    setBusyId(deckId);
    try {
      const res = await bookmarkService.removeBookmark(deckId);
      toast.success(res.message);
      await loadBookmarks();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể bỏ lưu bộ đề."
      );
    } finally {
      setBusyId(null);
    }
  };

  if (authLoading || !isAuthenticated) {
    return (
      <PageShell variant="workspace">
        <div className="space-y-5">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-56 rounded-2xl" />
            ))}
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell variant="workspace">
      <div className="space-y-7">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Bộ đề đã lưu
              </h1>
              <Badge variant="secondary" className="font-mono tabular-nums">
                {totalCount} bộ đề
              </Badge>
            </div>
            <p className="text-[15px] sm:text-base text-muted-foreground">
              Tập hợp các bộ đề yêu thích bạn đã đánh dấu để mở ôn luyện nhanh
              bất cứ lúc nào.
            </p>
          </div>
          <Button variant="outline" size="lg" asChild>
            <Link href="/explore">
              <Compass className="h-5 w-5" aria-hidden="true" />
              <span>Khám phá thêm bộ đề</span>
            </Link>
          </Button>
        </div>

        {/* Filter Toolbar */}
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
              <div className="relative md:col-span-6">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tìm bộ đề đã lưu theo tiêu đề hoặc tài liệu..."
                  className="pl-11"
                  aria-label="Tìm kiếm bộ đề đã lưu"
                />
              </div>

              <div className="md:col-span-4">
                <Select
                  aria-label="Lọc theo nguồn tạo"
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
                <Button type="submit" className="w-full">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>Lọc</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Results */}
        {isLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Card key={n}>
                <CardContent className="p-6 space-y-3">
                  <Skeleton className="h-6 w-28" />
                  <Skeleton className="h-7 w-4/5" />
                  <Skeleton className="h-5 w-full" />
                  <Skeleton className="h-5 w-2/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : error ? (
          <Card>
            <CardContent className="py-14 text-center space-y-4">
              <p className="text-base text-destructive">{error}</p>
              <Button variant="outline" onClick={loadBookmarks}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Thử lại</span>
              </Button>
            </CardContent>
          </Card>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title={
              searchQuery || sourceType
                ? "Không tìm thấy bộ đề đã lưu phù hợp"
                : "Bạn chưa lưu bộ đề nào"
            }
            description={
              searchQuery || sourceType
                ? "Thử xóa bộ lọc tìm kiếm để xem toàn bộ danh sách yêu thích."
                : "Bấm biểu tượng lưu trên các bộ đề cộng đồng ở trang Khám phá để gom về đây ôn thi dễ hơn."
            }
            action={
              <Button variant="ai" asChild>
                <Link href="/explore">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>Khám phá bộ đề cộng đồng</span>
                </Link>
              </Button>
            }
          />
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((deck) => (
                <DeckCard
                  key={deck.id}
                  deck={deck}
                  href={`/share/${deck.shareSlug}`}
                  onToggleBookmark={() => handleRemoveBookmark(deck.id)}
                  bookmarkBusy={busyId === deck.id}
                  actions={
                    <div className="flex w-full items-center justify-between gap-2">
                      <Button size="sm" className="flex-1" asChild>
                        <Link href={`/share/${deck.shareSlug}`}>
                          Mở &amp; Ôn tập
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-muted-foreground hover:bg-destructive-surface hover:text-destructive"
                        disabled={busyId === deck.id}
                        onClick={() => handleRemoveBookmark(deck.id)}
                        aria-label={`Bỏ lưu ${deck.title}`}
                        title={`Đã lưu ${formatDate(deck.bookmarkedAt)} — Bấm để bỏ lưu`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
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
