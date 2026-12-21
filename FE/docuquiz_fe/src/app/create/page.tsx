"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Coins,
  FileCheck2,
  FileText,
  Globe,
  Images,
  ListTree,
  Loader2,
  Lock,
  PenSquare,
  Plus,
  RefreshCw,
  SlidersHorizontal,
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

const DIFFICULTY_OPTIONS: {
  value: AiDifficulty;
  label: string;
  hint: string;
}[] = [
  { value: "Easy", label: "Dễ", hint: "Nhận biết & nhớ" },
  { value: "Medium", label: "Trung bình", hint: "Hiểu & vận dụng" },
  { value: "Hard", label: "Khó", hint: "Phân tích sâu" },
];

const DOC_COUNT_PRESETS = ["10", "20", "40", "60", "100"] as const;
const IMG_COUNT_PRESETS = ["10", "20", "40", "60"] as const;

const VALID_MODES = ["raw-doc", "doc-key", "images", "manual"] as const;
type StudioMode = (typeof VALID_MODES)[number];

const STUDIO_MODES: {
  id: StudioMode;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  tag: string;
  accentClass: string;
}[] = [
  {
    id: "raw-doc",
    icon: ListTree,
    title: "Giáo trình thô",
    subtitle: "Quét mục lục & chọn chương",
    tag: "PDF / DOCX / Scan",
    accentClass: "bg-primary/12 text-primary",
  },
  {
    id: "doc-key",
    icon: FileCheck2,
    title: "Có sẵn đáp án",
    subtitle: "Trích xuất đề cương thành Quiz",
    tag: "Tối đa 100 câu",
    accentClass: "bg-success-surface text-success-surface-foreground",
  },
  {
    id: "images",
    icon: Images,
    title: "Từ hình ảnh",
    subtitle: "Chụp trang sách, đề cương, slide",
    tag: "Tối đa 10 ảnh",
    accentClass: "bg-ai-surface text-ai-surface-foreground",
  },
  {
    id: "manual",
    icon: PenSquare,
    title: "Tự soạn tay",
    subtitle: "Nhập câu hỏi & nhiều đáp án đúng",
    tag: "Miễn phí",
    accentClass: "bg-info-surface text-info-surface-foreground",
  },
];

interface DeckMetaState {
  title: string;
  description: string;
  sourceDocName: string;
  isPublic: boolean;
  titleAutoFilled: boolean;
  sourceAutoFilled: boolean;
}

const createEmptyMeta = (): DeckMetaState => ({
  title: "",
  description: "",
  sourceDocName: "",
  isPublic: false,
  titleAutoFilled: false,
  sourceAutoFilled: false,
});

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

  // Isolated metadata per creation mode (prevents cross-mode title/source leakage)
  const [metaByMode, setMetaByMode] = React.useState<
    Record<StudioMode, DeckMetaState>
  >({
    "raw-doc": createEmptyMeta(),
    "doc-key": createEmptyMeta(),
    images: createEmptyMeta(),
    manual: createEmptyMeta(),
  });

  const activeMeta = metaByMode[activeMode];
  const title = activeMeta.title;
  const description = activeMeta.description;
  const sourceDocName = activeMeta.sourceDocName;
  const isPublic = activeMeta.isPublic;

  const setTitle = (value: string) =>
    setMetaByMode((prev) => ({
      ...prev,
      [activeMode]: {
        ...prev[activeMode],
        title: value,
        titleAutoFilled: false,
      },
    }));

  const setDescription = (value: string) =>
    setMetaByMode((prev) => ({
      ...prev,
      [activeMode]: { ...prev[activeMode], description: value },
    }));

  const setSourceDocName = (value: string) =>
    setMetaByMode((prev) => ({
      ...prev,
      [activeMode]: {
        ...prev[activeMode],
        sourceDocName: value,
        sourceAutoFilled: false,
      },
    }));

  const setIsPublic = (value: boolean) =>
    setMetaByMode((prev) => ({
      ...prev,
      [activeMode]: { ...prev[activeMode], isPublic: value },
    }));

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

  const autoFillMetaFromFile = (mode: StudioMode, file: File) => {
    const cleanName = file.name.replace(/\.[^.]+$/, "");
    setMetaByMode((prev) => {
      const cur = prev[mode];
      const shouldUpdateTitle = !cur.title.trim() || cur.titleAutoFilled;
      const shouldUpdateSource =
        !cur.sourceDocName.trim() || cur.sourceAutoFilled;
      return {
        ...prev,
        [mode]: {
          ...cur,
          title: shouldUpdateTitle ? cleanName : cur.title,
          titleAutoFilled: shouldUpdateTitle ? true : cur.titleAutoFilled,
          sourceDocName: shouldUpdateSource ? file.name : cur.sourceDocName,
          sourceAutoFilled: shouldUpdateSource ? true : cur.sourceAutoFilled,
        },
      };
    });
  };

  const clearAutoMeta = (mode: StudioMode) => {
    setMetaByMode((prev) => {
      const cur = prev[mode];
      return {
        ...prev,
        [mode]: {
          ...cur,
          title: cur.titleAutoFilled ? "" : cur.title,
          titleAutoFilled: false,
          sourceDocName: cur.sourceAutoFilled ? "" : cur.sourceDocName,
          sourceAutoFilled: false,
        },
      };
    });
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

  const handleSubmitStudio = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      toast.error("Vui lòng nhập tiêu đề bộ đề ở cột Cấu hình bên trái.");
      return;
    }

    if (activeMode === "raw-doc") {
      if (!rawFile) {
        toast.error("Vui lòng chọn file giáo trình PDF hoặc DOCX.");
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
      setProgressStage(
        "Đang trích xuất nội dung chương và chia batch cho AI tạo câu hỏi..."
      );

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
      return;
    }

    if (activeMode === "doc-key") {
      if (!keyFile) {
        toast.error("Vui lòng chọn file PDF hoặc DOCX có sẵn câu hỏi & đáp án.");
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
      return;
    }

    if (activeMode === "images") {
      if (imageFiles.length === 0) {
        toast.error("Vui lòng tải lên ít nhất 1 hình ảnh (tối đa 10 ảnh).");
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
      return;
    }

    // Manual mode
    const filledQuestions: QuestionUpsertRequest[] = [];
    for (let i = 0; i < manualQuestions.length; i++) {
      const q = manualQuestions[i];
      const hasAnyInput = q.content.trim() || q.options.some((o) => o.trim());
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
      router.push("/your-quiz");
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
        <Skeleton className="h-24 w-full rounded-2xl" />
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-96 rounded-2xl lg:col-span-4" />
          <Skeleton className="h-96 rounded-2xl lg:col-span-8" />
        </div>
      </div>
    );
  }

  const parsedStartPreview = Number.parseInt(startPage, 10);
  const parsedEndPreview = Number.parseInt(endPage, 10);
  const pageSpanCount =
    Number.isFinite(parsedStartPreview) &&
    Number.isFinite(parsedEndPreview) &&
    parsedEndPreview >= parsedStartPreview
      ? parsedEndPreview - parsedStartPreview + 1
      : null;

  const currentModeInfo =
    STUDIO_MODES.find((m) => m.id === activeMode) ?? STUDIO_MODES[0];

  const isDocKeyMode = activeMode === "doc-key";

  const summaryCard = (
    <Card className="border-primary/25 bg-gradient-to-b from-primary/6 via-card to-card">
      <CardContent className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[15px] font-bold text-foreground">
            Tóm tắt phiên tạo
          </p>
          <Badge variant={activeMode === "manual" ? "success" : "ai"}>
            {activeMode === "manual" ? "Miễn phí" : "Dùng 1 lượt AI"}
          </Badge>
        </div>

        <dl
          className={cn(
            "text-sm",
            isDocKeyMode
              ? "grid gap-3 sm:grid-cols-3 rounded-xl border border-border/70 bg-card/80 p-3.5"
              : "space-y-2"
          )}
        >
          <div
            className={cn(
              isDocKeyMode
                ? "space-y-1"
                : "flex items-center justify-between gap-2"
            )}
          >
            <dt className="text-muted-foreground">Chế độ</dt>
            <dd className="font-semibold text-foreground">
              {currentModeInfo.title}
            </dd>
          </div>

          {activeMode === "raw-doc" && (
            <>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Phạm vi trang</dt>
                <dd className="font-mono font-medium">
                  {startPage && endPage
                    ? `tr. ${startPage}–${endPage}`
                    : "Chưa nhập"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Số câu hỏi</dt>
                <dd className="font-mono font-medium">
                  {rawCount ? `${rawCount} câu` : "Chưa nhập"}
                </dd>
              </div>
            </>
          )}

          {activeMode === "doc-key" && (
            <div className="space-y-1">
              <dt className="text-muted-foreground">Số câu tối đa</dt>
              <dd className="font-mono font-semibold text-foreground">
                {maxQuestions ? `${maxQuestions} câu` : "Chưa nhập"}
              </dd>
            </div>
          )}

          {activeMode === "images" && (
            <>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Ảnh đã tải</dt>
                <dd className="font-mono font-medium">
                  {imageFiles.length} / 10 ảnh
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Số câu hỏi</dt>
                <dd className="font-mono font-medium">
                  {imgCount ? `${imgCount} câu` : "Chưa nhập"}
                </dd>
              </div>
            </>
          )}

          {activeMode === "manual" && (
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">Câu đang soạn</dt>
              <dd className="font-mono font-medium">
                {manualQuestions.length} câu
              </dd>
            </div>
          )}

          <div
            className={cn(
              isDocKeyMode
                ? "space-y-1"
                : "flex items-center justify-between gap-2 border-t border-border/70 pt-2"
            )}
          >
            <dt className="text-muted-foreground">Lượt AI còn lại</dt>
            <dd className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold">
              <span className="inline-flex items-center gap-1 text-primary">
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                {user.quota.dailyFreeRemaining}/{user.quota.dailyFreeLimit}
              </span>
              <span className="text-border">·</span>
              <span className="inline-flex items-center gap-1 text-warning-surface-foreground">
                <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                {user.quota.paidCredits}
              </span>
            </dd>
          </div>
        </dl>

        <Button
          type="submit"
          variant={activeMode === "manual" ? "default" : "ai"}
          size="lg"
          className="w-full shadow-md shadow-primary/20"
          disabled={isGenerating}
        >
          {isGenerating ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          )}
          <span>
            {isGenerating
              ? "Đang xử lý..."
              : activeMode === "manual"
                ? "Lưu bộ đề thủ công"
                : activeMode === "doc-key"
                  ? "Trích xuất bộ đề AI"
                  : "Tạo Quiz bằng AI"}
          </span>
        </Button>
      </CardContent>
    </Card>
  );

  return (
    <form onSubmit={handleSubmitStudio} className="space-y-6">
      {/* Low quota warning */}
      {!hasQuota && activeMode !== "manual" && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning-surface px-5 py-4 text-sm text-warning-surface-foreground shadow-xs"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[15px]">
                Bạn đã dùng hết lượt tạo AI hôm nay
              </p>
              <p className="opacity-90">
                Chuyển sang chế độ Tự soạn tay (miễn phí) hoặc nạp thêm Credit
                để tiếp tục sinh Quiz bằng AI ngay.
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
        <Card className="border-primary/40 bg-gradient-to-r from-primary/10 via-card to-ai-surface/80">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="flex items-center gap-3.5 text-foreground">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[15px] font-semibold">
                  AI đang phân tích và tạo bộ câu hỏi...
                </p>
                <p className="text-sm text-muted-foreground">{progressStage}</p>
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

      {/* 4 Visual Mode Selector Tiles */}
      <section aria-label="Chọn chế độ tạo bộ đề" className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {STUDIO_MODES.map((m) => {
          const Icon = m.icon;
          const isSelected = activeMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveMode(m.id)}
              aria-pressed={isSelected}
              className={cn(
                "group relative flex flex-col items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isSelected
                  ? "border-primary bg-card ring-2 ring-primary/20 shadow-md"
                  : "border-border/90 bg-card/75 hover:border-primary/40 hover:bg-card hover:shadow-xs"
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl transition-transform group-hover:scale-105",
                    isSelected
                      ? "bg-gradient-to-br from-primary to-ai text-primary-foreground shadow-xs"
                      : m.accentClass
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-medium",
                    isSelected
                      ? "bg-primary/12 text-primary"
                      : "bg-secondary text-muted-foreground"
                  )}
                >
                  {m.tag}
                </span>
              </div>

              <div className="space-y-0.5">
                <p className="text-[15px] font-bold text-foreground">{m.title}</p>
                <p className="text-[13px] text-muted-foreground leading-snug">
                  {m.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Main 2-Column Studio Grid */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* RIGHT COLUMN on desktop (8 cols): Source Material & Generation Controls */}
        <div className="space-y-6 lg:order-2 lg:col-span-8">
          {/* MODE 1: Raw Doc + TOC */}
          {activeMode === "raw-doc" && (
            <>
              <Card>
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2">
                      <ListTree className="h-5 w-5 text-primary" aria-hidden="true" />
                      <span>1. Tải giáo trình &amp; Chọn chương ôn tập</span>
                    </CardTitle>
                    <Badge variant="outline">PDF · DOCX ≤ 30 MB</Badge>
                  </div>
                  <CardDescription>
                    Hỗ trợ cả PDF văn bản lẫn PDF bản scan (AI tự đọc ảnh). Tối
                    đa 200 trang mỗi lượt tạo.
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-5">
                  {!rawFile ? (
                    <label
                      htmlFor="raw-file-input"
                      className="studio-dot-grid group flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-input bg-secondary/35 px-6 py-10 text-center transition-all hover:border-primary/60 hover:bg-primary/5 cursor-pointer"
                    >
                      <span className="mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-card text-primary shadow-sm ring-1 ring-border transition-transform group-hover:-translate-y-0.5">
                        <UploadCloud className="h-7 w-7" aria-hidden="true" />
                      </span>
                      <span className="text-base font-semibold text-foreground">
                        Kéo thả hoặc bấm để chọn tệp PDF / DOCX
                      </span>
                      <span className="mt-1.5 text-sm text-muted-foreground">
                        File chỉ xử lý tạm trên RAM để sinh câu hỏi, không lưu bản gốc
                      </span>
                      <div className="mt-4 flex flex-wrap justify-center gap-2">
                        <Badge variant="secondary">PDF văn bản</Badge>
                        <Badge variant="ai">PDF bản scan (OCR)</Badge>
                        <Badge variant="secondary">Word .DOCX</Badge>
                      </div>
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
                          if (file) autoFillMetaFromFile("raw-doc", file);
                        }}
                      />
                    </label>
                  ) : (
                    <div className="rounded-2xl border border-primary/25 bg-gradient-to-r from-primary/6 via-card to-card p-4 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                            <FileText className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-semibold text-foreground">
                              {rawFile.name}
                            </p>
                            <p className="text-xs text-muted-foreground font-mono">
                              {(rawFile.size / 1024 / 1024).toFixed(2)} MB · Sẵn sàng quét
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <label
                            htmlFor="raw-file-replace"
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-sm font-medium text-foreground hover:bg-accent cursor-pointer transition-colors"
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Đổi file</span>
                            <input
                              id="raw-file-replace"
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
                                if (file) {
                                  setRawFile(file);
                                  setTocResult(null);
                                  autoFillMetaFromFile("raw-doc", file);
                                }
                              }}
                            />
                          </label>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 text-muted-foreground hover:text-destructive"
                            onClick={() => {
                              setRawFile(null);
                              setTocResult(null);
                              clearAutoMeta("raw-doc");
                            }}
                            aria-label="Gỡ tệp đã chọn"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 border-t border-border/70 pt-3.5">
                        <Button
                          type="button"
                          variant={tocResult ? "outline" : "default"}
                          size="sm"
                          onClick={handleScanToc}
                          disabled={isScanningToc || isGenerating}
                        >
                          {isScanningToc ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <ListTree className="h-4 w-4" aria-hidden="true" />
                          )}
                          <span>
                            {isScanningToc
                              ? "Đang quét mục lục..."
                              : tocResult
                                ? "Quét lại mục lục"
                                : "Quét mục lục tự động"}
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
                                tocResult.documentKind === "TextBased"
                                  ? "secondary"
                                  : "ai"
                              }
                            >
                              {getDocumentKindLabel(tocResult.documentKind)}
                            </Badge>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Interactive TOC Explorer */}
                  {tocResult && tocResult.chapters.length > 0 && (
                    <div className="rounded-2xl border border-border bg-secondary/35 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-foreground">
                          Mục lục phát hiện — bấm để chọn nhanh chương hoặc mục con
                        </p>
                        {pageSpanCount !== null && (
                          <Badge
                            variant={
                              pageSpanCount > MAX_RAW_DOC_PAGE_SPAN
                                ? "destructive"
                                : "default"
                            }
                            className="font-mono"
                          >
                            Đang chọn: {pageSpanCount} / {MAX_RAW_DOC_PAGE_SPAN} trang
                          </Badge>
                        )}
                      </div>

                      <div className="studio-scroll max-h-72 space-y-2 overflow-y-auto pr-1.5">
                        {tocResult.chapters.map((ch, idx) => {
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
                              className={cn(
                                "rounded-xl border bg-card p-2 transition-colors",
                                chapterSelected
                                  ? "border-primary/50 ring-1 ring-primary/15"
                                  : "border-border/80"
                              )}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setStartPage(String(ch.startPage));
                                  setEndPage(String(chapterEnd));
                                }}
                                className={cn(
                                  "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors cursor-pointer",
                                  chapterSelected
                                    ? "bg-primary/10 text-primary font-semibold"
                                    : "text-foreground hover:bg-secondary/70 font-medium"
                                )}
                              >
                                <span className="flex min-w-0 items-center gap-2.5">
                                  <span
                                    className={cn(
                                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold",
                                      chapterSelected
                                        ? "bg-primary text-primary-foreground"
                                        : "bg-secondary text-muted-foreground"
                                    )}
                                  >
                                    {chapterSelected ? (
                                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                    ) : (
                                      idx + 1
                                    )}
                                  </span>
                                  <span className="truncate">{ch.title}</span>
                                </span>
                                <span className="shrink-0 rounded-md bg-secondary/80 px-2 py-0.5 font-mono text-xs text-muted-foreground">
                                  tr. {ch.startPage}–{ch.endPage}
                                </span>
                              </button>

                              {ch.sections && ch.sections.length > 0 && (
                                <div className="mt-1.5 grid gap-1.5 pl-8 sm:grid-cols-2">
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
                                            : "border-border/70 bg-secondary/35 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                                        )}
                                      >
                                        <span className="truncate">{sec.title}</span>
                                        <span className="shrink-0 font-mono text-xs">
                                          {sec.startPage}–{sec.endPage}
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
                </CardContent>
              </Card>

              {/* Card 2: AI Parameters with Pill Controls */}
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2">
                    <SlidersHorizontal
                      className="h-5 w-5 text-primary"
                      aria-hidden="true"
                    />
                    <span>2. Tùy chỉnh phạm vi, số câu &amp; độ khó</span>
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-6">
                  {/* Page range + Question count */}
                  <div className="grid gap-4 sm:grid-cols-3">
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
                  </div>

                  {/* Quick-pick pills for Question Count */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground mr-1">
                      Chọn nhanh số câu:
                    </span>
                    {DOC_COUNT_PRESETS.map((preset) => {
                      const active = rawCount === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setRawCount(preset)}
                          className={cn(
                            "rounded-full border px-3.5 py-1 text-sm font-mono font-medium transition-colors cursor-pointer",
                            active
                              ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                              : "border-border bg-secondary/50 text-foreground hover:border-primary/50 hover:bg-accent"
                          )}
                        >
                          {preset} câu
                        </button>
                      );
                    })}
                  </div>

                  {/* Difficulty segmented cards */}
                  <div className="space-y-2.5">
                    <Label>Độ khó câu hỏi</Label>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      {DIFFICULTY_OPTIONS.map((opt) => {
                        const active = rawDifficulty === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setRawDifficulty(opt.value)}
                            className={cn(
                              "rounded-xl border px-3.5 py-3 text-left transition-all cursor-pointer",
                              active
                                ? "border-primary bg-primary/10 ring-1 ring-primary/25"
                                : "border-border bg-card hover:border-primary/40 hover:bg-secondary/40"
                            )}
                          >
                            <p
                              className={cn(
                                "text-sm font-semibold",
                                active ? "text-primary" : "text-foreground"
                              )}
                            >
                              {opt.label}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {opt.hint}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Language */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="raw-lang">Ngôn ngữ bộ câu hỏi</Label>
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

                    {rawLanguage === "__custom__" && (
                      <div className="space-y-2">
                        <Label htmlFor="raw-lang-custom">
                          Nhập tên hoặc mã ngôn ngữ
                        </Label>
                        <Input
                          id="raw-lang-custom"
                          value={rawCustomLanguage}
                          onChange={(e) => setRawCustomLanguage(e.target.value)}
                          placeholder="VD: Tiếng Tây Ban Nha, Thai..."
                          maxLength={50}
                        />
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {/* MODE 2: Doc with Key */}
          {activeMode === "doc-key" && (
            <Card>
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <FileCheck2 className="h-5 w-5 text-success" aria-hidden="true" />
                    <span>Trích xuất từ tài liệu có sẵn đáp án</span>
                  </CardTitle>
                  <Badge variant="outline">PDF · DOCX ≤ 30 MB</Badge>
                </div>
                <CardDescription>
                  Tải lên đề thi, ngân hàng câu hỏi đã đánh dấu đáp án — AI giữ
                  đúng nội dung gốc và bổ sung giải thích chi tiết.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-6">
                {!keyFile ? (
                  <label
                    htmlFor="key-file-input"
                    className="studio-dot-grid group flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-input bg-secondary/35 px-6 py-10 text-center transition-all hover:border-primary/60 hover:bg-primary/5 cursor-pointer"
                  >
                    <span className="mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-card text-primary shadow-sm ring-1 ring-border">
                      <FileText className="h-7 w-7" aria-hidden="true" />
                    </span>
                    <span className="text-base font-semibold text-foreground">
                      Chọn file PDF / DOCX có sẵn câu hỏi &amp; đáp án
                    </span>
                    <span className="mt-1.5 text-sm text-muted-foreground">
                      Hỗ trợ cả bản văn bản lẫn bản scan ≤ 30 MB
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
                        if (file) autoFillMetaFromFile("doc-key", file);
                      }}
                    />
                  </label>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-success-surface text-success-surface-foreground">
                        <FileCheck2 className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-semibold">
                          {keyFile.name}
                        </p>
                        <p className="text-xs text-muted-foreground font-mono">
                          {(keyFile.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setKeyFile(null);
                        clearAutoMeta("doc-key");
                      }}
                      aria-label="Gỡ file đã chọn"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="max-w-xs space-y-2">
                    <Label htmlFor="key-max-q">
                      Số câu trích xuất tối đa (5–100)
                    </Label>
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
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground mr-1">
                      Chọn nhanh:
                    </span>
                    {DOC_COUNT_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setMaxQuestions(preset)}
                        className={cn(
                          "rounded-full border px-3.5 py-1 text-sm font-mono font-medium transition-colors cursor-pointer",
                          maxQuestions === preset
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-secondary/50 text-foreground hover:border-primary/50"
                        )}
                      >
                        {preset} câu
                      </button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* MODE 3: Images */}
          {activeMode === "images" && (
            <Card>
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <Images className="h-5 w-5 text-ai" aria-hidden="true" />
                    <span>Tạo Quiz từ ảnh chụp đề cương / trang sách</span>
                  </CardTitle>
                  <Badge variant="ai" className="font-mono">
                    {imageFiles.length} / 10 ảnh
                  </Badge>
                </div>
                <CardDescription>
                  Tải lên 1–10 ảnh rõ nét (JPG, PNG, WEBP ≤ 5 MB/ảnh). AI tự đọc
                  chữ trên ảnh để tạo bộ trắc nghiệm.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-6">
                <label
                  htmlFor="images-input"
                  className="studio-dot-grid group flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-input bg-secondary/35 px-6 py-9 text-center transition-all hover:border-primary/60 hover:bg-primary/5 cursor-pointer"
                >
                  <span className="mb-3 flex h-13 w-13 items-center justify-center rounded-2xl bg-card text-ai shadow-sm ring-1 ring-border">
                    <Images className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="text-base font-semibold text-foreground">
                    Chọn nhiều ảnh cùng lúc (tối đa 10 ảnh)
                  </span>
                  <span className="mt-1 text-sm text-muted-foreground">
                    JPG, PNG, WEBP · Tối đa 5 MB mỗi ảnh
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
                        className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/35 px-3.5 py-2.5 text-sm"
                      >
                        <span className="truncate font-medium">
                          <span className="mr-1.5 font-mono text-xs text-primary">
                            #{idx + 1}
                          </span>
                          {file.name}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setImageFiles((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          aria-label={`Bỏ ảnh ${file.name}`}
                          className="rounded-md p-1 text-muted-foreground hover:bg-destructive-surface hover:text-destructive cursor-pointer"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-3">
                  <div className="max-w-xs space-y-2">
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
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground mr-1">
                      Chọn nhanh:
                    </span>
                    {IMG_COUNT_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setImgCount(preset)}
                        className={cn(
                          "rounded-full border px-3.5 py-1 text-sm font-mono font-medium transition-colors cursor-pointer",
                          imgCount === preset
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-secondary/50 text-foreground hover:border-primary/50"
                        )}
                      >
                        {preset} câu
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <Label>Độ khó</Label>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {DIFFICULTY_OPTIONS.map((opt) => {
                      const active = imgDifficulty === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setImgDifficulty(opt.value)}
                          className={cn(
                            "rounded-xl border px-3.5 py-3 text-left transition-all cursor-pointer",
                            active
                              ? "border-primary bg-primary/10 ring-1 ring-primary/25"
                              : "border-border bg-card hover:border-primary/40"
                          )}
                        >
                          <p
                            className={cn(
                              "text-sm font-semibold",
                              active ? "text-primary" : "text-foreground"
                            )}
                          >
                            {opt.label}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {opt.hint}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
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

                  {imgLanguage === "__custom__" && (
                    <div className="space-y-2">
                      <Label htmlFor="img-lang-custom">
                        Nhập tên hoặc mã ngôn ngữ
                      </Label>
                      <Input
                        id="img-lang-custom"
                        value={imgCustomLanguage}
                        onChange={(e) => setImgCustomLanguage(e.target.value)}
                        placeholder="VD: Tiếng Tây Ban Nha, Thai..."
                        maxLength={50}
                      />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* MODE 4: Manual */}
          {activeMode === "manual" && (
            <Card>
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <PenSquare className="h-5 w-5 text-info" aria-hidden="true" />
                    <span>Soạn câu hỏi thủ công</span>
                  </CardTitle>
                  <Badge variant="success">Miễn phí · Không trừ lượt AI</Badge>
                </div>
                <CardDescription>
                  Hỗ trợ 2–10 phương án (A–J) và chọn 1 hoặc nhiều đáp án đúng.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                {manualQuestions.map((q, qIdx) => (
                  <div
                    key={qIdx}
                    className="space-y-3.5 rounded-2xl border border-border bg-secondary/25 p-4 sm:p-5"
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
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          <span>Xóa câu</span>
                        </Button>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor={`mq-content-${qIdx}`}>
                        Nội dung câu hỏi
                      </Label>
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
                          Bấm chữ cái để chọn 1 hoặc nhiều đáp án đúng (A–J)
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
                          const isSelected =
                            q.correctOptionIndices.includes(optIdx);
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
                                    updated = [...cur, optIdx].sort(
                                      (a, b) => a - b
                                    );
                                  }
                                  next[qIdx] = {
                                    ...q,
                                    correctOptionIndices: updated,
                                  };
                                  setManualQuestions(next);
                                }}
                                aria-pressed={isSelected}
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
                  <span>Thêm câu hỏi mới</span>
                </Button>
              </CardContent>
            </Card>
          )}

          {/* For Doc-with-Key mode, place summary below upload card to keep both columns balanced */}
          {isDocKeyMode && summaryCard}
        </div>

        {/* LEFT STICKY COLUMN on desktop (4 cols): Deck Metadata & Live Launch Inspector */}
        <aside className="space-y-5 lg:order-1 lg:sticky lg:top-24 lg:col-span-4">
          <Card>
            <CardHeader className="pb-4">
              <CardTitle>Cấu hình bộ đề</CardTitle>
              <CardDescription>
                Thông tin hiển thị khi bạn ôn tập hoặc chia sẻ cho lớp học.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="deck-title">Tiêu đề bộ đề *</Label>
                <Input
                  id="deck-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Ôn tập Chương 3 — Tư tưởng HCM"
                  maxLength={255}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="deck-desc">Mô tả ngắn (tuỳ chọn)</Label>
                <Textarea
                  id="deck-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mục tiêu ôn tập, tên môn học hoặc lớp..."
                  rows={2}
                  maxLength={2000}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="deck-source-doc">Tên tài liệu nguồn</Label>
                <Input
                  id="deck-source-doc"
                  value={sourceDocName}
                  onChange={(e) => setSourceDocName(e.target.value)}
                  placeholder="Tự điền khi tải file lên..."
                  maxLength={255}
                />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 px-3.5 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {isPublic ? (
                    <Globe className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                  ) : (
                    <Lock
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <Label htmlFor="deck-public" className="text-sm">
                      {isPublic ? "Công khai trên Explore" : "Chỉ mình tôi"}
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {isPublic
                        ? "Cộng đồng có thể tìm & học"
                        : "Vẫn chia sẻ được qua link"}
                    </p>
                  </div>
                </div>
                <Switch
                  id="deck-public"
                  checked={isPublic}
                  onCheckedChange={setIsPublic}
                />
              </div>
            </CardContent>
          </Card>

          {!isDocKeyMode && summaryCard}
        </aside>
      </div>
    </form>
  );
}

export default function CreateQuizPage() {
  return (
    <PageShell variant="workspace">
      <React.Suspense
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-24 w-full rounded-2xl" />
            <div className="grid gap-6 lg:grid-cols-12">
              <Skeleton className="h-96 rounded-2xl lg:col-span-4" />
              <Skeleton className="h-96 rounded-2xl lg:col-span-8" />
            </div>
          </div>
        }
      >
        <CreateQuizStudioContent />
      </React.Suspense>
    </PageShell>
  );
}
