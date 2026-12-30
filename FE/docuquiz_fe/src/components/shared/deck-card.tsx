import Link from "next/link";
import {
  Bookmark,
  FileCheck2,
  FileText,
  Globe,
  Images,
  ListChecks,
  ListTree,
  Lock,
  PenSquare,
  Star,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn, formatDate, getSourceTypeLabel } from "@/lib/utils";
import type { DeckSourceType, DeckSummaryResponse } from "@/types/api";

function SourceTypeIcon({ type }: { type: DeckSourceType }) {
  switch (type) {
    case "Manual":
      return <PenSquare className="h-3.5 w-3.5" aria-hidden="true" />;
    case "DocWithKey":
      return <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />;
    case "RawDoc":
      return <ListTree className="h-3.5 w-3.5" aria-hidden="true" />;
    case "Images":
      return <Images className="h-3.5 w-3.5" aria-hidden="true" />;
  }
}

interface DeckCardProps {
  deck: DeckSummaryResponse;
  href: string;
  showVisibility?: boolean;
  actions?: React.ReactNode;
  onToggleBookmark?: (deck: DeckSummaryResponse) => void;
  bookmarkBusy?: boolean;
}

export function DeckCard({
  deck,
  href,
  showVisibility = false,
  actions,
  onToggleBookmark,
  bookmarkBusy = false,
}: DeckCardProps) {
  return (
    <Card className="group flex h-full flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-md">
      <CardHeader className="pb-3">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <Badge variant={deck.sourceType === "Manual" ? "secondary" : "ai"}>
            <SourceTypeIcon type={deck.sourceType} />
            <span>{getSourceTypeLabel(deck.sourceType)}</span>
          </Badge>

          <div className="flex items-center gap-2">
            {showVisibility ? (
              <Badge variant={deck.isPublic ? "success" : "outline"}>
                {deck.isPublic ? (
                  <>
                    <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Công khai</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Riêng tư</span>
                  </>
                )}
              </Badge>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground font-mono tabular-nums">
                <Star
                  className="h-4 w-4 fill-warning text-warning"
                  aria-hidden="true"
                />
                {deck.ratingCount > 0 ? deck.averageRating.toFixed(1) : "Mới"}
                {deck.ratingCount > 0 && (
                  <span className="text-muted-foreground/80">
                    ({deck.ratingCount})
                  </span>
                )}
              </span>
            )}

            {onToggleBookmark && (
              <button
                type="button"
                disabled={bookmarkBusy}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggleBookmark(deck);
                }}
                aria-label={
                  deck.isBookmarked ? "Bỏ lưu bộ đề" : "Lưu bộ đề yêu thích"
                }
                title={deck.isBookmarked ? "Bỏ lưu bộ đề" : "Lưu bộ đề"}
                className={cn(
                  "flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors disabled:opacity-50",
                  deck.isBookmarked
                    ? "border-primary/35 bg-primary/10 text-primary hover:bg-primary/15"
                    : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-primary"
                )}
              >
                <Bookmark
                  className={cn("h-4 w-4", deck.isBookmarked && "fill-current")}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>
        </div>

        <Link
          href={href}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          <CardTitle className="line-clamp-2 text-lg leading-snug group-hover:text-primary transition-colors">
            {deck.title}
          </CardTitle>
        </Link>
      </CardHeader>

      <CardContent className="flex-1 space-y-3 pb-4">
        {deck.description ? (
          <p className="line-clamp-2 text-[15px] text-muted-foreground leading-relaxed">
            {deck.description}
          </p>
        ) : (
          <p className="text-[15px] text-muted-foreground/75 italic">
            Chưa có mô tả cho bộ đề này.
          </p>
        )}

        {deck.sourceDocumentName && (
          <div className="inline-flex max-w-full items-center gap-2 rounded-lg bg-muted px-3 py-1.5 text-sm text-muted-foreground">
            <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{deck.sourceDocumentName}</span>
          </div>
        )}
      </CardContent>

      <CardFooter className="flex flex-col items-stretch gap-3.5 border-t border-border/80 pt-4">
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-semibold text-foreground font-mono tabular-nums">
            <ListChecks className="h-4 w-4 text-primary" aria-hidden="true" />
            {deck.questionCount} câu
          </span>
          <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
            <User className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{deck.ownerDisplayName}</span>
            <span>·</span>
            <span className="shrink-0">{formatDate(deck.createdAt)}</span>
          </span>
        </div>

        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </CardFooter>
    </Card>
  );
}
