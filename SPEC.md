# DocuQuiz — Specification (SPEC.md)

## 1. Tổng quan dự án
**DocuQuiz** là ứng dụng web giúp sinh viên và người học biến tài liệu (PDF, DOCX, hình ảnh) thành bộ câu hỏi trắc nghiệm (Quiz) và thẻ ghi nhớ (Flashcard) bằng AI (Gemini API).

## 2. Tech Stack & Deployment
- **Backend:** C# (.NET 8/9 ASP.NET Core Web API) + Entity Framework Core (`Npgsql`).
- **Database:** PostgreSQL (quản lý local bằng pgAdmin 4, deploy trên Neon.tech / Supabase).
- **Frontend:** Next.js (App Router, TypeScript) + Tailwind CSS (nằm tại `FE/docuquiz_fe/`).
- **AI Engine:** Gemini API (gọi từ Backend, không lộ API Key ở Frontend).
- **Deploy (Free tier):** FE trên Vercel, BE trên Render (Docker), DB trên Neon.tech.

## 3. Nghiệp vụ cốt lõi (Core Features)

### 3.1. Bốn chế độ tạo Quiz / Flashcard
1. **Nhập tay (Manual):** Người dùng tự tạo, sửa, xóa bộ đề (Deck) và câu hỏi.
2. **Tài liệu có sẵn đáp án (Parse Q&A):** Upload file PDF/DOCX chứa câu hỏi trắc nghiệm đã có sẵn đáp án → AI/Parser trích xuất chính xác thành Quiz.
3. **Tài liệu thô (Raw Doc + Chapter Selection):** Upload giáo trình PDF/DOCX → Hệ thống quét mục lục (Table of Contents) theo số trang/chương để người dùng chọn chương muốn ôn → Gửi đúng đoạn nội dung chương đó cho Gemini tạo câu hỏi.
4. **Upload ảnh (Image-to-Quiz):** Upload tối đa **10 ảnh/lượt** (chụp đề cương, slide, trang sách) → Gửi trực tiếp lên Gemini (multimodal) để sinh câu hỏi trắc nghiệm.

### 3.2. Giới hạn dung lượng & Bảo toàn Database (< 500 MB)
- **KHÔNG lưu file gốc (PDF, DOCX, ảnh) vào Database.**
- Toàn bộ việc đọc PDF/DOCX/ảnh phải xử lý tạm trên RAM (`MemoryStream`) trong Backend, tạo xong câu hỏi JSON rồi giải phóng bộ nhớ.
- Cache mục lục (nếu dùng) chỉ lưu mã băm `SHA-256` của file và JSON mục lục rút gọn.

### 3.3. Hạn mức AI (Quota) & Thanh toán Credit
- Mỗi user được tặng **5 lượt tạo bằng AI miễn phí/ngày** (tự động reset theo ngày UTC+7).
- Hết lượt free, user có thể mua gói **Credit** (lượt vĩnh viễn không hết hạn) thông qua mã **VietQR / Webhook SePay**.
- Logic trừ lượt: Ưu tiên trừ lượt `FreeDaily` trước, khi hết mới trừ `PaidCredits`.

### 3.4. Chia sẻ & Khám phá (Share & Explore)
- Bộ đề (Deck) có chế độ `Public` / `Private`.
- Trang **Explore** cho phép tìm kiếm các bộ đề công khai và vào làm Quiz / lật Flashcard trực tiếp (không cần SignalR / realtime).

## 4. Database Entities chính (Gợi ý cho EF Core)
- `User`: Id, Email, PasswordHash/AuthProvider, DisplayName, Role, DailyFreeUsed, LastFreeResetDate, PaidCredits, CreatedAt.
- `Deck`: Id, OwnerId, Title, Description, SourceType (`Manual` | `DocWithKey` | `RawDoc` | `Images`), IsPublic, ShareSlug, CreatedAt.
- `Question`: Id, DeckId, Content, OptionsJson (4 đáp án), CorrectOptionIndex, Explanation, OrderIndex.
- `DocumentCache`: Id, FileHashSha256, TocJson, CreatedAt.
- `PaymentOrder`: Id, UserId, OrderCode, AmountVnd, CreditsAdded, Status (`Pending` | `Paid` | `Expired`), CreatedAt, PaidAt.

## 5. Quy ước đồng bộ API
- Backend bắt buộc xuất tài liệu **Swagger / OpenAPI (`swagger.json`)**.
- Frontend luôn đọc schema/DTO từ `swagger.json` để tạo TypeScript interface và service gọi API.
