"use client";

import * as React from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  Check,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Lightbulb,
  ListChecks,
  RotateCcw,
  Shuffle,
  Trophy,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  cn,
  getCorrectIndices,
  getOptionLetter,
  isAnswerExactMatch,
  isMultiSelectQuestion,
  shuffleArray,
} from "@/lib/utils";
import type { QuestionResponse } from "@/types/api";

type QuizMode = "practice" | "exam";

interface QuizPlayerProps {
  questions: QuestionResponse[];
}

export function QuizPlayer({ questions }: QuizPlayerProps) {
  const [mode, setMode] = React.useState<QuizMode>("practice");
  const [activeQuestions, setActiveQuestions] =
    React.useState<QuestionResponse[]>(questions);
  const [isShuffled, setIsShuffled] = React.useState(false);
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, number[]>>({});
  const [checkedIds, setCheckedIds] = React.useState<Set<string>>(new Set());
  const [examSubmitted, setExamSubmitted] = React.useState(false);
  const [practiceFinished, setPracticeFinished] = React.useState(false);
  const [reviewWrongOnly, setReviewWrongOnly] = React.useState(false);

  const currentQuestion = activeQuestions[currentIndex];
  const totalCount = activeQuestions.length;
  const answeredCount = activeQuestions.reduce((acc, q) => {
    const picked = answers[q.id];
    return acc + (picked && picked.length > 0 ? 1 : 0);
  }, 0);
  const isCompleted = mode === "exam" ? examSubmitted : practiceFinished;

  const resetSession = React.useCallback(
    (nextList: QuestionResponse[], nextMode: QuizMode, shuffledFlag: boolean) => {
      setActiveQuestions(nextList);
      setMode(nextMode);
      setIsShuffled(shuffledFlag);
      setCurrentIndex(0);
      setAnswers({});
      setCheckedIds(new Set());
      setExamSubmitted(false);
      setPracticeFinished(false);
      setReviewWrongOnly(false);
    },
    []
  );

  const handleModeChange = (nextMode: QuizMode) => {
    if (nextMode === mode) return;
    resetSession(
      isShuffled ? shuffleArray(questions) : questions,
      nextMode,
      isShuffled
    );
  };

  const handleToggleShuffle = () => {
    const nextShuffled = !isShuffled;
    const nextList = nextShuffled ? shuffleArray(questions) : questions;
    resetSession(nextList, mode, nextShuffled);
  };

  const handleSelectOption = React.useCallback(
    (optionIndex: number) => {
      if (!currentQuestion || isCompleted) return;
      const isMulti = isMultiSelectQuestion(currentQuestion);

      if (mode === "practice" && checkedIds.has(currentQuestion.id)) {
        return;
      }

      if (!isMulti) {
        setAnswers((prev) => ({
          ...prev,
          [currentQuestion.id]: [optionIndex],
        }));
        if (mode === "practice") {
          setCheckedIds((prev) => {
            const next = new Set(prev);
            next.add(currentQuestion.id);
            return next;
          });
        }
        return;
      }

      setAnswers((prev) => {
        const current = prev[currentQuestion.id] ?? [];
        const exists = current.includes(optionIndex);
        const updated = exists
          ? current.filter((i) => i !== optionIndex)
          : [...current, optionIndex].sort((a, b) => a - b);
        return { ...prev, [currentQuestion.id]: updated };
      });
    },
    [checkedIds, currentQuestion, isCompleted, mode]
  );

  const handleCheckMultiAnswer = React.useCallback(() => {
    if (!currentQuestion) return;
    const picked = answers[currentQuestion.id];
    if (!picked || picked.length === 0) return;
    setCheckedIds((prev) => {
      const next = new Set(prev);
      next.add(currentQuestion.id);
      return next;
    });
  }, [answers, currentQuestion]);

  const goNext = React.useCallback(() => {
    if (currentIndex < totalCount - 1) {
      setCurrentIndex((i) => i + 1);
    } else if (mode === "practice") {
      setPracticeFinished(true);
    }
  }, [currentIndex, mode, totalCount]);

  const goPrev = React.useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
    }
  }, [currentIndex]);

  React.useEffect(() => {
    if (isCompleted || !currentQuestion) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.key >= "1" && e.key <= "9") || e.key === "0") {
        const idx = e.key === "0" ? 9 : Number(e.key) - 1;
        if (idx < currentQuestion.options.length) {
          e.preventDefault();
          handleSelectOption(idx);
        }
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "Enter") {
        const picked = answers[currentQuestion.id];
        if (!picked || picked.length === 0) return;
        e.preventDefault();

        const isMulti = isMultiSelectQuestion(currentQuestion);
        if (mode === "practice" && isMulti && !checkedIds.has(currentQuestion.id)) {
          handleCheckMultiAnswer();
        } else if (mode === "exam" && currentIndex === totalCount - 1) {
          setExamSubmitted(true);
        } else {
          goNext();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    answers,
    checkedIds,
    currentIndex,
    currentQuestion,
    goNext,
    goPrev,
    handleCheckMultiAnswer,
    handleSelectOption,
    isCompleted,
    mode,
    totalCount,
  ]);

  if (totalCount === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          Bộ đề này chưa có câu hỏi nào để luyện tập.
        </CardContent>
      </Card>
    );
  }

  const correctCount = activeQuestions.reduce((acc, q) => {
    return (
      acc +
      (isAnswerExactMatch(answers[q.id], getCorrectIndices(q)) ? 1 : 0)
    );
  }, 0);
  const wrongQuestions = activeQuestions.filter(
    (q) => !isAnswerExactMatch(answers[q.id], getCorrectIndices(q))
  );
  const scorePercent = Math.round((correctCount / totalCount) * 100);

  const currentIsMulti = currentQuestion
    ? isMultiSelectQuestion(currentQuestion)
    : false;
  const currentCorrectIndices = currentQuestion
    ? getCorrectIndices(currentQuestion)
    : [];
  const currentPicked = currentQuestion ? answers[currentQuestion.id] ?? [] : [];
  const currentChecked = Boolean(
    currentQuestion &&
      mode === "practice" &&
      checkedIds.has(currentQuestion.id)
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Control bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
        <div
          role="group"
          aria-label="Chế độ làm bài"
          className="inline-flex rounded-lg bg-muted p-1"
        >
          <button
            type="button"
            onClick={() => handleModeChange("practice")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer",
              mode === "practice"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            <span>Luyện tập</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeChange("exam")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer",
              mode === "exam"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            <span>Thi thử</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant={isShuffled ? "secondary" : "outline"}
            size="sm"
            onClick={handleToggleShuffle}
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
            <span>{isShuffled ? "Đã trộn câu" : "Trộn câu"}</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => resetSession(questions, mode, false)}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Làm lại</span>
          </Button>
        </div>
      </div>

      {/* Progress */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span className="font-mono font-medium tabular-nums">
            Câu {Math.min(currentIndex + 1, totalCount)} / {totalCount}
          </span>
          <span className="font-mono tabular-nums">
            Đã trả lời: {answeredCount}/{totalCount}
          </span>
        </div>
        <Progress value={Math.round((answeredCount / totalCount) * 100)} />
      </div>

      {isCompleted ? (
        <div className="space-y-6">
          <Card className="overflow-hidden border-primary/25">
            <span
              aria-hidden="true"
              className="block h-1.5 w-full bg-gradient-to-r from-primary via-ai to-success"
            />
            <CardContent className="p-6 sm:p-10 text-center space-y-6">
              {/* Crisp SVG Radial Score Ring */}
              <div className="relative mx-auto flex h-36 w-36 items-center justify-center">
                <svg
                  viewBox="0 0 120 120"
                  className="h-full w-full -rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    className="text-secondary"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 50}
                    strokeDashoffset={
                      2 * Math.PI * 50 * (1 - scorePercent / 100)
                    }
                    className={cn(
                      "transition-all duration-700 ease-out",
                      scorePercent >= 80
                        ? "text-success"
                        : scorePercent >= 50
                          ? "text-primary"
                          : "text-warning"
                    )}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold font-mono tabular-nums text-foreground">
                    {scorePercent}%
                  </span>
                  <span className="text-xs font-medium text-muted-foreground font-mono">
                    {correctCount}/{totalCount} câu
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  {scorePercent >= 80
                    ? "Xuất sắc! Bạn nắm rất chắc bài"
                    : scorePercent >= 50
                      ? "Khá tốt! Ôn lại vài câu sai là vững ngay"
                      : "Hoàn thành bài luyện — cùng xem lại kiến thức nhé"}
                </h2>
                <p className="text-[15px] text-muted-foreground">
                  Kết quả bài {mode === "exam" ? "thi thử" : "luyện tập"} của bạn
                  đã được tổng hợp chi tiết bên dưới.
                </p>
              </div>

              <div className="mx-auto grid max-w-md grid-cols-3 gap-3 text-center">
                <div className="rounded-xl border border-success/30 bg-success-surface p-3.5">
                  <p className="text-sm text-success-surface-foreground">Đúng</p>
                  <p className="mt-1 text-2xl font-bold text-success-surface-foreground font-mono tabular-nums">
                    {correctCount}
                  </p>
                </div>
                <div className="rounded-xl border border-destructive/30 bg-destructive-surface p-3.5">
                  <p className="text-sm text-destructive-surface-foreground">
                    Chưa đúng
                  </p>
                  <p className="mt-1 text-2xl font-bold text-destructive-surface-foreground font-mono tabular-nums">
                    {wrongQuestions.length}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-secondary p-3.5">
                  <p className="text-sm text-muted-foreground">Tỷ lệ</p>
                  <p className="mt-1 text-2xl font-bold text-foreground font-mono tabular-nums">
                    {scorePercent}%
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {wrongQuestions.length > 0 && (
                  <Button
                    type="button"
                    variant="ai"
                    onClick={() =>
                      resetSession(wrongQuestions, "practice", false)
                    }
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Ôn lại {wrongQuestions.length} câu sai</span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => resetSession(questions, mode, false)}
                >
                  Làm lại toàn bộ bộ đề
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">Xem lại chi tiết đáp án</h3>
            {wrongQuestions.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant={reviewWrongOnly ? "default" : "outline"}
                onClick={() => setReviewWrongOnly((v) => !v)}
              >
                {reviewWrongOnly ? "Hiện tất cả câu" : "Chỉ hiện câu sai"}
              </Button>
            )}
          </div>

          <div className="space-y-4">
            {(reviewWrongOnly ? wrongQuestions : activeQuestions).map((q, idx) => {
              const selected = answers[q.id] ?? [];
              const correctList = getCorrectIndices(q);
              const isCorrect = isAnswerExactMatch(selected, correctList);
              const citation = q.fullSourceCitation || q.sourceReference;

              return (
                <Card key={q.id}>
                  <CardContent className="p-5 sm:p-6 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        {isMultiSelectQuestion(q) && (
                          <Badge variant="ai">
                            <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Chọn nhiều đáp án ({correctList.length} đáp án đúng)</span>
                          </Badge>
                        )}
                        <p className="text-base font-medium leading-relaxed max-w-[65ch]">
                          <span className="mr-2 font-mono text-sm text-muted-foreground">
                            #{idx + 1}
                          </span>
                          {q.content}
                        </p>
                      </div>
                      <Badge variant={isCorrect ? "success" : "destructive"}>
                        {isCorrect ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Đúng</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Sai</span>
                          </>
                        )}
                      </Badge>
                    </div>

                    <div className="grid gap-2">
                      {q.options.map((opt, optIdx) => {
                        const isRight = correctList.includes(optIdx);
                        const isPicked = selected.includes(optIdx);
                        return (
                          <div
                            key={optIdx}
                            className={cn(
                              "flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-[15px]",
                              isRight
                                ? "border-success/50 bg-success-surface text-success-surface-foreground font-medium"
                                : isPicked
                                  ? "border-destructive/50 bg-destructive-surface text-destructive-surface-foreground"
                                  : "border-border bg-card text-muted-foreground"
                            )}
                          >
                            <div className="flex items-start gap-2.5">
                              <span className="font-mono text-xs font-semibold pt-1">
                                {getOptionLetter(optIdx)}.
                              </span>
                              <span>{opt}</span>
                            </div>
                            {isRight && (
                              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold">
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                <span>{isPicked ? "Đúng" : "Đáp án đúng"}</span>
                              </span>
                            )}
                            {isPicked && !isRight && (
                              <XCircle
                                className="h-4 w-4 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {(q.explanation || citation) && (
                      <div className="rounded-lg border border-info/30 bg-info-surface p-3.5 text-[15px] text-info-surface-foreground space-y-2">
                        {q.explanation && (
                          <div className="flex items-start gap-2 leading-relaxed">
                            <Lightbulb
                              className="mt-0.5 h-4 w-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{q.explanation}</span>
                          </div>
                        )}
                        {citation && (
                          <div className="inline-flex items-center gap-1.5 rounded-full border border-info/30 bg-card/70 px-3 py-1 text-xs font-medium text-foreground">
                            <BookMarked className="h-3.5 w-3.5 text-info" aria-hidden="true" />
                            <span>Nguồn: {citation}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ) : (
        currentQuestion && (
          <>
            <Card>
              <CardContent className="p-6 sm:p-8 space-y-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" className="font-mono tabular-nums">
                        Câu {currentIndex + 1} / {totalCount}
                      </Badge>
                      {currentIsMulti && (
                        <Badge variant="ai">
                          <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            Chọn nhiều đáp án ({currentCorrectIndices.length} đáp án đúng)
                          </span>
                        </Badge>
                      )}
                    </div>
                    <span className="hidden sm:inline text-xs text-muted-foreground font-mono">
                      Phím tắt: 1–{Math.min(currentQuestion.options.length, 9)}
                      {currentQuestion.options.length === 10 ? ", 0" : ""} chọn · ←/→ chuyển câu
                    </span>
                  </div>

                  <h2 className="text-xl sm:text-2xl font-semibold leading-relaxed text-foreground max-w-[65ch]">
                    {currentQuestion.content}
                  </h2>
                </div>

                <div
                  className="space-y-3"
                  role={currentIsMulti ? "group" : "radiogroup"}
                  aria-label="Danh sách đáp án"
                >
                  {currentQuestion.options.map((option, optIdx) => {
                    const isSelected = currentPicked.includes(optIdx);
                    const isCorrectOption = currentCorrectIndices.includes(optIdx);

                    let stateClass =
                      "border-border bg-card text-foreground hover:border-primary/60 hover:bg-accent/50";
                    if (currentChecked) {
                      if (isCorrectOption && isSelected) {
                        stateClass =
                          "border-success bg-success-surface text-success-surface-foreground";
                      } else if (isCorrectOption && !isSelected) {
                        stateClass =
                          "border-success/70 border-dashed bg-success-surface/60 text-success-surface-foreground";
                      } else if (isSelected) {
                        stateClass =
                          "border-destructive bg-destructive-surface text-destructive-surface-foreground";
                      } else {
                        stateClass = "border-border bg-card/60 text-muted-foreground";
                      }
                    } else if (isSelected) {
                      stateClass =
                        "border-primary bg-accent text-accent-foreground ring-1 ring-primary";
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        role={currentIsMulti ? "checkbox" : "radio"}
                        aria-checked={isSelected}
                        onClick={() => handleSelectOption(optIdx)}
                        className={cn(
                          "flex w-full min-h-13 items-start justify-between gap-3 rounded-xl border px-4 py-3.5 text-left text-base leading-relaxed transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          stateClass,
                          currentChecked && "cursor-default"
                        )}
                      >
                        <span className="flex items-start gap-3">
                          <span
                            className={cn(
                              "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center border font-mono text-xs font-semibold",
                              currentIsMulti ? "rounded-md" : "rounded-full",
                              isSelected && !currentChecked
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-current/30"
                            )}
                          >
                            {currentIsMulti && isSelected && !currentChecked ? (
                              <Check className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              getOptionLetter(optIdx)
                            )}
                          </span>
                          <span>{option}</span>
                        </span>

                        {currentChecked && isCorrectOption && (
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold pt-1">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            <span>{isSelected ? "Đúng" : "Đáp án đúng"}</span>
                          </span>
                        )}
                        {currentChecked && isSelected && !isCorrectOption && (
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold pt-1">
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                            <span>Sai</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Confirm button for multi-select questions in Practice mode */}
                {mode === "practice" && currentIsMulti && !currentChecked && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-accent/45 px-4 py-3">
                    <p className="text-sm text-foreground">
                      Đã chọn{" "}
                      <span className="font-mono font-bold text-primary">
                        {currentPicked.length}
                      </span>{" "}
                      phương án (câu này có {currentCorrectIndices.length} đáp án đúng).
                    </p>
                    <Button
                      type="button"
                      variant="ai"
                      size="sm"
                      disabled={currentPicked.length === 0}
                      onClick={handleCheckMultiAnswer}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>Kiểm tra đáp án</span>
                    </Button>
                  </div>
                )}

                {/* Instant explanation in Practice mode */}
                {currentChecked && (
                  <div className="rounded-xl border border-info/30 bg-info-surface p-4 text-[15px] text-info-surface-foreground space-y-2.5">
                    <div className="flex items-start gap-2.5 leading-relaxed max-w-[65ch]">
                      <Lightbulb
                        className="mt-1 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-semibold text-xs uppercase tracking-wide mb-1">
                          Giải thích (Đáp án đúng:{" "}
                          {currentCorrectIndices.map(getOptionLetter).join(", ")})
                        </p>
                        <p>
                          {currentQuestion.explanation ||
                            `Đáp án chính xác là ${currentCorrectIndices
                              .map(getOptionLetter)
                              .join(", ")}.`}
                        </p>
                      </div>
                    </div>

                    {(currentQuestion.fullSourceCitation ||
                      currentQuestion.sourceReference) && (
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-info/30 bg-card/85 px-3 py-1 text-xs font-medium text-foreground">
                        <BookMarked
                          className="h-3.5 w-3.5 text-info"
                          aria-hidden="true"
                        />
                        <span>
                          Tham chiếu:{" "}
                          {currentQuestion.fullSourceCitation ||
                            currentQuestion.sourceReference}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Navigation footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={goPrev}
                    disabled={currentIndex === 0}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Câu trước</span>
                  </Button>

                  <div className="flex items-center gap-2">
                    {mode === "exam" && (
                      <Button
                        type="button"
                        variant={
                          answeredCount === totalCount ? "default" : "outline"
                        }
                        onClick={() => setExamSubmitted(true)}
                      >
                        <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                        <span>
                          Nộp bài ({answeredCount}/{totalCount})
                        </span>
                      </Button>
                    )}

                    {currentIndex < totalCount - 1 ? (
                      <Button type="button" onClick={goNext}>
                        <span>Câu tiếp</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    ) : mode === "practice" ? (
                      <Button
                        type="button"
                        variant="ai"
                        onClick={() => setPracticeFinished(true)}
                      >
                        <Trophy className="h-4 w-4" aria-hidden="true" />
                        <span>Xem tổng kết</span>
                      </Button>
                    ) : null}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Quick question palette */}
            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="mb-3 text-sm font-medium text-muted-foreground">
                Chuyển nhanh tới câu hỏi
              </p>
              <div className="flex flex-wrap gap-2">
                {activeQuestions.map((q, idx) => {
                  const picked = answers[q.id];
                  const isCurrent = idx === currentIndex;
                  const isAnswered = Boolean(picked && picked.length > 0);
                  const isCheckedInPractice =
                    mode === "practice" && checkedIds.has(q.id);
                  const isRight = isAnswerExactMatch(picked, getCorrectIndices(q));

                  let pillClass =
                    "border-border bg-secondary/50 text-muted-foreground hover:border-primary/50";
                  if (isCheckedInPractice) {
                    pillClass = isRight
                      ? "border-success/50 bg-success-surface text-success-surface-foreground"
                      : "border-destructive/50 bg-destructive-surface text-destructive-surface-foreground";
                  } else if (isAnswered) {
                    pillClass =
                      "border-primary/40 bg-accent text-accent-foreground";
                  }

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      aria-label={`Chuyển tới câu ${idx + 1}`}
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-lg border font-mono text-xs font-semibold transition-colors cursor-pointer",
                        pillClass,
                        isCurrent &&
                          "ring-2 ring-ring ring-offset-1 ring-offset-card"
                      )}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
}
