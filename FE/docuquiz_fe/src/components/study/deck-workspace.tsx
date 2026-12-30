"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  BookMarked,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Flag,
  Globe,
  Layers,
  Lightbulb,
  ListChecks,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Settings2,
  Star,
  Trash2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { QuizPlayer } from "@/components/study/quiz-player";
import { FlashcardPlayer } from "@/components/study/flashcard-player";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import {
  cn,
  formatDate,
  getCorrectIndices,
  getOptionLetter,
  getReportReasonLabel,
  getSourceTypeLabel,
  isMultiSelectQuestion,
} from "@/lib/utils";
import {
  bookmarkService,
  deckService,
  exploreService,
  questionService,
} from "@/services";
import type {
  DeckDetailResponse,
  DeckRatingSummaryResponse,
  DeckReportReason,
  QuestionResponse,
  QuestionUpsertRequest,
} from "@/types/api";

const REPORT_REASONS: DeckReportReason[] = [
  "IncorrectAnswers",
  "InappropriateContent",
  "CopyrightViolation",
  "Spam",
  "Other",
];

interface DeckWorkspaceProps {
  initialDeck: DeckDetailResponse;
  onDeckReload: () => Promise<void>;
}

export function DeckWorkspace({
  initialDeck,
  onDeckReload,
}: DeckWorkspaceProps) {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const [localOrder, setLocalOrder] = React.useState<QuestionResponse[] | null>(
    null
  );
  const deck = React.useMemo(
    () =>
      localOrder ? { ...initialDeck, questions: localOrder } : initialDeck,
    [initialDeck, localOrder]
  );
  const questionsKey = deck.questions.map((q) => q.id).join(",");
  const [copied, setCopied] = React.useState(false);
  const [bookmarkOverride, setBookmarkOverride] = React.useState<{
    deckId: string;
    value: boolean;
  } | null>(null);
  const isBookmarked =
    bookmarkOverride && bookmarkOverride.deckId === initialDeck.id
      ? bookmarkOverride.value
      : Boolean(initialDeck.isBookmarked);
  const [bookmarkBusy, setBookmarkBusy] = React.useState(false);

  // Rating state
  const [ratingSummary, setRatingSummary] =
    React.useState<DeckRatingSummaryResponse>({
      deckId: initialDeck.id,
      averageRating: initialDeck.averageRating,
      ratingCount: initialDeck.ratingCount,
      myRating: null,
    });
  const [isRating, setIsRating] = React.useState(false);

  // Report modal state
  const [reportOpen, setReportOpen] = React.useState(false);
  const [reportReason, setReportReason] =
    React.useState<DeckReportReason>("IncorrectAnswers");
  const [reportDetails, setReportDetails] = React.useState("");
  const [isReporting, setIsReporting] = React.useState(false);

  // Edit Deck modal state
  const [editDeckOpen, setEditDeckOpen] = React.useState(false);
  const [deckTitle, setDeckTitle] = React.useState(initialDeck.title);
  const [deckDesc, setDeckDesc] = React.useState(initialDeck.description ?? "");
  const [deckSourceDoc, setDeckSourceDoc] = React.useState(
    initialDeck.sourceDocumentName ?? ""
  );
  const [deckIsPublic, setDeckIsPublic] = React.useState(initialDeck.isPublic);
  const [isSavingDeck, setIsSavingDeck] = React.useState(false);

  // Question modal state
  const [questionModalOpen, setQuestionModalOpen] = React.useState(false);
  const [editingQuestion, setEditingQuestion] =
    React.useState<QuestionResponse | null>(null);
  const [qContent, setQContent] = React.useState("");
  const [qOptions, setQOptions] = React.useState<string[]>(["", "", "", ""]);
  const [qCorrectIndices, setQCorrectIndices] = React.useState<number[]>([0]);
  const [qExplanation, setQExplanation] = React.useState("");
  const [qSourceRef, setQSourceRef] = React.useState("");
  const [isSavingQuestion, setIsSavingQuestion] = React.useState(false);

  const [busyAction, setBusyAction] = React.useState<string | null>(null);

  const openEditDeckModal = () => {
    setDeckTitle(deck.title);
    setDeckDesc(deck.description ?? "");
    setDeckSourceDoc(deck.sourceDocumentName ?? "");
    setDeckIsPublic(deck.isPublic);
    setEditDeckOpen(true);
  };

  React.useEffect(() => {
    if (!deck.isPublic) return;
    let active = true;
    exploreService
      .getDeckRating(deck.id)
      .then((res) => {
        if (active) setRatingSummary(res.data);
      })
      .catch(() => {
        // Non-critical rating summary fetch.
      });
    return () => {
      active = false;
    };
  }, [deck.id, deck.isPublic]);

  const isOwner = Boolean(user && user.id === deck.ownerId);

  const handleCopyShareLink = async () => {
    const shareUrl = `${window.location.origin}/share/${deck.shareSlug}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Đã sao chép liên kết chia sẻ bộ đề.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Không thể sao chép liên kết. Hãy copy trực tiếp từ thanh địa chỉ.");
    }
  };

  const handleToggleBookmark = async () => {
    if (!isAuthenticated) {
      toast.info("Vui lòng đăng nhập để lưu bộ đề yêu thích.");
      router.push("/login");
      return;
    }
    const next = !isBookmarked;
    setBookmarkBusy(true);
    setBookmarkOverride({ deckId: deck.id, value: next });
    try {
      if (next) {
        const res = await bookmarkService.addBookmark(deck.id);
        toast.success(res.message);
      } else {
        const res = await bookmarkService.removeBookmark(deck.id);
        toast.success(res.message);
      }
    } catch (err) {
      setBookmarkOverride({ deckId: deck.id, value: !next });
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Không thể cập nhật danh sách đã lưu."
      );
    } finally {
      setBookmarkBusy(false);
    }
  };

  const handleRate = async (stars: number) => {
    if (!isAuthenticated) {
      toast.info("Vui lòng đăng nhập để đánh giá bộ đề.");
      router.push("/login");
      return;
    }
    setIsRating(true);
    try {
      await exploreService.rateDeck(deck.id, stars);
      const updated = await exploreService.getDeckRating(deck.id);
      setRatingSummary(updated.data);
      toast.success(`Đã đánh giá ${stars} sao cho bộ đề.`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể gửi đánh giá.");
    } finally {
      setIsRating(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.info("Vui lòng đăng nhập để báo cáo bộ đề.");
      router.push("/login");
      return;
    }
    setIsReporting(true);
    try {
      const res = await exploreService.reportDeck(deck.id, {
        reason: reportReason,
        details: reportDetails.trim() || null,
      });
      toast.success(res.message);
      setReportOpen(false);
      setReportDetails("");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể gửi báo cáo.");
    } finally {
      setIsReporting(false);
    }
  };

  const handleSaveDeckMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deckTitle.trim()) {
      toast.error("Tiêu đề bộ đề không được để trống.");
      return;
    }
    setIsSavingDeck(true);
    try {
      const res = await deckService.updateDeck(deck.id, {
        title: deckTitle.trim(),
        description: deckDesc.trim() || null,
        sourceDocumentName: deckSourceDoc.trim() || null,
        isPublic: deckIsPublic,
      });
      toast.success(res.message);
      setEditDeckOpen(false);
      await onDeckReload();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể cập nhật bộ đề."
      );
    } finally {
      setIsSavingDeck(false);
    }
  };

  const handleToggleVisibility = async () => {
    setBusyAction("visibility");
    try {
      const res = await deckService.updateVisibility(deck.id, !deck.isPublic);
      toast.success(res.message);
      await onDeckReload();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể đổi trạng thái chia sẻ."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteDeck = async () => {
    if (!window.confirm("Bạn có chắc muốn xóa bộ đề này? Hành động không thể hoàn tác.")) {
      return;
    }
    setBusyAction("delete-deck");
    try {
      const res = await deckService.deleteDeck(deck.id);
      toast.success(res.message);
      router.push("/your-quiz");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể xóa bộ đề.");
    } finally {
      setBusyAction(null);
    }
  };

  const openAddQuestionModal = () => {
    setEditingQuestion(null);
    setQContent("");
    setQOptions(["", "", "", ""]);
    setQCorrectIndices([0]);
    setQExplanation("");
    setQSourceRef("");
    setQuestionModalOpen(true);
  };

  const openEditQuestionModal = (q: QuestionResponse) => {
    setEditingQuestion(q);
    setQContent(q.content);
    setQOptions([...q.options]);
    setQCorrectIndices(getCorrectIndices(q));
    setQExplanation(q.explanation ?? "");
    setQSourceRef(q.sourceReference ?? "");
    setQuestionModalOpen(true);
  };

  const toggleQCorrectIndex = (idx: number) => {
    setQCorrectIndices((prev) => {
      if (prev.includes(idx)) {
        if (prev.length <= 1) return prev;
        return prev.filter((i) => i !== idx);
      }
      return [...prev, idx].sort((a, b) => a - b);
    });
  };

  const handleRemoveQOption = (idx: number) => {
    if (qOptions.length <= 2) return;
    setQOptions((prev) => prev.filter((_, i) => i !== idx));
    setQCorrectIndices((prev) => {
      const remapped = prev
        .filter((i) => i !== idx)
        .map((i) => (i > idx ? i - 1 : i));
      return remapped.length > 0 ? remapped : [0];
    });
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedOptions = qOptions.map((o) => o.trim());
    if (!qContent.trim()) {
      toast.error("Vui lòng nhập nội dung câu hỏi.");
      return;
    }
    if (cleanedOptions.length < 2 || cleanedOptions.length > 10) {
      toast.error("Mỗi câu hỏi phải có từ 2 đến 10 đáp án (A đến J).");
      return;
    }
    if (cleanedOptions.some((o) => !o)) {
      toast.error("Vui lòng điền đầy đủ nội dung các đáp án.");
      return;
    }
    if (qCorrectIndices.length === 0) {
      toast.error("Vui lòng chọn ít nhất 1 đáp án đúng.");
      return;
    }

    const sortedCorrect = [...new Set(qCorrectIndices)].sort((a, b) => a - b);
    const payload: QuestionUpsertRequest = {
      content: qContent.trim(),
      options: cleanedOptions,
      correctOptionIndex: sortedCorrect[0],
      correctOptionIndices: sortedCorrect,
      explanation: qExplanation.trim() || null,
      sourceReference: qSourceRef.trim() || null,
    };

    setIsSavingQuestion(true);
    try {
      const res = editingQuestion
        ? await questionService.updateQuestion(
            deck.id,
            editingQuestion.id,
            payload
          )
        : await questionService.addQuestion(deck.id, payload);
      toast.success(res.message);
      setQuestionModalOpen(false);
      await onDeckReload();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể lưu câu hỏi."
      );
    } finally {
      setIsSavingQuestion(false);
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    if (!window.confirm("Xóa câu hỏi này khỏi bộ đề?")) return;
    setBusyAction(questionId);
    try {
      const res = await questionService.deleteQuestion(deck.id, questionId);
      toast.success(res.message);
      await onDeckReload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể xóa câu hỏi.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleMoveQuestion = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= deck.questions.length) return;
    const reordered = [...deck.questions];
    [reordered[index], reordered[targetIndex]] = [
      reordered[targetIndex],
      reordered[index],
    ];
    setLocalOrder(reordered);
    try {
      await questionService.reorderQuestions(
        deck.id,
        reordered.map((q) => q.id)
      );
      toast.success("Đã cập nhật thứ tự câu hỏi.");
      setLocalOrder(null);
      await onDeckReload();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể sắp xếp lại câu hỏi."
      );
      setLocalOrder(null);
      await onDeckReload();
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Deck Header */}
      <Card>
        <CardContent className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={deck.sourceType === "Manual" ? "secondary" : "ai"}>
                  {getSourceTypeLabel(deck.sourceType)}
                </Badge>
                <Badge variant={deck.isPublic ? "success" : "outline"}>
                  {deck.isPublic ? (
                    <>
                      <Globe className="h-3 w-3" aria-hidden="true" />
                      <span>Công khai</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      <span>Riêng tư</span>
                    </>
                  )}
                </Badge>
                <Badge variant="outline" className="font-mono tabular-nums">
                  {deck.questions.length} câu hỏi
                </Badge>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                {deck.title}
              </h1>

              {deck.description && (
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-3xl">
                  {deck.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tác giả: {deck.ownerDisplayName}</span>
                </span>
                <span>Tạo ngày {formatDate(deck.createdAt)}</span>
                {deck.sourceDocumentName && (
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 text-foreground">
                    <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Tài liệu: {deck.sourceDocumentName}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant={isBookmarked ? "secondary" : "outline"}
                size="sm"
                disabled={bookmarkBusy}
                onClick={handleToggleBookmark}
                className={cn(
                  isBookmarked &&
                    "border-primary/30 bg-primary/10 text-primary hover:bg-primary/15"
                )}
              >
                <Bookmark
                  className={cn("h-4 w-4", isBookmarked && "fill-current")}
                  aria-hidden="true"
                />
                <span>{isBookmarked ? "Đã lưu" : "Lưu bộ đề"}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyShareLink}
              >
                {copied ? (
                  <Check className="h-4 w-4 text-success" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{copied ? "Đã chép link" : "Chia sẻ"}</span>
              </Button>

              {isOwner ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyAction === "visibility"}
                    onClick={handleToggleVisibility}
                  >
                    {deck.isPublic ? (
                      <Lock className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Globe className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{deck.isPublic ? "Đặt riêng tư" : "Công khai"}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={openEditDeckModal}
                  >
                    <Settings2 className="h-4 w-4" aria-hidden="true" />
                    <span>Sửa bộ đề</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:bg-destructive-surface hover:text-destructive"
                    disabled={busyAction === "delete-deck"}
                    onClick={handleDeleteDeck}
                    aria-label="Xóa bộ đề"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </>
              ) : (
                deck.isPublic && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => setReportOpen(true)}
                  >
                    <Flag className="h-4 w-4" aria-hidden="true" />
                    <span>Báo cáo</span>
                  </Button>
                )
              )}
            </div>
          </div>

          {/* Public Rating Bar */}
          {deck.isPublic && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5">
              <div className="flex items-center gap-2 text-sm">
                <Star
                  className="h-4 w-4 fill-warning text-warning"
                  aria-hidden="true"
                />
                <span className="font-semibold font-mono tabular-nums">
                  {ratingSummary.ratingCount > 0
                    ? ratingSummary.averageRating.toFixed(1)
                    : "Chưa có"}
                </span>
                <span className="text-xs text-muted-foreground">
                  ({ratingSummary.ratingCount} lượt đánh giá)
                </span>
              </div>

              {!isOwner && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground mr-1">
                    {ratingSummary.myRating
                      ? "Đánh giá của bạn:"
                      : "Đánh giá bộ đề:"}
                  </span>
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = (ratingSummary.myRating ?? 0) >= star;
                    return (
                      <button
                        key={star}
                        type="button"
                        disabled={isRating}
                        onClick={() => handleRate(star)}
                        aria-label={`Đánh giá ${star} sao`}
                        className="p-1 rounded-md hover:bg-accent transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Star
                          className={cn(
                            "h-4 w-4 transition-colors",
                            active
                              ? "fill-warning text-warning"
                              : "text-muted-foreground hover:text-warning"
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main Study / Manage Tabs */}
      <Tabs defaultValue="quiz">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="quiz" className="flex-1 sm:flex-initial">
              <ListChecks className="h-4 w-4" aria-hidden="true" />
              <span>Làm Quiz</span>
            </TabsTrigger>
            <TabsTrigger value="flashcard" className="flex-1 sm:flex-initial">
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>Flashcard</span>
            </TabsTrigger>
            <TabsTrigger value="questions" className="flex-1 sm:flex-initial">
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>Câu hỏi ({deck.questions.length})</span>
            </TabsTrigger>
          </TabsList>

          {isOwner && (
            <Button type="button" size="sm" onClick={openAddQuestionModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Thêm câu hỏi</span>
            </Button>
          )}
        </div>

        <TabsContent value="quiz">
          <QuizPlayer key={questionsKey} questions={deck.questions} />
        </TabsContent>

        <TabsContent value="flashcard">
          <FlashcardPlayer key={questionsKey} questions={deck.questions} />
        </TabsContent>

        <TabsContent value="questions" className="space-y-4">
          {deck.questions.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center space-y-3">
                <p className="text-muted-foreground">
                  Chưa có câu hỏi nào trong bộ đề này.
                </p>
                {isOwner && (
                  <Button type="button" onClick={openAddQuestionModal}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Thêm câu hỏi đầu tiên</span>
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            deck.questions.map((q, idx) => {
              const citation = q.fullSourceCitation || q.sourceReference;
              const correctList = getCorrectIndices(q);
              const multi = isMultiSelectQuestion(q);
              return (
                <Card key={q.id}>
                  <CardContent className="p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        {multi && (
                          <Badge variant="ai">
                            <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Chọn nhiều ({correctList.length} đáp án đúng)</span>
                          </Badge>
                        )}
                        <p className="text-base font-semibold leading-relaxed max-w-[65ch]">
                          <span className="mr-2 font-mono text-sm text-primary">
                            Câu {idx + 1}.
                          </span>
                          {q.content}
                        </p>
                      </div>

                      {isOwner && (
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            disabled={idx === 0}
                            onClick={() => handleMoveQuestion(idx, -1)}
                            aria-label="Đưa câu hỏi lên trên"
                          >
                            <ArrowUp className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            disabled={idx === deck.questions.length - 1}
                            onClick={() => handleMoveQuestion(idx, 1)}
                            aria-label="Đưa câu hỏi xuống dưới"
                          >
                            <ArrowDown className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openEditQuestionModal(q)}
                            aria-label="Chỉnh sửa câu hỏi"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:bg-destructive-surface hover:text-destructive"
                            disabled={busyAction === q.id}
                            onClick={() => handleDeleteQuestion(q.id)}
                            aria-label="Xóa câu hỏi"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt, optIdx) => {
                        const isRight = correctList.includes(optIdx);
                        return (
                          <div
                            key={optIdx}
                            className={cn(
                              "flex items-start gap-2 rounded-lg border px-3 py-2 text-sm",
                              isRight
                                ? "border-success/45 bg-success-surface text-success-surface-foreground font-medium"
                                : "border-border bg-secondary/40 text-foreground"
                            )}
                          >
                            <span className="font-mono text-xs font-semibold pt-0.5">
                              {getOptionLetter(optIdx)}.
                            </span>
                            <span className="flex-1">{opt}</span>
                            {isRight && (
                              <CheckCircle2
                                className="h-4 w-4 shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {(q.explanation || citation) && (
                      <div className="rounded-lg border border-info/30 bg-info-surface p-3 text-sm text-info-surface-foreground space-y-2">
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
                          <div className="inline-flex items-center gap-1.5 rounded-full border border-info/30 bg-card/75 px-2.5 py-0.5 text-xs font-medium text-foreground">
                            <BookMarked className="h-3.5 w-3.5 text-info" aria-hidden="true" />
                            <span>Nguồn: {citation}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>
      </Tabs>

      {/* Back navigation helper */}
      <div className="pt-2 text-center">
        <Button variant="ghost" size="sm" asChild>
          <Link href={isOwner ? "/your-quiz" : "/explore"}>
            {isOwner ? "Quay về Bộ đề của tôi" : "Khám phá thêm bộ đề khác"}
          </Link>
        </Button>
      </div>

      {/* Edit Deck Dialog */}
      <Dialog open={editDeckOpen} onOpenChange={setEditDeckOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chỉnh sửa thông tin bộ đề</DialogTitle>
            <DialogDescription>
              Cập nhật tiêu đề, mô tả, tên tài liệu gốc hoặc quyền chia sẻ.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveDeckMeta} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-deck-title">Tiêu đề bộ đề</Label>
              <Input
                id="edit-deck-title"
                value={deckTitle}
                onChange={(e) => setDeckTitle(e.target.value)}
                maxLength={255}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-deck-desc">Mô tả</Label>
              <Textarea
                id="edit-deck-desc"
                value={deckDesc}
                onChange={(e) => setDeckDesc(e.target.value)}
                rows={3}
                maxLength={2000}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-deck-source">Tên tài liệu gốc (tuỳ chọn)</Label>
              <Input
                id="edit-deck-source"
                value={deckSourceDoc}
                onChange={(e) => setDeckSourceDoc(e.target.value)}
                placeholder="VD: Giáo trình Kinh tế vi mô - Chương 3.pdf"
                maxLength={255}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <Label htmlFor="edit-deck-public">Công khai trên Explore</Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Cho phép cộng đồng tìm thấy và vào học bộ đề này.
                </p>
              </div>
              <Switch
                id="edit-deck-public"
                checked={deckIsPublic}
                onCheckedChange={setDeckIsPublic}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditDeckOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={isSavingDeck}>
                {isSavingDeck && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>Lưu thay đổi</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add/Edit Question Dialog */}
      <Dialog open={questionModalOpen} onOpenChange={setQuestionModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingQuestion ? "Chỉnh sửa câu hỏi" : "Thêm câu hỏi mới"}
            </DialogTitle>
            <DialogDescription>
              Điền nội dung câu hỏi, các phương án trả lời, chọn đáp án đúng và
              giải thích kèm vị trí trang tham khảo (nếu có).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveQuestion} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="q-content">Nội dung câu hỏi</Label>
              <Textarea
                id="q-content"
                value={qContent}
                onChange={(e) => setQContent(e.target.value)}
                placeholder="Nhập đề câu hỏi..."
                rows={3}
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>
                  Các phương án A–J ({qCorrectIndices.length} đáp án đúng — bấm
                  chữ cái để chọn 1 hoặc nhiều)
                </Label>
                {qOptions.length < 10 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setQOptions((prev) => [...prev, ""])}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Thêm phương án</span>
                  </Button>
                )}
              </div>
              {qOptions.map((opt, idx) => {
                const isSelected = qCorrectIndices.includes(idx);
                return (
                  <div key={idx} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleQCorrectIndex(idx)}
                      aria-pressed={isSelected}
                      aria-label={`Đánh dấu đáp án ${getOptionLetter(idx)} đúng`}
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold transition-colors cursor-pointer",
                        isSelected
                          ? "border-success bg-success text-success-foreground"
                          : "border-input bg-card text-muted-foreground hover:border-primary"
                      )}
                    >
                      {getOptionLetter(idx)}
                    </button>
                    <Input
                      value={opt}
                      onChange={(e) => {
                        const next = [...qOptions];
                        next[idx] = e.target.value;
                        setQOptions(next);
                      }}
                      placeholder={`Nội dung đáp án ${getOptionLetter(idx)}`}
                    />
                    {qOptions.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 shrink-0 text-muted-foreground hover:bg-destructive-surface hover:text-destructive"
                        onClick={() => handleRemoveQOption(idx)}
                        aria-label={`Xóa phương án ${getOptionLetter(idx)}`}
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="q-explanation">Giải thích đáp án</Label>
                <Textarea
                  id="q-explanation"
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  placeholder="Giải thích ngắn gọn tại sao đáp án này đúng..."
                  rows={2}
                />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="q-source-ref">
                  Vị trí nguồn tham khảo (tuỳ chọn)
                </Label>
                <Input
                  id="q-source-ref"
                  value={qSourceRef}
                  onChange={(e) => setQSourceRef(e.target.value)}
                  placeholder="VD: Trang 12 - Mục 2.1"
                  maxLength={300}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuestionModalOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={isSavingQuestion}>
                {isSavingQuestion && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>{editingQuestion ? "Cập nhật câu hỏi" : "Thêm câu hỏi"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Report Deck Dialog */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Báo cáo bộ đề vi phạm</DialogTitle>
            <DialogDescription>
              Giúp cộng đồng DocuQuiz giữ chất lượng học tập tốt hơn.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleReportSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="report-reason">Lý do báo cáo</Label>
              <Select
                id="report-reason"
                value={reportReason}
                onChange={(e) =>
                  setReportReason(e.target.value as DeckReportReason)
                }
              >
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {getReportReasonLabel(r)}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="report-details">Chi tiết bổ sung (tuỳ chọn)</Label>
              <Textarea
                id="report-details"
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Mô tả rõ câu hỏi sai hoặc vấn đề bạn gặp phải..."
                rows={3}
                maxLength={500}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReportOpen(false)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={isReporting}
              >
                {isReporting && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>Gửi báo cáo</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
