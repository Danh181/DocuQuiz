# DocuQuiz — Agent Collaboration Rules (AGENTS.md)

## 1. Cấu trúc Monorepo thực tế
- Root: `./` (chứa `.git`, `.gitignore`, `SPEC.md`, `AGENTS.md`)
- Backend (C# .NET + EF Core + PostgreSQL): `BE/`
- Frontend (Next.js App Router + TypeScript + Tailwind): `FE/docuquiz_fe/`

## 2. Phân chia 3 luồng Agent & Khóa phạm vi thư mục (File Lock)

| Luồng | Vai trò | Chỉ được phép tạo / sửa trong | Không được phép đụng vào |
| :--- | :--- | :--- | :--- |
| **`BE-DB`** | C# Web API, EF Core, Migration PostgreSQL, Gemini API, Payment Webhook | `BE/**` (trừ thư mục test) | `FE/**` |
| **`FE`** | Giao diện Next.js, Tailwind CSS, gọi API từ BE | `FE/docuquiz_fe/**` (trừ thư mục test) | `BE/**` |
| **`Test`** | Unit Test & Integration Test (xUnit cho BE, Vitest cho FE) | `BE/Tests/**`, `FE/docuquiz_fe/__tests__/**`, `BUGS.md` | Code nghiệp vụ trong `src/` |

## 3. Quy tắc an toàn & Chống xung đột
1. **Không vượt phạm vi:** Mọi lệnh terminal và thao tác file chỉ thực hiện bên trong thư mục gốc dự án `./`. Không tự ý xóa thư mục lớn hoặc chạy lệnh phá hủy (`rm -rf`, `del /s`, `Remove-Item -Recurse -Force`, `git reset --hard`, `git push --force`) nếu chưa hỏi người dùng.
2. **Không lộ Secret:** Tuyệt đối không hardcode API Key (Gemini), Connection String (Neon PostgreSQL), JWT Secret hay SePay Webhook Key vào code. Luôn dùng biến môi trường / `appsettings.Development.json` / `.env.local`.
3. **Đồng bộ BE → FE qua Swagger:**
   - Khi `BE-DB` thay đổi Controller/DTO, phải đảm bảo project build xanh (`dotnet build`) và cập nhật Swagger/OpenAPI.
   - `FE` phải bám đúng tên field (camelCase JSON) từ DTO/Swagger của BE, không tự bịa tên property.
4. **Quy tắc báo lỗi từ luồng `Test`:**
   - Nếu chạy `dotnet test` phát hiện logic nghiệp vụ sai ở `BE/`, luồng `Test` **không tự sửa code BE** mà ghi mô tả lỗi ngắn gọn vào file `BUGS.md` ở thư mục gốc để luồng `BE-DB` đọc và sửa.
5. **Tối ưu token:** Giữ code sạch, súc tích, không tạo comment giải thích thừa thãi, không tự ý viết lại toàn bộ file nếu chỉ cần sửa vài dòng.
