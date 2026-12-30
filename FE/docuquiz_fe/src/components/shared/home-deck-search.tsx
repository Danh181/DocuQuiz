"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  FileText,
  ListChecks,
  Loader2,
  Search,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, getSourceTypeLabel } from "@/lib/utils";
import { exploreService } from "@/services";
import type { DeckSummaryResponse } from "@/types/api";

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const trimmed = query.trim();
  if (!trimmed) return <>{text}</>;
  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, "gi");
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === trimmed.toLowerCase() ? (
          <mark
            key={i}
            className="rounded-xs bg-primary/15 px-0.5 font-semibold text-primary"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

export function HomeDeckSearch() {
  const router = useRouter();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const requestSeqRef = React.useRef(0);

  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [results, setResults] = React.useState<DeckSummaryResponse[]>([]);
  const [totalCount, setTotalCount] = React.useState(0);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const [hasSearched, setHasSearched] = React.useState(false);

  const trimmedQuery = query.trim();

  // Live debounced search as user types each character/word
  React.useEffect(() => {
    if (!trimmedQuery) {
      return;
    }

    const reqId = ++requestSeqRef.current;
    const timer = window.setTimeout(() => {
      setLoading(true);
      exploreService
        .getPublicDecks({
          search: trimmedQuery,
          sortBy: "topRated",
          page: 1,
          pageSize: 6,
        })
        .then((res) => {
          if (requestSeqRef.current !== reqId) return;
          setResults(res.data.items);
          setTotalCount(res.data.totalCount);
          setHasSearched(true);
          setActiveIndex(-1);
        })
        .catch(() => {
          if (requestSeqRef.current !== reqId) return;
          setResults([]);
          setTotalCount(0);
          setHasSearched(true);
        })
        .finally(() => {
          if (requestSeqRef.current === reqId) {
            setLoading(false);
          }
        });
    }, 200);

    return () => {
      window.clearTimeout(timer);
    };
  }, [trimmedQuery]);

  // Close dropdown on outside click
  React.useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [open]);

  const handleInputChange = (value: string) => {
    setQuery(value);
    if (!value.trim()) {
      requestSeqRef.current += 1;
      setResults([]);
      setTotalCount(0);
      setLoading(false);
      setHasSearched(false);
      setActiveIndex(-1);
      setOpen(false);
    } else {
      setOpen(true);
    }
  };

  const handleClear = () => {
    handleInputChange("");
    inputRef.current?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedQuery) {
      router.push("/explore");
      return;
    }
    if (activeIndex >= 0 && results[activeIndex]) {
      setOpen(false);
      router.push(`/share/${results[activeIndex].shareSlug}`);
      return;
    }
    setOpen(false);
    router.push(`/explore?search=${encodeURIComponent(trimmedQuery)}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!open || results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    }
  };

  const showDropdown = open && Boolean(trimmedQuery);

  return (
    <div
      ref={containerRef}
      className="relative mt-7 w-full max-w-2xl text-left"
    >
      <form onSubmit={handleSubmit} role="search" aria-label="Tìm kiếm bộ đề">
        <div
          className={cn(
            "flex h-14 items-center gap-2 rounded-2xl border bg-card/95 pl-4 pr-2 shadow-sm backdrop-blur-md transition-all",
            showDropdown
              ? "border-primary ring-2 ring-primary/20"
              : "border-border/90 hover:border-primary/45 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
          )}
        >
          {loading ? (
            <Loader2
              className="h-5 w-5 shrink-0 animate-spin text-primary"
              aria-hidden="true"
            />
          ) : (
            <Search
              className="h-5 w-5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          )}

          <input
            ref={inputRef}
            type="text"
            role="combobox"
            value={query}
            onChange={(e) => handleInputChange(e.target.value)}
            onFocus={() => {
              if (trimmedQuery) setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Tìm nhanh bộ đề theo môn học, giáo trình hoặc chủ đề..."
            aria-label="Tìm nhanh bộ đề công khai"
            aria-expanded={showDropdown}
            aria-controls="home-deck-search-listbox"
            aria-autocomplete="list"
            autoComplete="off"
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground/80 focus:outline-none"
          />

          {query && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Xóa từ khóa tìm kiếm"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          <Button
            type="submit"
            size="sm"
            className="h-10 shrink-0 rounded-xl px-4 font-semibold"
          >
            Tìm kiếm
          </Button>
        </div>
      </form>

      {/* Live Autocomplete Results Dropdown */}
      {showDropdown && (
        <div
          id="home-deck-search-listbox"
          role="listbox"
          aria-label="Kết quả tìm kiếm bộ đề"
          className="absolute inset-x-0 top-[calc(100%+8px)] z-40 overflow-hidden rounded-2xl border border-border bg-card shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-border/70 bg-secondary/40 px-4 py-2 text-xs text-muted-foreground">
            <span>
              {loading
                ? `Đang tìm "${trimmedQuery}"...`
                : `Tìm thấy ${totalCount} bộ đề khớp với "${trimmedQuery}"`}
            </span>
            <span className="hidden sm:inline font-mono text-[11px]">
              ↑↓ chọn · Enter mở
            </span>
          </div>

          {loading && !hasSearched ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>Đang tra cứu bộ đề cộng đồng...</span>
            </div>
          ) : results.length === 0 && hasSearched ? (
            <div className="flex flex-col items-center justify-center gap-2.5 px-5 py-8 text-center">
              <p className="text-sm font-semibold text-foreground">
                Không tìm thấy bộ đề nào khớp với &ldquo;{trimmedQuery}&rdquo;
              </p>
              <p className="text-xs text-muted-foreground">
                Bạn có thể thử từ khóa ngắn hơn hoặc tự tạo bộ đề từ tài liệu
                của mình.
              </p>
              <Button size="sm" variant="outline" asChild className="mt-1">
                <Link href="/create" onClick={() => setOpen(false)}>
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tạo bộ đề mới bằng AI</span>
                </Link>
              </Button>
            </div>
          ) : (
            <div className="studio-scroll max-h-[360px] divide-y divide-border/60 overflow-y-auto">
              {results.map((deck, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <Link
                    key={deck.id}
                    href={`/share/${deck.shareSlug}`}
                    role="option"
                    aria-selected={isActive}
                    onClick={() => setOpen(false)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={cn(
                      "flex items-start justify-between gap-3 px-4 py-3 transition-colors",
                      isActive
                        ? "bg-primary/8"
                        : "hover:bg-secondary/55"
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        <HighlightMatch
                          text={deck.title}
                          query={trimmedQuery}
                        />
                      </p>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                        <Badge
                          variant={
                            deck.sourceType === "Manual" ? "secondary" : "ai"
                          }
                          className="h-5 px-2 text-[11px]"
                        >
                          {getSourceTypeLabel(deck.sourceType)}
                        </Badge>

                        <span className="inline-flex items-center gap-1 font-mono tabular-nums text-foreground">
                          <ListChecks
                            className="h-3.5 w-3.5 text-primary"
                            aria-hidden="true"
                          />
                          {deck.questionCount} câu
                        </span>

                        {deck.ratingCount > 0 && (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Star
                              className="h-3 w-3 fill-warning text-warning"
                              aria-hidden="true"
                            />
                            {deck.averageRating.toFixed(1)}
                          </span>
                        )}

                        {deck.sourceDocumentName && (
                          <span className="inline-flex max-w-[200px] items-center gap-1 truncate">
                            <FileText
                              className="h-3 w-3 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              <HighlightMatch
                                text={deck.sourceDocumentName}
                                query={trimmedQuery}
                              />
                            </span>
                          </span>
                        )}
                      </div>
                    </div>

                    <ArrowRight
                      className={cn(
                        "mt-1 h-4 w-4 shrink-0 transition-transform",
                        isActive
                          ? "translate-x-0.5 text-primary"
                          : "text-muted-foreground"
                      )}
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </div>
          )}

          {totalCount > 0 && (
            <div className="border-t border-border/80 bg-secondary/25 p-2">
              <Link
                href={`/explore?search=${encodeURIComponent(trimmedQuery)}`}
                onClick={() => setOpen(false)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
              >
                <span>
                  Xem tất cả {totalCount} kết quả cho &ldquo;{trimmedQuery}
                  &rdquo;
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
