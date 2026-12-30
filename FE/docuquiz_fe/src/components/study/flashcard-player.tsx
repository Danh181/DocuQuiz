"use client";

import * as React from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  Lightbulb,
  ListChecks,
  RotateCcw,
  Shuffle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  cn,
  getCorrectIndices,
  getOptionLetter,
  isMultiSelectQuestion,
  shuffleArray,
} from "@/lib/utils";
import type { QuestionResponse } from "@/types/api";

interface FlashcardPlayerProps {
  questions: QuestionResponse[];
}

export function FlashcardPlayer({ questions }: FlashcardPlayerProps) {
  const [cards, setCards] = React.useState<QuestionResponse[]>(questions);
  const [index, setIndex] = React.useState(0);
  const [flipped, setFlipped] = React.useState(false);
  const [isShuffled, setIsShuffled] = React.useState(false);
  const [knownIds, setKnownIds] = React.useState<Set<string>>(new Set());

  const total = cards.length;
  const current = cards[index];

  const goPrev = React.useCallback(() => {
    setFlipped(false);
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  const goNext = React.useCallback(() => {
    setFlipped(false);
    setIndex((i) => Math.min(total - 1, i + 1));
  }, [total]);

  React.useEffect(() => {
    if (!current) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        setFlipped((v) => !v);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, goNext, goPrev]);

  if (total === 0 || !current) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          Bộ đề này chưa có thẻ ghi nhớ nào.
        </CardContent>
      </Card>
    );
  }

  const toggleKnown = () => {
    setKnownIds((prev) => {
      const next = new Set(prev);
      if (next.has(current.id)) next.delete(current.id);
      else next.add(current.id);
      return next;
    });
  };

  const handleShuffle = () => {
    const nextShuffled = !isShuffled;
    setIsShuffled(nextShuffled);
    setCards(nextShuffled ? shuffleArray(questions) : questions);
    setIndex(0);
    setFlipped(false);
  };

  const handleReset = () => {
    setCards(questions);
    setIndex(0);
    setFlipped(false);
    setIsShuffled(false);
    setKnownIds(new Set());
  };

  const correctIndices = getCorrectIndices(current);
  const isMulti = isMultiSelectQuestion(current);
  const citation = current.fullSourceCitation || current.sourceReference;
  const isKnown = knownIds.has(current.id);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-mono tabular-nums">
            Thẻ {index + 1} / {total}
          </Badge>
          <Badge variant="success" className="font-mono tabular-nums">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Đã thuộc: {knownIds.size}/{total}
            </span>
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant={isShuffled ? "secondary" : "outline"}
            size="sm"
            onClick={handleShuffle}
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
            <span>{isShuffled ? "Đã trộn" : "Trộn thẻ"}</span>
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Đặt lại</span>
          </Button>
        </div>
      </div>

      <Progress value={Math.round(((index + 1) / total) * 100)} />

      {/* Flashcard Surface with layered tactile stack */}
      <div className="relative pt-1 pb-3">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 bottom-0 h-8 rounded-2xl border border-border/60 bg-card/60"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 bottom-1.5 h-8 rounded-2xl border border-border/80 bg-card/85 shadow-xs"
        />
        <div className="flashcard-perspective relative z-10">
          <button
            type="button"
            onClick={() => setFlipped((v) => !v)}
            aria-pressed={flipped}
            aria-label={flipped ? "Lật lại mặt câu hỏi" : "Lật xem đáp án"}
            className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl"
          >
            <div
              className={cn(
                "flashcard-inner min-h-[340px] sm:min-h-[380px] w-full",
                flipped && "is-flipped"
              )}
            >
              {/* Front Face */}
              <div
                className={cn(
                  "flashcard-face absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-md",
                  flipped && "pointer-events-none opacity-0 sm:opacity-100"
                )}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-ai to-info"
                />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="default">Câu hỏi</Badge>
                  {isMulti && (
                    <Badge variant="ai">
                      <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{correctIndices.length} đáp án đúng</span>
                    </Badge>
                  )}
                </div>
                <span className="text-xs text-muted-foreground font-mono">
                  Nhấn thẻ hoặc phím Space để lật
                </span>
              </div>

              <div className="my-auto py-6">
                <p className="text-xl sm:text-2xl font-semibold leading-relaxed text-foreground max-w-[60ch]">
                  {current.content}
                </p>
              </div>

              <p className="text-sm text-muted-foreground">
                Gợi ý: Tự nhớ lại câu trả lời trước khi lật mặt sau.
              </p>
            </div>

            {/* Back Face */}
            <div
              className={cn(
                "flashcard-face flashcard-back absolute inset-0 flex flex-col justify-between rounded-2xl border border-primary/40 bg-card p-6 sm:p-8 shadow-xs overflow-y-auto",
                !flipped && "pointer-events-none opacity-0 sm:opacity-100"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <Badge variant="success">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isMulti ? "Các đáp án đúng" : "Đáp án đúng"} (
                    {correctIndices.map(getOptionLetter).join(", ")})
                  </span>
                </Badge>
                <span className="text-xs text-muted-foreground font-mono">
                  Nhấn để lật lại
                </span>
              </div>

              <div className="my-auto space-y-4 py-4">
                {isMulti ? (
                  <ul className="space-y-2.5 max-w-[60ch]">
                    {correctIndices.map((idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl border border-success/40 bg-success-surface px-4 py-3 text-base sm:text-lg font-semibold text-success-surface-foreground"
                      >
                        <span className="font-mono text-sm pt-0.5">
                          {getOptionLetter(idx)}.
                        </span>
                        <span>{current.options[idx] ?? ""}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xl sm:text-2xl font-semibold leading-relaxed text-foreground max-w-[60ch]">
                    {current.options[correctIndices[0]] ?? ""}
                  </p>
                )}

                {current.explanation && (
                  <div className="rounded-xl border border-info/30 bg-info-surface p-4 text-[15px] text-info-surface-foreground flex items-start gap-2.5 leading-relaxed">
                    <Lightbulb
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{current.explanation}</span>
                  </div>
                )}

                {citation && (
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3.5 py-1 text-xs font-medium text-foreground">
                    <BookMarked
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>Nguồn: {citation}</span>
                  </div>
                )}
              </div>

              <p className="text-sm text-muted-foreground">
                Phím tắt: Space để lật · ← / → để chuyển thẻ
              </p>
            </div>
          </div>
        </button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={goPrev}
          disabled={index === 0}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Thẻ trước</span>
        </Button>

        <Button
          type="button"
          variant={isKnown ? "default" : "outline"}
          onClick={toggleKnown}
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>{isKnown ? "Đã thuộc thẻ này" : "Đánh dấu đã thuộc"}</span>
        </Button>

        <Button
          type="button"
          onClick={goNext}
          disabled={index === total - 1}
        >
          <span>Thẻ tiếp</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
