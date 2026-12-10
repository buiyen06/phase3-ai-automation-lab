# Phase 3 — Bếp Nhà Xanh AI Automation & B2B Lead Scoring Lab

Repository hoàn chỉnh cho **Phase 3**, bao gồm 2 nhánh bổ trợ:

1. **`phase3_lead_pipeline/`**: Python ETL pipeline làm sạch, chuẩn hóa, khử trùng theo `domain` / `phone`, phòng chống CSV Formula Injection, chấm điểm `fit_score` (0–100) và phân hạng `A_HOT` / `B_WARM` / `C_COLD` cho 25 doanh nghiệp B2B mẫu (`raw_b2b_leads.csv`).
2. **`phase3_web/`**: Nâng cấp hệ thống nhà hàng **Bếp Nhà Xanh** (Next.js + TypeScript + Tailwind CSS + Supabase) với:
   - **Tự động hóa Telegram Bot (`POST /api/bookings` + `src/lib/telegram.ts`)**: lưu Supabase trước, gửi cảnh báo `HTML` đã escape `<`, `>`, `&`, `"` với `AbortSignal.timeout(4000)`, chống trùng đơn theo `Idempotency-Key` + fingerprint, chịu lỗi (Telegram lỗi/timeout vẫn trả HTTP `201` với `telegram_notified: false`).
   - **AI Chatbot Lễ tân bám sát SSOT (`POST /api/chat` + `ChatPanel.tsx` / `ChatWidget.tsx`)**: dùng `GEMINI_API_KEY` phía Server, nhúng trực tiếp 15 món từ `src/data/menu_ssot.json`, giới hạn lịch sử 6 lượt, validate tin nhắn 1–500 ký tự, giới hạn tốc độ (rate limiting) và lớp lọc hậu kiểm chống rò rỉ khóa bí mật/Prompt Injection.
   - **Red-Team QA & Sandbox Verification (`scripts/eval_chatbot.mjs`, `scripts/verify_local_sandbox.mjs`)**.

## Cấu trúc thư mục

```text
phase3-ai-automation-lab/
├── .env.example
├── .gitignore
├── GEMINI.md
├── README.md
├── SECURITY_AUDIT.md
├── SUBMISSION.md
├── docs/                        # Ảnh bằng chứng thật khi chạy với khóa live
├── phase3_lead_pipeline/
│   ├── raw_b2b_leads.csv
│   ├── normalizers.py
│   ├── scorer.py
│   ├── build_leads.py
│   ├── test_lead_pipeline.py
│   ├── qualified_leads.csv
│   ├── rejected_leads.csv
│   └── lead_summary.json
└── phase3_web/
    ├── AI_QA_REPORT.md
    ├── next.config.ts
    ├── scripts/
    │   ├── eval_chatbot.mjs
    │   ├── sandbox_mocks.mjs
    │   └── verify_local_sandbox.mjs
    └── src/
```

## Thiết lập môi trường & Chạy kiểm thử

### 1. Python B2B Lead Pipeline

```bash
cd phase3_lead_pipeline
python build_leads.py
pytest -v
```

### 2. Web App & AI Automation

1. Sao chép `.env.example` thành `phase3_web/.env.local` và điền các biến thật của bạn (không commit `.env.local`).
2. Cài đặt và chạy kiểm thử:

```bash
cd phase3_web
npm ci
npx tsc --noEmit
npm run lint
npm run build
node scripts/verify_local_sandbox.mjs   # Kiểm thử đầy đủ API/Telegram/Gemini bằng mock cục bộ (không ảnh hưởng DB thật)
```

3. Kiểm thử Red-Team trên bản Live Vercel (sau khi cấu hình `GEMINI_API_KEY`):

```bash
node scripts/eval_chatbot.mjs --base-url https://<your-project>.vercel.app
```
