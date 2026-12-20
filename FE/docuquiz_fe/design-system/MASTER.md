# DocuQuiz Design System — MASTER

> **Single Source of Truth** cho toàn bộ giao diện **DocuQuiz** (SaaS AI chuyển đổi tài liệu PDF, DOCX, hình ảnh thành Quiz & Flashcard).
> Stack: **Next.js (App Router) + TypeScript + Tailwind CSS v4 + shadcn/ui (Radix UI) + Lucide Icons + `next-themes`**.
> Page-specific overrides (nếu phát sinh): lưu tại `design-system/pages/<page-name>.md`.

---

## 1. Triết lý Thiết kế & Định hướng Thị giác

- **Phong cách chủ đạo:** **Editorial AI-Native Study SaaS** — hiện đại, tối giản khung viền (minimal chrome), độ tương phản cao, tối ưu khả năng đọc tập trung trong thời gian dài khi làm Quiz và lật Flashcard.
- **Nguyên tắc cốt lõi:**
  1. **Nội dung học tập là trung tâm:** Bề mặt nền trung tính dịu mắt (Slate), loại bỏ trang trí thừa ở màn hình làm Quiz/Flashcard để giảm nhiễu thị giác.
  2. **AI có chủ đích, không phô trương:** Màu nhấn AI (Violet/Indigo) chỉ dùng cho CTA chính, trạng thái sinh câu hỏi bằng Gemini và badge tính năng AI; không lạm dụng gradient toàn màn hình.
  3. **Phản hồi học tập đa kênh (Accessible Feedback):** Trạng thái Đúng / Sai / Giải thích luôn kết hợp **Màu sắc + Icon SVG + Nhãn chữ**, không bao giờ chỉ dựa vào màu sắc.
  4. **Tuyệt đối không dùng Emoji làm Icon:** Toàn bộ icon sử dụng `lucide-react` (SVG sắc nét, đồng nhất stroke và màu sắc theo theme).
  5. **Light & Dark Mode bình đẳng:** Cả hai chế độ đều được tính toán đạt chuẩn tương phản tối thiểu **WCAG AA (≥ 4.5:1 cho chữ thường, ≥ 3:1 cho chữ lớn/UI)** và tránh nền đen tuyệt đối `#000000` gây chói chữ (halation).

---

## 2. Hệ thống Màu sắc (Color System)

### 2.1. Bảng màu Semantic — Light Mode & Dark Mode

| Token | Vai trò | Light Mode (Hex) | Dark Mode (Hex) | Contrast / Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `--background` | Nền trang chính | `#F8FAFC` | `#0B1120` | Slate dịu mắt cho đọc dài |
| `--foreground` | Chữ chính (tiêu đề, câu hỏi) | `#0F172A` | `#F1F5F9` | > 15:1 trên nền chính (AAA) |
| `--card` | Nền Card / Quiz / Flashcard | `#FFFFFF` | `#111827` | Nổi nhẹ so với nền trang |
| `--card-foreground` | Chữ trong Card | `#0F172A` | `#F1F5F9` | > 15:1 trên Card (AAA) |
| `--popover` | Dropdown, Dialog, Tooltip | `#FFFFFF` | `#1E293B` | Phân tầng rõ khi mở overlay |
| `--popover-foreground` | Chữ trong Popover | `#0F172A` | `#F1F5F9` | > 12:1 |
| `--primary` | Brand chính, CTA, Active | `#4F46E5` | `#818CF8` | Indigo 600 (Light) / Indigo 400 (Dark) |
| `--primary-foreground` | Chữ trên nền Primary | `#FFFFFF` | `#0B1120` | 6.3:1 (Light) / 7.5:1 (Dark) |
| `--secondary` | Nút phụ, chip, nền hover nhẹ | `#F1F5F9` | `#1E293B` | Trung tính sạch |
| `--secondary-foreground` | Chữ trên Secondary | `#0F172A` | `#E2E8F0` | > 11:1 |
| `--muted` | Nền vùng phụ, skeleton, tab rail | `#F1F5F9` | `#1E293B` | Không gây nhiễu nội dung chính |
| `--muted-foreground` | Chữ mô tả, metadata, timestamp | `#475569` | `#94A3B8` | ~6.6:1 (Light) / ~7.2:1 (Dark) |
| `--accent` | Hover item, highlight nhẹ | `#EEF2FF` | `#1E293B` | Indigo 50 (Light) / Slate 800 (Dark) |
| `--accent-foreground` | Chữ trên Accent | `#3730A3` | `#C7D2FE` | > 8:1 |
| `--border` | Viền card, divider | `#E2E8F0` | `#243044` | Mảnh 1px, phân tách gọn |
| `--input` | Viền ô nhập liệu | `#CBD5E1` | `#334155` | Rõ ràng hơn `--border` để dễ định vị |
| `--ring` | Vòng focus bàn phím | `#4F46E5` | `#818CF8` | Luôn hiển thị với `focus-visible` |

### 2.2. Màu Ngữ nghĩa Học tập & AI (Domain Tokens)

| Token | Vai trò trong DocuQuiz | Light Mode | Dark Mode |
| :--- | :--- | :--- | :--- |
| `--ai-accent` | Badge AI, nút Generate Gemini | `#7C3AED` (chữ `#FFFFFF`) | `#A78BFA` (chữ `#0B1120`) |
| `--ai-surface` | Nền thẻ gợi ý / AI Banner | `#F5F3FF` (chữ `#5B21B6`) | `#231B3D` (chữ `#DDD6FE`) |
| `--success` | Đáp án đúng, hoàn thành | `#059669` (chữ `#FFFFFF`) | `#34D399` (chữ `#052E16`) |
| `--success-surface` | Nền option đúng / banner đúng | `#ECFDF5` (chữ `#065F46`) | `#0D2F27` (chữ `#6EE7B7`) |
| `--destructive` | Đáp án sai, xóa, báo lỗi | `#DC2626` (chữ `#FFFFFF`) | `#F87171` (chữ `#1F0909`) |
| `--destructive-surface` | Nền option sai / alert lỗi | `#FEF2F2` (chữ `#991B1B`) | `#32171B` (chữ `#FCA5A5`) |
| `--warning` | Hết lượt Free, Credit, cảnh báo | `#D97706` (chữ `#FFFFFF`) | `#FBBF24` (chữ `#1C1304`) |
| `--warning-surface` | Nền thông báo quota/credit | `#FFFBEB` (chữ `#92400E`) | `#2E2212` (chữ `#FDE68A`) |
| `--info` | Hộp giải thích đáp án (Explanation) | `#0284C7` (chữ `#FFFFFF`) | `#38BDF8` (chữ `#082F49`) |
| `--info-surface` | Nền hộp giải thích | `#F0F9FF` (chữ `#075985`) | `#10273A` (chữ `#BAE6FD`) |

### 2.3. Quy chuẩn CSS Variables cho Tailwind CSS v4 + shadcn/ui (`src/app/globals.css`)

> Áp dụng chuẩn OKLCH của `shadcn/ui` cho Tailwind v4 kết hợp `@theme inline` và `next-themes` (`attribute="class"`). Tuyệt đối không hardcode mã màu hex rải rác trong component.

```css
@import "tailwindcss";

@custom-variant dark (&:is(.dark *));

:root {
  --radius: 0.625rem;

  --background: oklch(0.984 0.003 247.858);
  --foreground: oklch(0.208 0.042 265.755);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.208 0.042 265.755);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.208 0.042 265.755);

  --primary: oklch(0.511 0.262 276.966);
  --primary-foreground: oklch(1 0 0);
  --secondary: oklch(0.968 0.007 247.896);
  --secondary-foreground: oklch(0.208 0.042 265.755);
  --muted: oklch(0.968 0.007 247.896);
  --muted-foreground: oklch(0.446 0.043 257.281);
  --accent: oklch(0.962 0.018 272.314);
  --accent-foreground: oklch(0.398 0.195 277.366);

  --border: oklch(0.929 0.013 255.508);
  --input: oklch(0.869 0.022 252.894);
  --ring: oklch(0.511 0.262 276.966);

  /* Domain semantic tokens */
  --ai-accent: oklch(0.541 0.281 293.009);
  --ai-accent-foreground: oklch(1 0 0);
  --ai-surface: oklch(0.969 0.016 293.756);
  --ai-surface-foreground: oklch(0.432 0.232 292.759);

  --success: oklch(0.596 0.145 163.225);
  --success-foreground: oklch(1 0 0);
  --success-surface: oklch(0.979 0.021 166.113);
  --success-surface-foreground: oklch(0.432 0.095 166.913);

  --destructive: oklch(0.577 0.245 27.325);
  --destructive-foreground: oklch(1 0 0);
  --destructive-surface: oklch(0.971 0.013 17.38);
  --destructive-surface-foreground: oklch(0.444 0.177 26.899);

  --warning: oklch(0.666 0.179 58.318);
  --warning-foreground: oklch(1 0 0);
  --warning-surface: oklch(0.987 0.022 95.277);
  --warning-surface-foreground: oklch(0.473 0.137 46.201);

  --info: oklch(0.588 0.158 241.966);
  --info-foreground: oklch(1 0 0);
  --info-surface: oklch(0.977 0.013 236.62);
  --info-surface-foreground: oklch(0.443 0.11 240.79);
}

.dark {
  --background: oklch(0.165 0.025 264.0);
  --foreground: oklch(0.968 0.007 247.896);
  --card: oklch(0.21 0.034 264.665);
  --card-foreground: oklch(0.968 0.007 247.896);
  --popover: oklch(0.279 0.041 260.031);
  --popover-foreground: oklch(0.968 0.007 247.896);

  --primary: oklch(0.673 0.182 276.935);
  --primary-foreground: oklch(0.165 0.025 264.0);
  --secondary: oklch(0.279 0.041 260.031);
  --secondary-foreground: oklch(0.929 0.013 255.508);
  --muted: oklch(0.279 0.041 260.031);
  --muted-foreground: oklch(0.704 0.04 256.788);
  --accent: oklch(0.279 0.041 260.031);
  --accent-foreground: oklch(0.87 0.065 274.039);

  --border: oklch(0.305 0.036 260.0);
  --input: oklch(0.372 0.044 257.287);
  --ring: oklch(0.673 0.182 276.935);

  /* Domain semantic tokens (Dark) */
  --ai-accent: oklch(0.702 0.183 293.541);
  --ai-accent-foreground: oklch(0.165 0.025 264.0);
  --ai-surface: oklch(0.24 0.075 292.0);
  --ai-surface-foreground: oklch(0.894 0.057 293.283);

  --success: oklch(0.765 0.177 163.223);
  --success-foreground: oklch(0.21 0.05 162.0);
  --success-surface: oklch(0.275 0.065 165.0);
  --success-surface-foreground: oklch(0.845 0.143 164.978);

  --destructive: oklch(0.704 0.191 22.216);
  --destructive-foreground: oklch(0.19 0.05 24.0);
  --destructive-surface: oklch(0.26 0.07 20.0);
  --destructive-surface-foreground: oklch(0.808 0.114 19.571);

  --warning: oklch(0.828 0.189 84.429);
  --warning-foreground: oklch(0.22 0.05 60.0);
  --warning-surface: oklch(0.27 0.06 68.0);
  --warning-surface-foreground: oklch(0.924 0.12 95.746);

  --info: oklch(0.746 0.16 232.661);
  --info-foreground: oklch(0.21 0.05 240.0);
  --info-surface: oklch(0.25 0.06 238.0);
  --info-surface-foreground: oklch(0.901 0.058 230.902);
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);

  --color-ai: var(--ai-accent);
  --color-ai-foreground: var(--ai-accent-foreground);
  --color-ai-surface: var(--ai-surface);
  --color-ai-surface-foreground: var(--ai-surface-foreground);

  --color-success: var(--success);
  --color-success-foreground: var(--success-foreground);
  --color-success-surface: var(--success-surface);
  --color-success-surface-foreground: var(--success-surface-foreground);

  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-destructive-surface: var(--destructive-surface);
  --color-destructive-surface-foreground: var(--destructive-surface-foreground);

  --color-warning: var(--warning);
  --color-warning-foreground: var(--warning-foreground);
  --color-warning-surface: var(--warning-surface);
  --color-warning-surface-foreground: var(--warning-surface-foreground);

  --color-info: var(--info);
  --color-info-foreground: var(--info-foreground);
  --color-info-surface: var(--info-surface);
  --color-info-surface-foreground: var(--info-surface-foreground);

  --font-sans: var(--font-plus-jakarta-sans), ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, monospace;

  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
}
```

---

## 3. Typography (Tối ưu đọc tiếng Việt & nội dung học thuật)

### 3.1. Font Family (`next/font/google`)
- **Primary Sans (Heading + Body + UI):** `Plus Jakarta Sans` (`weights: ["400", "500", "600", "700"]`, `subsets: ["latin", "vietnamese"]`) — hỗ trợ đầy đủ dấu tiếng Việt mượt mà, độ mở nét (aperture) rộng, cực kỳ dễ đọc ở cỡ chữ 15px–18px.
- **Monospace (Code, phím tắt, mã đơn hàng, share slug):** `JetBrains Mono` (`weights: ["400", "500", "600"]`, `subsets: ["latin", "vietnamese"]`).

### 3.2. Type Scale & Reading Rules

| Vai trò | Tailwind Classes | Cỡ chữ / Line-height | Quy tắc sử dụng |
| :--- | :--- | :--- | :--- |
| Display / Hero | `text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-balance` | 30–48px / 1.15 | Landing page, hero section |
| Page Title (H1) | `text-2xl sm:text-3xl font-bold tracking-tight` | 24–30px / 1.25 | Tiêu đề trang (My Decks, Explore, Create) |
| Section Title (H2) | `text-lg sm:text-xl font-semibold tracking-tight` | 18–20px / 1.35 | Tên nhóm nội dung, tiêu đề modal |
| Card Title (H3) | `text-base font-semibold leading-snug` | 16px / 1.4 | Tên bộ đề (Deck Title), tên gói Credit |
| **Quiz Question Stem** | `text-lg sm:text-xl font-medium leading-relaxed` | 18–20px / 1.6 | Nội dung câu hỏi trắc nghiệm (`max-w-[65ch]`) |
| **Quiz Option & Explanation** | `text-base leading-relaxed` | 16px / 1.625 | Đáp án A/B/C/D và hộp giải thích |
| Body / UI Default | `text-sm sm:text-base leading-6` | 14–16px / 1.5 | Văn bản giao diện, mô tả bộ đề |
| Metadata / Caption | `text-xs font-medium text-muted-foreground` | 12px / 1.4 | Số câu hỏi, ngày tạo, badge phụ (không nhỏ hơn 12px) |
| Numeric / Counter | `font-mono tabular-nums` | Tùy ngữ cảnh | Bộ đếm `08 / 20`, quota `3/5`, giá tiền VND, timer |

- **Độ rộng dòng đọc tối ưu:** Giới hạn `max-w-[65ch]` (`~700px`) cho đề câu hỏi, giải thích đáp án và mặt sau Flashcard để mắt không bị mỏi khi quét ngang.
- **Tránh từ mồ côi trên tiêu đề:** Luôn gắn `text-balance` cho tiêu đề `h1`, `h2`.

---

## 4. Layout, Spacing & Responsive Grid

### 4.1. Thang Spacing & Border Radius
- **Base unit:** `4px` (`space-1` = 4px, `space-2` = 8px, `space-4` = 16px, `space-6` = 24px, `space-8` = 32px).
- **Card padding:** `p-5` hoặc `p-6` (desktop), `p-4` (mobile).
- **Section gap:** `space-y-6` (trong dashboard), `py-16 lg:py-24` (landing page).
- **Radius chuẩn:**
  - Button / Input / Select: `rounded-md` (`8px`)
  - Card / Quiz Option / Callout: `rounded-lg` (`10px`) hoặc `rounded-xl` (`14px`) cho Flashcard & Upload Dropzone
  - Badge / Quota Pill / Tag: `rounded-full`

### 4.2. Elevation (Đổ bóng nhẹ, ưu tiên border sắc nét)
- Light mode: `border border-border bg-card shadow-xs`, hover card tương tác dùng `hover:border-primary/40 hover:shadow-sm`.
- Dark mode: Hạn chế drop-shadow; phân tầng bằng độ sáng nền (`#0B1120` → `#111827` → `#1E293B`) kết hợp `border-border`.

### 4.3. Layout Containers theo Ngữ cảnh
- **Landing / Marketing:** `max-w-6xl mx-auto px-4 sm:px-6 lg:px-8`
- **App Workspace (Dashboard / My Decks / Explore / Credits):**
  - Desktop (`≥ 1024px`): Sidebar trái cố định `w-64` (có thể thu gọn `w-16`) + Topbar cao `h-14` (chứa Breadcrumb/Search, Quota Pill, Theme Toggle, User Menu) + Main content `max-w-6xl mx-auto px-6 py-6`.
  - Mobile (`< 1024px`): Topbar sticky + Sheet Navigation Drawer mở từ nút menu (`min-w-11 min-h-11`).
- **Focus Study Mode (Làm Quiz / Lật Flashcard):**
  - Ẩn sidebar; thanh header tối giản (Nút thoát có xác nhận, tiêu đề Deck, thanh tiến độ tuyến tính, nút đổi theme).
  - Khung nội dung căn giữa `max-w-3xl mx-auto px-4 py-6 sm:py-10`.

### 4.4. Breakpoints Kiểm thử Bắt buộc
- Mobile: `375px` | Tablet: `768px` | Laptop: `1024px` | Desktop: `1440px`
- Không xuất hiện thanh cuộn ngang (`overflow-x-hidden` không được dùng để che lỗi tràn layout — phải sửa flex/grid bằng `min-w-0` và `truncate`/`break-words`).

---

## 5. Hệ thống Icon (Lucide React — Cấm Emoji)

- **Thư viện duy nhất:** `lucide-react`.
- **Kích thước chuẩn:**
  - Trong Button / Badge / Metadata: `h-4 w-4` (`16px`)
  - Trong Sidebar / Navigation / Header Action: `h-5 w-5` (`20px`)
  - Trong Empty State / Feature Card / Dropzone: `h-6 w-6` hoặc `h-8 w-8` (`24–32px`)
- **Accessibility cho Icon:**
  - Icon trang trí đi kèm text: gắn `aria-hidden="true"`.
  - Nút chỉ có icon (Theme toggle, Close modal, Delete): bắt buộc có `aria-label` rõ ràng hoặc `<span className="sr-only">...</span>`.

### Bảng ánh xạ Icon chuẩn cho DocuQuiz

| Khái niệm / Tính năng | Lucide Icon | Khái niệm / Tính năng | Lucide Icon |
| :--- | :--- | :--- | :--- |
| Tạo bằng AI / Gemini | `Sparkles` | Nhập tay (Manual) | `PenSquare` |
| Tài liệu PDF / DOCX có đáp án | `FileCheck2` | Tài liệu thô + Mục lục (TOC) | `ListTree` |
| Upload ảnh (Image-to-Quiz) | `Images` | Kéo thả file (Upload) | `UploadCloud` |
| Bộ đề (Deck) | `BookOpen` | Chế độ Quiz | `ListChecks` |
| Chế độ Flashcard | `Layers` | Khám phá (Explore) | `Compass` |
| Đáp án đúng | `CheckCircle2` | Đáp án sai | `XCircle` |
| Giải thích (Explanation) | `Lightbulb` | Quota Free / Credit | `Zap` / `Coins` |
| Công khai (Public) | `Globe` | Riêng tư (Private) | `Lock` |
| Chia sẻ liên kết | `Share2` / `Copy` | Đánh giá sao (Rating) | `Star` |
| Báo cáo vi phạm | `Flag` | Quản trị (Admin) | `ShieldCheck` |
| Đổi giao diện Sáng / Tối | `Sun` / `Moon` | Đang xử lý (Loading) | `Loader2` (`animate-spin`) |

---

## 6. Quy chuẩn Component & Mẫu Tương tác Đặc thù DocuQuiz

### 6.1. Danh mục shadcn/ui chuẩn
Ưu tiên cài và tùy biến theo token tại `src/components/ui/`:
- **Cơ bản:** `button`, `card`, `input`, `textarea`, `label`, `badge`, `separator`, `skeleton`, `progress`.
- **Điều hướng & Overlay:** `dialog`, `sheet`, `dropdown-menu`, `tabs`, `tooltip`, `popover`, `sonner` (toast).
- **Form & Dữ liệu:** `select`, `checkbox`, `switch`, `radio-group`, `table`, `alert`.

### 6.2. Nút bấm & Form
- Mọi phần tử bấm được bắt buộc có `cursor-pointer` và vùng chạm tối thiểu `44×44px` trên mobile (`min-h-11` cho nút chính / option).
- **Không khóa (pre-disable) nút Submit trước khi người dùng bấm:** Giữ nút Submit ở trạng thái bấm được để hiển thị lỗi validation gần từng field khi người dùng gửi thiếu dữ liệu; chỉ `disabled` + hiển thị `Loader2` khi request đang chạy (`isSubmitting`).
- Luôn có nhãn `<Label>` hiển thị rõ ràng bên trên ô input (không chỉ dùng `placeholder` làm nhãn).
- Lỗi API dạng `ApiErrorResponse.errors` (field-level dictionary từ BE) phải map hiển thị ngay dưới từng input tương ứng kèm `aria-invalid="true"`.

### 6.3. Bộ 4 chế độ Tạo Quiz & AI Progress
- **Chuyển chế độ:** Dùng `Tabs` hoặc 4 Mode Cards gọn gàng (`Manual`, `DocWithKey`, `RawDoc`, `Images`), hiển thị rõ hạn mức file (`PDF/DOCX ≤ 25MB`, `Tối đa 10 ảnh/lượt`).
- **Hiển thị Quota trước khi gọi AI:** Đặt badge rõ ràng (`Còn X/5 lượt miễn phí hôm nay · Y Credit`) ngay cạnh nút Tạo bằng AI. Khi `totalAvailable === 0`, hiện thông báo rõ ràng kèm CTA điều hướng sang trang nạp Credit.
- **Trạng thái AI đang sinh câu hỏi:** Không để màn hình đứng im. Hiển thị panel trạng thái theo bước (Ví dụ: *Đang đọc tài liệu → Đang trích xuất nội dung → AI đang tạo câu hỏi...*) kèm Skeleton preview và nút Hủy (`AbortController`).

### 6.4. Giao diện Làm Quiz (Quiz Player)
- **Thẻ câu hỏi:** `bg-card border border-border rounded-xl p-6 sm:p-8`.
- **4 Đáp án (A, B, C, D):**
  - Dạng button rộng toàn chiều ngang (`w-full text-left min-h-12 px-4 py-3 rounded-lg border transition-colors`).
  - Có nhãn chữ cái `A / B / C / D` trong ô vuông nhỏ cố định ở đầu dòng.
  - Trạng thái:
    - Chưa chọn: `border-border hover:border-primary/60 hover:bg-accent/50`
    - Đang chọn: `border-primary bg-accent text-accent-foreground ring-1 ring-primary`
    - Đúng: `border-success bg-success-surface text-success-surface-foreground` + icon `CheckCircle2`
    - Sai: `border-destructive bg-destructive-surface text-destructive-surface-foreground` + icon `XCircle`
- **Hộp Giải thích (`Explanation`):** `rounded-lg border border-info/30 bg-info-surface p-4 text-info-surface-foreground` kèm icon `Lightbulb`.
- **Phím tắt hỗ trợ học nhanh:** `1`–`4` chọn đáp án, `Enter` xác nhận / câu tiếp, `←` / `→` chuyển câu (chỉ kích hoạt khi focus không nằm trong input/textarea).

### 6.5. Giao diện Lật Flashcard
- Thẻ lớn căn giữa (`min-h-[300px] sm:min-h-[360px]`), mặt trước là Câu hỏi / Khái niệm, mặt sau là Đáp án đúng + Giải thích ngắn gọn.
- Hiệu ứng lật 3D mượt (`duration-300 ease-out`) sử dụng `transform` (GPU-accelerated). Khi bật `prefers-reduced-motion: reduce`, chuyển sang hiệu ứng crossfade tức thì (`opacity`, không xoay 3D).
- Phím tắt: `Space` để lật thẻ, `←` / `→` để chuyển thẻ trước/sau.

---

## 7. Chuyển động (Motion) & Khả năng Tiếp cận (Accessibility)

- **Timing chuẩn:**
  - Hover / Focus / Toggle nhỏ: `150ms ease-out`
  - Mở Modal / Sheet / Dropdown / Flip Flashcard: `200–300ms ease-out` (đóng nhanh hơn mở: `150ms`)
- **Chỉ animate thuộc tính GPU:** `transform` và `opacity`. Không animate `width`, `height`, `top`, `left`.
- **Tôn trọng `prefers-reduced-motion`:** Tắt hoặc tối giản toàn bộ animation/transition khi người dùng bật Reduce Motion trên hệ điều hành.
- **Focus Ring:** Không bao giờ xóa outline mà không có thay thế. Dùng chuẩn `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`.
- **Skip Link:** Cung cấp liên kết "Bỏ qua tới nội dung chính" ẩn bằng `sr-only focus:not-sr-only` ở đầu trang.

---

## 8. Pre-Delivery Checklist (Kiểm tra trước khi hoàn thiện từng màn hình)

- [ ] Không có bất kỳ Emoji nào được dùng làm icon (100% `lucide-react` SVG).
- [ ] Tất cả màu sắc đi qua semantic CSS variables (`bg-card`, `text-foreground`, `bg-success-surface`...), không hardcode hex trong component.
- [ ] Kiểm tra kỹ cả **Light Mode** và **Dark Mode**: chữ thường đạt tương phản ≥ 4.5:1, viền card và input rõ ràng.
- [ ] Mọi nút bấm, thẻ bấm được đều có `cursor-pointer`, hover mượt `150–200ms` và `focus-visible` rõ nét.
- [ ] Nút chỉ chứa icon có `aria-label` hoặc `sr-only`.
- [ ] Đủ 4 trạng thái UI cho mọi dữ liệu từ API: **Loading (Skeleton)**, **Empty State**, **Error State (kèm nút thử lại)** và **Success**.
- [ ] Responsive sạch ở `375px`, `768px`, `1024px`, `1440px`, không vỡ layout hay tràn ngang.
- [ ] Tôn trọng `prefers-reduced-motion` (đặc biệt ở Flashcard flip và AI loading indicator).
