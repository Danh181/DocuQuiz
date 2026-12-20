"use client";

import * as React from "react";
import Link from "next/link";
import { Compass, RefreshCw, Search, Sparkles } from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { DeckCard } from "@/components/shared/deck-card";
import { EmptyState, Pagination } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { exploreService } from "@/services";
import type {
  DeckSourceType,
  DeckSummaryResponse,
  ExploreSortBy,
} from "@/types/api";

export default function ExplorePage() {
  const [searchInput, setSearchInput] = React.useState("");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sourceType, setSourceType] = React.useState<DeckSourceType | "">("");
  const [sortBy, setSortBy] = React.useState<ExploreSortBy>("newest");
  const [page, setPage] = React.useState(1);

  const [decks, setDecks] = React.useState<DeckSummaryResponse[]>([]);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalCount, setTotalCount] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadDecks = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await exploreService.getPublicDecks({
        search: searchQuery || undefined,
        sourceType: sourceType || undefined,
        sortBy,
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
          : "Không thể tải danh sách bộ đề công khai."
      );
    } finally {
      setIsLoading(false);
    }
  }, [page, searchQuery, sortBy, sourceType]);

  React.useEffect(() => {
    let active = true;
    exploreService
      .getPublicDecks({
        search: searchQuery || undefined,
        sourceType: sourceType || undefined,
        sortBy,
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
            : "Không thể tải danh sách bộ đề công khai."
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, searchQuery, sortBy, sourceType]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  };

  return (
    <PageShell variant="workspace">
      <div className="space-y-7">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Khám phá bộ đề cộng đồng
            </h1>
            <p className="text-[15px] sm:text-base text-muted-foreground">
              Tìm kiếm bộ đề công khai từ học sinh, sinh viên và giáo viên — vào
              làm Quiz hoặc lật Flashcard ngay không cần chờ.
            </p>
          </div>
          <Button variant="ai" size="lg" asChild>
            <Link href="/create">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              <span>Tạo bộ đề mới</span>
            </Link>
          </Button>
        </div>

        {/* Filter Bar */}
        <Card>
          <CardContent className="p-4 sm:p-5">
            <form
              onSubmit={handleSearchSubmit}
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
                  placeholder="Tìm theo môn học, tiêu đề hoặc tên tài liệu..."
                  className="pl-11"
                  aria-label="Tìm kiếm bộ đề"
                />
              </div>

              <div className="md:col-span-3">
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
                <Select
                  aria-label="Sắp xếp"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as ExploreSortBy);
                    setPage(1);
                  }}
                >
                  <option value="newest">Mới nhất</option>
                  <option value="topRated">Đánh giá cao</option>
                  <option value="mostQuestions">Nhiều câu nhất</option>
                  <option value="oldest">Cũ nhất</option>
                </Select>
              </div>

              <div className="md:col-span-2">
                <Button type="submit" className="w-full">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>Tìm kiếm</span>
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
              <Button variant="outline" onClick={loadDecks}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Thử lại</span>
              </Button>
            </CardContent>
          </Card>
        ) : decks.length === 0 ? (
          <EmptyState
            icon={Compass}
            title="Chưa tìm thấy bộ đề phù hợp"
            description="Hãy thử đổi từ khóa tìm kiếm, bỏ bộ lọc nguồn hoặc tự tạo bộ đề đầu tiên để chia sẻ cùng mọi người."
            action={
              <Button variant="ai" asChild>
                <Link href="/create">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Tạo bộ đề mới</span>
                </Link>
              </Button>
            }
          />
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {decks.map((deck) => (
                <DeckCard
                  key={deck.id}
                  deck={deck}
                  href={`/share/${deck.shareSlug}`}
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
