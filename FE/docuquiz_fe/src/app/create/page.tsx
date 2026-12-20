"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  FileCheck2,
  FileText,
  Images,
  ListTree,
  Loader2,
  PenSquare,
  Plus,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { cn, getDocumentKindLabel, getOptionLetter } from "@/lib/utils";
import { aiQuizService, deckService } from "@/services";
import type {
  AiDifficulty,
  AiLanguage,
  QuestionUpsertRequest,
  TocScanResponse,
} from "@/types/api";

interface DraftQuestion {
  content: string;
  options: string[];
  correctOptionIndices: number[];
  explanation: string;
  sourceReference: string;
}

const createEmptyDraftQuestion = (): DraftQuestion => ({
  content: "",
  options: ["", "", "", ""],
  correctOptionIndices: [0],
  explanation: "",
  sourceReference: "",
});

const MAX_DOCUMENT_BYTES = 30 * 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_RAW_DOC_PAGE_SPAN = 200;

const LANGUAGE_PRESETS = [
  { value: "vi", label: "Tiếng Việt" },
  { value: "en", label: "English" },
  { value: "ja", label: "Tiếng Nhật (Japanese)" },
  { value: "ko", label: "Tiếng Hàn (Korean)" },
  { value: "zh", label: "Tiếng Trung (Chinese)" },
  { value: "fr", label: "Tiếng Pháp (French)" },
  { value: "de", label: "Tiếng Đức (German)" },
] as const;

const VALID_MODES = ["raw-doc", "doc-key", "images", "manual"] as const;
type StudioMode = (typeof VALID_MODES)[number];

function CreateQuizStudioContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, isLoading: authLoading, updateQuota } = useAuth();

  const initialModeParam = searchParams.get("mode");
  const initialMode: StudioMode = VALID_MODES.includes(
    initialModeParam as StudioMode
  )
    ? (initialModeParam as StudioMode)
    : "raw-doc";
  const [activeMode, setActiveMode] = React.useState<StudioMode>(initialMode);

  // Shared metadata
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [sourceDocName, setSourceDocName] = React.useState("");
  const [isPublic, setIsPublic] = React.useState(false);

  // Raw Doc + TOC state
  const [rawFile, setRawFile] = React.useState<File | null>(null);
  const [tocResult, setTocResult] = React.useState<TocScanResponse | null>(null);
  const [isScanningToc, setIsScanningToc] = React.useState(false);
  const [startPage, setStartPage] = React.useState("");
  const [endPage, setEndPage] = React.useState("");
  const [rawCount, setRawCount] = React.useState("");
  const [rawDifficulty, setRawDifficulty] = React.useState<AiDifficulty>("Medium");
  const [rawLanguage, setRawLanguage] = React.useState<AiLanguage>("vi");
  const [rawCustomLanguage, setRawCustomLanguage] = React.useState("");

  // Doc with key state
  const [keyFile, setKeyFile] = React.useState<File | null>(null);
  const [maxQuestions, setMaxQuestions] = React.useState("");

  // Images state
  const [imageFiles, setImageFiles] = React.useState<File[]>([]);
  const [imgCount, setImgCount] = React.useState("");
  const [imgDifficulty, setImgDifficulty] = React.useState<AiDifficulty>("Medium");
  const [imgLanguage, setImgLanguage] = React.useState<AiLanguage>("vi");
  const [imgCustomLanguage, setImgCustomLanguage] = React.useState("");

  // Manual questions state
  const [manualQuestions, setManualQuestions] = React.useState<DraftQuestion[]>([
    createEmptyDraftQuestion(),
  ]);

  // Submitting state + AbortController
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [progressStage, setProgressStage] = React.useState<string>("");
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authLoading, isAuthenticated, router]);

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const hasQuota = (user?.quota.totalAvailable ?? 0) > 0;

  const autoFillMetaFromFile = (file: File) => {
    const cleanName = file.name.replace(/\.[^.]+$/, "");
    if (!title.trim()) setTitle(cleanName);
    if (!sourceDocName.trim()) setSourceDocName(file.name);
  };

  const handleScanToc = async () => {
    if (!rawFile) {
      toast.error("Vui lòng chọn file PDF hoặc DOCX trước.");
      return;
    }
    setIsScanningToc(true);
    try {
      const res = await aiQuizService.scanToc(rawFile);
      setTocResult(res.data);
      const firstChapter = res.data.chapters[0];
      if (firstChapter) {
        setStartPage(String(firstChapter.startPage));
        setEndPage(
          String(
            Math.min(
              firstChapter.endPage,
              firstChapter.startPage + MAX_RAW_DOC_PAGE_SPAN - 1
            )
          )
        );
      } else {
        setStartPage("1");
        setEndPage(String(Math.min(res.data.pageCount, MAX_RAW_DOC_PAGE_SPAN)));
      }
      toast.success(
        `Đã quét xong ${res.data.pageCount} trang (${res.data.chapters.length} mục/chương).`
      );
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể quét mục lục tài liệu."
      );
    } finally {
      setIsScanningToc(false);
    }
  };

  const cancelAiRequest = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
    setProgressStage("");
    toast.info("Đã hủy yêu cầu tạo Quiz.");
  };

  const handleGenerateRawDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawFile) {
      toast.error("Vui lòng chọn file giáo trình PDF hoặc DOCX.");
      return;
    }
    if (!title.trim()) {
      toast.error("Vui lòng nhập tiêu đề bộ đề.");
      return;
    }
    const parsedStart = Number.parseInt(startPage, 10);
    const parsedEnd = Number.parseInt(endPage, 10);
    const parsedCount = Number.parseInt(rawCount, 10);

    if (
      !Number.isFinite(parsedStart) ||
      !Number.isFinite(parsedEnd) ||
      parsedStart < 1 ||
      parsedEnd < parsedStart ||
      parsedEnd - parsedStart + 1 > MAX_RAW_DOC_PAGE_SPAN
    ) {
      toast.error(
        `Khoảng trang phải hợp lệ (≥ 1) và tối đa ${MAX_RAW_DOC_PAGE_SPAN} trang mỗi lượt.`
      );
      return;
    }

    if (!Number.isFinite(parsedCount) || parsedCount < 5 || parsedCount > 100) {
      toast.error("Số câu hỏi phải nằm trong khoảng từ 5 đến 100.");
      return;
    }

    const resolvedLanguage =
      rawLanguage === "__custom__" ? rawCustomLanguage.trim() : rawLanguage;
    if (resolvedLanguage.length < 2) {
      toast.error("Vui lòng nhập ngôn ngữ hợp lệ (tối thiểu 2 ký tự).");
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsGenerating(true);
    setProgressStage("Đang trích xuất nội dung chương và gửi cho AI tạo câu hỏi...");

    try {
      const fd = new FormData();
      fd.append("File", rawFile);
      fd.append("Title", title.trim());
      if (description.trim()) fd.append("Description", description.trim());
      if (sourceDocName.trim()) {
        fd.append("SourceDocumentName", sourceDocName.trim());
      }
      fd.append("IsPublic", String(isPublic));
      fd.append("StartPage", String(parsedStart));
      fd.append("EndPage", String(parsedEnd));
      fd.append("QuestionCount", String(parsedCount));
      fd.append("Difficulty", rawDifficulty);
      fd.append("Language", resolvedLanguage);

      const res = await aiQuizService.generateFromRawDoc(fd, controller.signal);
      updateQuota(res.data.quota);
      toast.success(
        `Đã tạo thành công ${res.data.generatedQuestionCount} câu hỏi!`
      );
      router.push(`/decks/${res.data.deck.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 0 && err.message.includes("hủy")) {
        return;
      }
      toast.error(
        err instanceof ApiError ? err.message : "Không thể tạo Quiz từ tài liệu."
      );
    } finally {
      setIsGenerating(false);
      setProgressStage("");
      abortRef.current = null;
    }
  };

  const handleParseDocWithKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyFile) {
      toast.error("Vui lòng chọn file PDF hoặc DOCX có sẵn câu hỏi & đáp án.");
      return;
    }
    if (!title.trim()) {
      toast.error("Vui lòng nhập tiêu đề bộ đề.");
      return;
    }

    const parsedMax = Number.parseInt(maxQuestions, 10);
    if (!Number.isFinite(parsedMax) || parsedMax < 5 || parsedMax > 100) {
      toast.error("Số câu trích xuất tối đa phải từ 5 đến 100.");
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsGenerating(true);
    setProgressStage("Đang phân tích tài liệu và trích xuất câu hỏi + đáp án...");

    try {
      const fd = new FormData();
      fd.append("File", keyFile);
      fd.append("Title", title.trim());
      if (description.trim()) fd.append("Description", description.trim());
      if (sourceDocName.trim()) {
        fd.append("SourceDocumentName", sourceDocName.trim());
      }
      fd.append("IsPublic", String(isPublic));
      fd.append("MaxQuestions", String(parsedMax));

      const res = await aiQuizService.parseDocWithKey(fd, controller.signal);
      updateQuota(res.data.quota);
      toast.success(
        `Đã trích xuất thành công ${res.data.generatedQuestionCount} câu hỏi!`
      );
      router.push(`/decks/${res.data.deck.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 0 && err.message.includes("hủy")) {
        return;
      }
      toast.error(
        err instanceof ApiError ? err.message : "Không thể trích xuất câu hỏi."
      );
    } finally {
      setIsGenerating(false);
      setProgressStage("");
      abortRef.current = null;
    }
  };

  const handleAddImages = (files: FileList | null) => {
    if (!files) return;
    const incoming = Array.from(files).filter((file) => {
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error(`Ảnh "${file.name}" vượt quá giới hạn 5 MB.`);
        return false;
      }
      return true;
    });
    if (incoming.length === 0) return;

    setImageFiles((prev) => {
      const combined = [...prev, ...incoming];
      if (combined.length > 10) {
        toast.warning("Tối đa 10 ảnh mỗi lượt. Hệ thống giữ 10 ảnh đầu tiên.");
        return combined.slice(0, 10);
      }
      return combined;
    });
  };

  const handleGenerateImages = async (e: React.FormEvent) => {
    e.preventDefault();
    if (imageFiles.length === 0) {
      toast.error("Vui lòng tải lên ít nhất 1 hình ảnh (tối đa 10 ảnh).");
      return;
    }
    if (!title.trim()) {
      toast.error("Vui lòng nhập tiêu đề bộ đề.");
      return;
    }

    const parsedImgCount = Number.parseInt(imgCount, 10);
    if (
      !Number.isFinite(parsedImgCount) ||
      parsedImgCount < 5 ||
      parsedImgCount > 60
    ) {
      toast.error("Số câu hỏi từ ảnh phải từ 5 đến 60.");
      return;
    }

    const resolvedLanguage =
      imgLanguage === "__custom__" ? imgCustomLanguage.trim() : imgLanguage;
    if (resolvedLanguage.length < 2) {
      toast.error("Vui lòng nhập ngôn ngữ hợp lệ (tối thiểu 2 ký tự).");
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsGenerating(true);
    setProgressStage(`Đang gửi ${imageFiles.length} ảnh để AI đọc và tạo câu hỏi...`);

    try {
      const fd = new FormData();
      imageFiles.forEach((file) => fd.append("Images", file));
      fd.append("Title", title.trim());
      if (description.trim()) fd.append("Description", description.trim());
      if (sourceDocName.trim()) {
        fd.append("SourceDocumentName", sourceDocName.trim());
      }
      fd.append("IsPublic", String(isPublic));
      fd.append("QuestionCount", String(parsedImgCount));
      fd.append("Difficulty", imgDifficulty);
      fd.append("Language", resolvedLanguage);

      const res = await aiQuizService.generateFromImages(fd, controller.signal);
      updateQuota(res.data.quota);
      toast.success(
        `Đã tạo thành công ${res.data.generatedQuestionCount} câu hỏi từ ảnh!`
      );
      router.push(`/decks/${res.data.deck.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 0 && err.message.includes("hủy")) {
        return;
      }
      toast.error(
        err instanceof ApiError ? err.message : "Không thể tạo Quiz từ hình ảnh."
      );
    } finally {
      setIsGenerating(false);
      setProgressStage("");
      abortRef.current = null;
    }
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Vui lòng nhập tiêu đề bộ đề.");
      return;
    }

    const filledQuestions: QuestionUpsertRequest[] = [];
    for (let i = 0; i < manualQuestions.length; i++) {
      const q = manualQuestions[i];
      const hasAnyInput =
        q.content.trim() || q.options.some((o) => o.trim());
      if (!hasAnyInput) continue;

      if (!q.content.trim() || q.options.some((o) => !o.trim())) {
        toast.error(
          `Câu ${i + 1} chưa điền đủ nội dung câu hỏi và tất cả phương án.`
        );
        return;
      }

      const sortedCorrect = [...new Set(q.correctOptionIndices)].sort(
        (a, b) => a - b
      );
      if (sortedCorrect.length === 0) {
        toast.error(`Câu ${i + 1} cần ít nhất 1 đáp án đúng.`);
        return;
      }

      filledQuestions.push({
        content: q.content.trim(),
        options: q.options.map((o) => o.trim()),
        correctOptionIndex: sortedCorrect[0],
        correctOptionIndices: sortedCorrect,
        explanation: q.explanation.trim() || null,
        sourceReference: q.sourceReference.trim() || null,
      });
    }

    setIsGenerating(true);
    try {
      const res = await deckService.createManualDeck({
        title: title.trim(),
        description: description.trim() || null,
        sourceDocumentName: sourceDocName.trim() || null,
        isPublic,
        questions: filledQuestions.length > 0 ? filledQuestions : undefined,
      });
      toast.success(res.message);
      router.push("/dashboard");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể tạo bộ đề thủ công."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  if (authLoading || !isAuthenticated || !user) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Quota status */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Studio tạo Quiz &amp; Flashcard
          </h1>
          <p className="text-[15px] sm:text-base text-muted-foreground">
            Chọn 1 trong 4 chế độ phù hợp với tài liệu của bạn. File gốc xử lý
            tạm trên RAM và không lưu vào hệ thống.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-2.5 text-sm shadow-2xs">
          <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-primary">
            <Zap className="h-4 w-4" aria-hidden="true" />
            {user.quota.dailyFreeRemaining}/{user.quota.dailyFreeLimit} miễn phí
          </span>
          <span className="text-border">|</span>
          <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-warning-surface-foreground">
            <Coins className="h-4 w-4" aria-hidden="true" />
            {user.quota.paidCredits} Credit
          </span>
        </div>
      </div>

        {!hasQuota && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning-surface px-4 py-3.5 text-sm text-warning-surface-foreground"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Bạn đã dùng hết lượt AI hôm nay</p>
                <p className="text-xs sm:text-sm opacity-90">
                  Bạn vẫn có thể tạo bộ đề bằng chế độ Nhập tay miễn phí, hoặc
                  nạp thêm Credit để tiếp tục dùng AI ngay.
                </p>
              </div>
            </div>
            <Button size="sm" asChild>
              <Link href="/credits">Nạp Credit ngay</Link>
            </Button>
          </div>
        )}

        {/* Active AI Processing Banner */}
        {isGenerating && progressStage && (
          <Card className="border-ai/40 bg-ai-surface">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="flex items-center gap-3 text-ai-surface-foreground">
                <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold">AI đang xử lý tài liệu...</p>
                  <p className="text-xs opacity-90">{progressStage}</p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={cancelAiRequest}
              >
                Hủy yêu cầu
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Shared Deck Metadata */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Thông tin chung của bộ đề</CardTitle>
            <CardDescription>
              Đặt tên rõ ràng theo môn học hoặc chương để dễ tìm và chia sẻ.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="deck-title">Tiêu đề bộ đề *</Label>
              <Input
                id="deck-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Ôn tập Chương 3 — Mạng máy tính"
                maxLength={255}
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="deck-desc">Mô tả ngắn (tuỳ chọn)</Label>
              <Textarea
                id="deck-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ghi chú phạm vi kiến thức, lớp học hoặc mục tiêu ôn tập..."
                rows={2}
                maxLength={2000}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="deck-source-doc">Tên tài liệu nguồn (tuỳ chọn)</Label>
              <Input
                id="deck-source-doc"
                value={sourceDocName}
                onChange={(e) => setSourceDocName(e.target.value)}
                placeholder="Tự điền khi tải file lên..."
                maxLength={255}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border px-3.5 py-2.5 self-end">
              <div>
                <Label htmlFor="deck-public" className="text-sm">
                  Công khai trên Explore
                </Label>
                <p className="text-xs text-muted-foreground">
                  Mọi người có thể tìm thấy và học
                </p>
              </div>
              <Switch
                id="deck-public"
                checked={isPublic}
                onCheckedChange={setIsPublic}
              />
            </div>
          </CardContent>
        </Card>

        {/* 4 Creation Modes Tabs */}
        <Tabs
          value={activeMode}
          onValueChange={(val) => setActiveMode(val as StudioMode)}
        >
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4">
            <TabsTrigger value="raw-doc" className="py-2.5">
              <ListTree className="h-4 w-4" aria-hidden="true" />
              <span>Giáo trình thô</span>
            </TabsTrigger>
            <TabsTrigger value="doc-key" className="py-2.5">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
              <span>Có sẵn đáp án</span>
            </TabsTrigger>
            <TabsTrigger value="images" className="py-2.5">
              <Images className="h-4 w-4" aria-hidden="true" />
              <span>Từ hình ảnh</span>
            </TabsTrigger>
            <TabsTrigger value="manual" className="py-2.5">
              <PenSquare className="h-4 w-4" aria-hidden="true" />
              <span>Nhập tay</span>
            </TabsTrigger>
          </TabsList>

          {/* MODE 1: Raw Doc + TOC */}
          <TabsContent value="raw-doc">
            <Card>
              <CardHeader>
                <CardTitle>Tạo Quiz từ giáo trình PDF / DOCX (chọn chương)</CardTitle>
                <CardDescription>
                  Quét mục lục tự động (hỗ trợ cả PDF bản scan &amp; mục con) để
                  chọn chính xác chương hoặc khoảng trang (tối đa 200 trang/lượt,
                  file ≤ 30 MB).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleGenerateRawDoc} className="space-y-5">
                  <div className="space-y-3">
                    <Label htmlFor="raw-file-input">Tệp giáo trình (.pdf, .docx)</Label>
                    <label
                      htmlFor="raw-file-input"
                      className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-input bg-secondary/40 px-4 py-7 text-center transition-colors hover:border-primary/60 hover:bg-accent/40 cursor-pointer"
                    >
                      <UploadCloud
                        className="mb-2 h-8 w-8 text-primary"
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-foreground">
                        {rawFile ? rawFile.name : "Chọn hoặc kéo thả file PDF / DOCX"}
                      </span>
                      <span className="mt-1 text-sm text-muted-foreground">
                        {rawFile
                          ? `${(rawFile.size / 1024 / 1024).toFixed(2)} MB`
                          : "Dung lượng tối đa 30 MB · Hỗ trợ PDF văn bản, PDF bản scan và DOCX"}
                      </span>
                      <input
                        id="raw-file-input"
                        type="file"
                        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          if (file && file.size > MAX_DOCUMENT_BYTES) {
                            toast.error("Dung lượng file vượt quá giới hạn tối đa 30 MB.");
                            e.target.value = "";
                            return;
                          }
                          setRawFile(file);
                          setTocResult(null);
                          if (file) autoFillMetaFromFile(file);
                        }}
                      />
                    </label>

                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleScanToc}
                        disabled={!rawFile || isScanningToc || isGenerating}
                      >
                        {isScanningToc ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <ListTree className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>
                          {isScanningToc ? "Đang quét mục lục..." : "Quét mục lục tài liệu"}
                        </span>
                      </Button>

                      {tocResult && (
                        <>
                          <Badge variant="success" className="font-mono">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {tocResult.pageCount} trang · {tocResult.chapters.length} chương
                              {tocResult.fromCache ? " (cache)" : ""}
                            </span>
                          </Badge>
                          <Badge
                            variant={
                              tocResult.documentKind === "TextBased" ? "secondary" : "ai"
                            }
                          >
                            {getDocumentKindLabel(tocResult.documentKind)}
                          </Badge>
                        </>
                      )}
                    </div>
                  </div>

                  {tocResult && tocResult.chapters.length > 0 && (
                    <div className="space-y-3 rounded-xl border border-border bg-secondary/35 p-4">
                      <p className="text-sm font-semibold text-foreground">
                        Chọn nhanh một chương hoặc mục con để điền khoảng trang:
                      </p>
                      <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                        {tocResult.chapters.map((ch) => {
                          const chapterEnd = Math.min(
                            ch.endPage,
                            ch.startPage + MAX_RAW_DOC_PAGE_SPAN - 1
                          );
                          const chapterSelected =
                            startPage === String(ch.startPage) &&
                            endPage === String(chapterEnd);
                          return (
                            <div
                              key={ch.index}
                              className="rounded-xl border border-border bg-card p-2.5 space-y-2"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setStartPage(String(ch.startPage));
                                  setEndPage(String(chapterEnd));
                                }}
                                className={cn(
                                  "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer",
                                  chapterSelected
                                    ? "bg-primary/12 text-primary font-semibold"
                                    : "text-foreground hover:bg-secondary/70 font-medium"
                                )}
                              >
                                <span className="truncate">{ch.title}</span>
                                <span className="shrink-0 font-mono text-xs text-muted-foreground">
                                  tr. {ch.startPage}–{ch.endPage}
                                </span>
                              </button>

                              {ch.sections && ch.sections.length > 0 && (
                                <div className="grid gap-1.5 pl-3 sm:grid-cols-2">
                                  {ch.sections.map((sec, sIdx) => {
                                    const secEnd = Math.min(
                                      sec.endPage,
                                      sec.startPage + MAX_RAW_DOC_PAGE_SPAN - 1
                                    );
                                    const secSelected =
                                      startPage === String(sec.startPage) &&
                                      endPage === String(secEnd);
                                    return (
                                      <button
                                        key={`${ch.index}-${sIdx}`}
                                        type="button"
                                        onClick={() => {
                                          setStartPage(String(sec.startPage));
                                          setEndPage(String(secEnd));
                                        }}
                                        className={cn(
                                          "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[13px] transition-colors cursor-pointer",
                                          secSelected
                                            ? "border-primary bg-accent text-accent-foreground font-medium"
                                            : "border-border/80 bg-secondary/35 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                                        )}
                                      >
                                        <span className="truncate">{sec.title}</span>
                                        <span className="shrink-0 font-mono text-xs">
                                          tr. {sec.startPage}–{sec.endPage}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    <div className="space-y-2">
                      <Label htmlFor="raw-start">Từ trang</Label>
                      <Input
                        id="raw-start"
                        type="text"
                        inputMode="numeric"
                        value={startPage}
                        onChange={(e) =>
                          setStartPage(e.target.value.replace(/\D/g, ""))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="raw-end">Đến trang</Label>
                      <Input
                        id="raw-end"
                        type="text"
                        inputMode="numeric"
                        value={endPage}
                        onChange={(e) =>
                          setEndPage(e.target.value.replace(/\D/g, ""))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="raw-count">Số câu (5–100)</Label>
                      <Input
                        id="raw-count"
                        type="text"
                        inputMode="numeric"
                        value={rawCount}
                        onChange={(e) =>
                          setRawCount(e.target.value.replace(/\D/g, ""))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="raw-diff">Độ khó</Label>
                      <Select
                        id="raw-diff"
                        value={rawDifficulty}
                        onChange={(e) =>
                          setRawDifficulty(e.target.value as AiDifficulty)
                        }
                      >
                        <option value="Easy">Dễ</option>
                        <option value="Medium">Trung bình</option>
                        <option value="Hard">Khó</option>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="raw-lang">Ngôn ngữ</Label>
                      <Select
                        id="raw-lang"
                        value={rawLanguage}
                        onChange={(e) => setRawLanguage(e.target.value)}
                      >
                        {LANGUAGE_PRESETS.map((lang) => (
                          <option key={lang.value} value={lang.value}>
                            {lang.label}
                          </option>
                        ))}
                        <option value="__custom__">Ngôn ngữ khác...</option>
                      </Select>
                    </div>
                  </div>

                  {rawLanguage === "__custom__" && (
                    <div className="max-w-sm space-y-2">
                      <Label htmlFor="raw-lang-custom">Nhập tên hoặc mã ngôn ngữ</Label>
                      <Input
                        id="raw-lang-custom"
                        value={rawCustomLanguage}
                        onChange={(e) => setRawCustomLanguage(e.target.value)}
                        placeholder="VD: Tiếng Tây Ban Nha, Russian, Thai..."
                        maxLength={50}
                      />
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant="ai"
                    size="lg"
                    className="w-full sm:w-auto"
                    disabled={isGenerating}
                  >
                    {isGenerating ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>Tạo Quiz bằng AI (dùng 1 lượt)</span>
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* MODE 2: Doc with Key */}
          <TabsContent value="doc-key">
            <Card>
              <CardHeader>
                <CardTitle>Trích xuất từ tài liệu có sẵn đáp án</CardTitle>
                <CardDescription>
                  Tải lên file PDF/DOCX chứa bộ câu hỏi trắc nghiệm và đáp án —
                  AI trích xuất giữ đúng nội dung gốc kèm giải thích.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleParseDocWithKey} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="key-file-input">
                      Tệp câu hỏi có đáp án (.pdf, .docx)
                    </Label>
                    <label
                      htmlFor="key-file-input"
                      className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-input bg-secondary/40 px-4 py-7 text-center transition-colors hover:border-primary/60 hover:bg-accent/40 cursor-pointer"
                    >
                      <FileText
                        className="mb-2 h-8 w-8 text-primary"
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-foreground">
                        {keyFile ? keyFile.name : "Chọn file PDF / DOCX có sẵn đáp án"}
                      </span>
                      <span className="mt-1 text-sm text-muted-foreground">
                        {keyFile
                          ? `${(keyFile.size / 1024 / 1024).toFixed(2)} MB`
                          : "Dung lượng tối đa 30 MB · Hỗ trợ PDF văn bản, PDF bản scan và DOCX"}
                      </span>
                      <input
                        id="key-file-input"
                        type="file"
                        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          if (file && file.size > MAX_DOCUMENT_BYTES) {
                            toast.error("Dung lượng file vượt quá giới hạn tối đa 30 MB.");
                            e.target.value = "";
                            return;
                          }
                          setKeyFile(file);
                          if (file) autoFillMetaFromFile(file);
                        }}
                      />
                    </label>
                  </div>

                  <div className="max-w-xs space-y-2">
                    <Label htmlFor="key-max-q">Số câu trích xuất tối đa (5–100)</Label>
                    <Input
                      id="key-max-q"
                      type="text"
                      inputMode="numeric"
                      value={maxQuestions}
                      onChange={(e) =>
                        setMaxQuestions(e.target.value.replace(/\D/g, ""))
                      }
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="ai"
                    size="lg"
                    className="w-full sm:w-auto"
                    disabled={isGenerating}
                  >
                    {isGenerating ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>Trích xuất bộ đề (dùng 1 lượt)</span>
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* MODE 3: Images */}
          <TabsContent value="images">
            <Card>
              <CardHeader>
                <CardTitle>Tạo Quiz từ ảnh chụp đề cương / trang sách</CardTitle>
                <CardDescription>
                  Tải lên từ 1 đến 10 ảnh (JPG, PNG, WEBP). AI đọc trực tiếp nội
                  dung ảnh và tạo câu hỏi trắc nghiệm.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleGenerateImages} className="space-y-5">
                  <div className="space-y-3">
                    <Label htmlFor="images-input">
                      Hình ảnh tài liệu ({imageFiles.length}/10 ảnh)
                    </Label>
                    <label
                      htmlFor="images-input"
                      className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-input bg-secondary/40 px-4 py-7 text-center transition-colors hover:border-primary/60 hover:bg-accent/40 cursor-pointer"
                    >
                      <Images
                        className="mb-2 h-8 w-8 text-primary"
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-foreground">
                        Chọn nhiều ảnh cùng lúc (tối đa 10 ảnh)
                      </span>
                      <span className="mt-1 text-sm text-muted-foreground">
                        Hỗ trợ JPG, PNG, WEBP (tối đa 5 MB/ảnh) · Chụp rõ nét để AI nhận diện chuẩn nhất
                      </span>
                      <input
                        id="images-input"
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => handleAddImages(e.target.files)}
                      />
                    </label>

                    {imageFiles.length > 0 && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {imageFiles.map((file, idx) => (
                          <div
                            key={`${file.name}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs"
                          >
                            <span className="truncate font-medium">
                              {idx + 1}. {file.name}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setImageFiles((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                              aria-label={`Bỏ ảnh ${file.name}`}
                              className="rounded p-1 text-muted-foreground hover:bg-destructive-surface hover:text-destructive cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-2">
                      <Label htmlFor="img-count">Số câu hỏi (5–60)</Label>
                      <Input
                        id="img-count"
                        type="text"
                        inputMode="numeric"
                        value={imgCount}
                        onChange={(e) =>
                          setImgCount(e.target.value.replace(/\D/g, ""))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="img-diff">Độ khó</Label>
                      <Select
                        id="img-diff"
                        value={imgDifficulty}
                        onChange={(e) =>
                          setImgDifficulty(e.target.value as AiDifficulty)
                        }
                      >
                        <option value="Easy">Dễ</option>
                        <option value="Medium">Trung bình</option>
                        <option value="Hard">Khó</option>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="img-lang">Ngôn ngữ</Label>
                      <Select
                        id="img-lang"
                        value={imgLanguage}
                        onChange={(e) => setImgLanguage(e.target.value)}
                      >
                        {LANGUAGE_PRESETS.map((lang) => (
                          <option key={lang.value} value={lang.value}>
                            {lang.label}
                          </option>
                        ))}
                        <option value="__custom__">Ngôn ngữ khác...</option>
                      </Select>
                    </div>
                  </div>

                  {imgLanguage === "__custom__" && (
                    <div className="max-w-sm space-y-2">
                      <Label htmlFor="img-lang-custom">Nhập tên hoặc mã ngôn ngữ</Label>
                      <Input
                        id="img-lang-custom"
                        value={imgCustomLanguage}
                        onChange={(e) => setImgCustomLanguage(e.target.value)}
                        placeholder="VD: Tiếng Tây Ban Nha, Russian, Thai..."
                        maxLength={50}
                      />
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant="ai"
                    size="lg"
                    className="w-full sm:w-auto"
                    disabled={isGenerating}
                  >
                    {isGenerating ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>Tạo Quiz từ ảnh (dùng 1 lượt)</span>
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* MODE 4: Manual */}
          <TabsContent value="manual">
            <Card>
              <CardHeader>
                <CardTitle>Tự soạn bộ đề thủ công (Miễn phí, không trừ lượt AI)</CardTitle>
                <CardDescription>
                  Phù hợp khi giáo viên muốn tự nhập đề chuẩn xác từng chữ. Bạn
                  cũng có thể thêm hoặc sửa câu hỏi sau khi tạo.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateManual} className="space-y-5">
                  {manualQuestions.map((q, qIdx) => (
                    <div
                      key={qIdx}
                      className="space-y-3 rounded-xl border border-border bg-secondary/25 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="secondary" className="font-mono">
                          Câu {qIdx + 1}
                        </Badge>
                        {manualQuestions.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:bg-destructive-surface hover:text-destructive"
                            onClick={() =>
                              setManualQuestions((prev) =>
                                prev.filter((_, i) => i !== qIdx)
                              )
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Xóa câu</span>
                          </Button>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor={`mq-content-${qIdx}`}>Nội dung câu hỏi</Label>
                        <Textarea
                          id={`mq-content-${qIdx}`}
                          value={q.content}
                          onChange={(e) => {
                            const next = [...manualQuestions];
                            next[qIdx] = { ...q, content: e.target.value };
                            setManualQuestions(next);
                          }}
                          placeholder="Nhập câu hỏi..."
                          rows={2}
                        />
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-medium text-muted-foreground">
                            Bấm chữ cái để chọn 1 hoặc nhiều đáp án đúng (hỗ trợ 2–10 phương án A–J)
                          </span>
                          {q.options.length < 10 && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const next = [...manualQuestions];
                                next[qIdx] = {
                                  ...q,
                                  options: [...q.options, ""],
                                };
                                setManualQuestions(next);
                              }}
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Thêm đáp án</span>
                            </Button>
                          )}
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {q.options.map((opt, optIdx) => {
                            const isSelected = q.correctOptionIndices.includes(optIdx);
                            return (
                              <div key={optIdx} className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...manualQuestions];
                                    const cur = q.correctOptionIndices;
                                    let updated: number[];
                                    if (cur.includes(optIdx)) {
                                      updated =
                                        cur.length > 1
                                          ? cur.filter((x) => x !== optIdx)
                                          : cur;
                                    } else {
                                      updated = [...cur, optIdx].sort((a, b) => a - b);
                                    }
                                    next[qIdx] = {
                                      ...q,
                                      correctOptionIndices: updated,
                                    };
                                    setManualQuestions(next);
                                  }}
                                  aria-pressed={isSelected}
                                  title="Bấm để chọn/bỏ đáp án đúng"
                                  aria-label={`Chọn đáp án ${getOptionLetter(optIdx)} đúng`}
                                  className={cn(
                                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold cursor-pointer",
                                    isSelected
                                      ? "border-success bg-success text-success-foreground"
                                      : "border-input bg-card text-muted-foreground hover:border-primary"
                                  )}
                                >
                                  {getOptionLetter(optIdx)}
                                </button>
                                <Input
                                  value={opt}
                                  onChange={(e) => {
                                    const next = [...manualQuestions];
                                    const nextOpts = [...q.options];
                                    nextOpts[optIdx] = e.target.value;
                                    next[qIdx] = { ...q, options: nextOpts };
                                    setManualQuestions(next);
                                  }}
                                  placeholder={`Đáp án ${getOptionLetter(optIdx)}`}
                                />
                                {q.options.length > 2 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = [...manualQuestions];
                                      const nextOpts = q.options.filter(
                                        (_, i) => i !== optIdx
                                      );
                                      const remapped = q.correctOptionIndices
                                        .filter((i) => i !== optIdx)
                                        .map((i) => (i > optIdx ? i - 1 : i));
                                      next[qIdx] = {
                                        ...q,
                                        options: nextOpts,
                                        correctOptionIndices:
                                          remapped.length > 0 ? remapped : [0],
                                      };
                                      setManualQuestions(next);
                                    }}
                                    aria-label={`Xóa phương án ${getOptionLetter(optIdx)}`}
                                    className="rounded-md p-2 text-muted-foreground hover:bg-destructive-surface hover:text-destructive cursor-pointer"
                                  >
                                    <X className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <Input
                          value={q.explanation}
                          onChange={(e) => {
                            const next = [...manualQuestions];
                            next[qIdx] = { ...q, explanation: e.target.value };
                            setManualQuestions(next);
                          }}
                          placeholder="Giải thích đáp án (tuỳ chọn)"
                        />
                        <Input
                          value={q.sourceReference}
                          onChange={(e) => {
                            const next = [...manualQuestions];
                            next[qIdx] = { ...q, sourceReference: e.target.value };
                            setManualQuestions(next);
                          }}
                          placeholder="Nguồn / Số trang (VD: Trang 14)"
                        />
                      </div>
                    </div>
                  ))}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        setManualQuestions((prev) => [
                          ...prev,
                          createEmptyDraftQuestion(),
                        ])
                      }
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Thêm câu hỏi</span>
                    </Button>

                    <Button type="submit" size="lg" disabled={isGenerating}>
                      {isGenerating && (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      )}
                      <span>Lưu bộ đề thủ công</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
  );
}

export default function CreateQuizPage() {
  return (
    <PageShell variant="workspace">
      <React.Suspense
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-12 w-72" />
            <Skeleton className="h-72 w-full rounded-2xl" />
          </div>
        }
      >
        <CreateQuizStudioContent />
      </React.Suspense>
    </PageShell>
  );
}
