"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertCircle, RefreshCw } from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { DeckWorkspace } from "@/components/study/deck-workspace";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { deckService } from "@/services";
import type { DeckDetailResponse } from "@/types/api";

export default function ShareDeckPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;

  const [deck, setDeck] = React.useState<DeckDetailResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadDeck = React.useCallback(async () => {
    if (!slug) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await deckService.getByShareSlug(slug);
      setDeck(res.data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Không thể tải bộ đề này hoặc bộ đề đang ở chế độ riêng tư."
      );
    } finally {
      setIsLoading(false);
    }
  }, [slug]);

  React.useEffect(() => {
    if (!slug) return;
    let active = true;
    deckService
      .getByShareSlug(slug)
      .then((res) => {
        if (!active) return;
        setDeck(res.data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Không thể tải bộ đề này hoặc bộ đề đang ở chế độ riêng tư."
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <PageShell>
      {isLoading ? (
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-5">
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      ) : error || !deck ? (
        <div className="mx-auto max-w-lg px-4 py-16">
          <Card>
            <CardContent className="p-8 text-center space-y-4">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive-surface text-destructive-surface-foreground">
                <AlertCircle className="h-6 w-6" aria-hidden="true" />
              </span>
              <h1 className="text-lg font-semibold">Không tìm thấy bộ đề</h1>
              <p className="text-sm text-muted-foreground">
                {error ?? "Liên kết chia sẻ không hợp lệ hoặc đã bị ẩn."}
              </p>
              <div className="flex justify-center gap-2 pt-2">
                <Button variant="outline" onClick={loadDeck}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Thử lại</span>
                </Button>
                <Button asChild>
                  <Link href="/explore">Về trang Khám phá</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <DeckWorkspace initialDeck={deck} onDeckReload={loadDeck} />
      )}
    </PageShell>
  );
}
