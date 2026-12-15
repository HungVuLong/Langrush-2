# LangRush 🏁

Game đua ngôn ngữ 3D nhiều người chơi, nhẹ và dễ tiếp cận, dành cho học sinh **Tiểu học (Lớp 1–5)** và **Trung học cơ sở (Lớp 6–9)**.

Người chơi điều khiển thú cưng low-poly chạy trên đường đua 3 làn và chọn làn có **cổng đáp án đúng** để ghi điểm. Không cần đăng nhập — chỉ cần nhập **mã PIN 4 chữ số** là vào phòng ngay.

## ✨ Tính năng chính

- **Đua 3 làn:** chuyển làn Trái / Giữa / Phải bằng phím mũi tên hoặc vuốt trên màn hình cảm ứng.
- **Va chạm theo trục Z:** đi qua cổng đúng nhận `+100 điểm × combo` và tăng tốc; cổng sai bị choáng 1 giây (không bị loại).
- **Phòng chơi tức thì:** tạo phòng bằng PIN 4 số, chia sẻ PIN cho bạn bè để vào cùng.
- **Sảnh chờ 3D:** sân cỏ low-poly hiển thị thú cưng của người chơi, đổi biệt danh và chọn thú cưng.
- **Âm thanh miễn phí:** phát âm câu hỏi bằng **Web Speech API** có sẵn trên trình duyệt (`window.speechSynthesis`), không dùng API TTS trả phí.
- **Bục vinh danh:** top 1-2-3 trên bục 3D, tổng kết điểm, xem lại các câu trả lời sai và nhận thưởng coin.

## 🧱 Công nghệ sử dụng

| Thành phần | Công nghệ |
| --- | --- |
| Monorepo | NPM Workspaces (`shared/`, `client/`, `server/`) |
| Frontend | Vite, React 18+, TypeScript, Tailwind CSS, Zustand, `@react-three/fiber`, `@react-three/drei`, `socket.io-client` |
| Backend | Node.js, Express, TypeScript, `socket.io`, Prisma ORM |
| Cơ sở dữ liệu | PostgreSQL |
| Âm thanh | Web Speech API (native) |

## 📁 Cấu trúc dự án

```
Langrush-2/
├── shared/            # Kiểu dữ liệu dùng chung (types.ts)
├── client/            # Ứng dụng React + Three.js
├── server/            # Express + Socket.io + Prisma
│   └── prisma/        # schema.prisma & seed.ts
├── docs/
│   ├── requirements.md
│   └── tasks.md
└── AGENTS.md          # Quy tắc phát triển của dự án
```

## 🚀 Bắt đầu

> Các lệnh dưới đây áp dụng sau khi hoàn thành **Phase 1** trong [`docs/tasks.md`](docs/tasks.md).

**Yêu cầu:** Node.js 18+, PostgreSQL 14+.

```bash
# Cài dependencies cho toàn bộ workspace
npm install

# Cấu hình biến môi trường (DATABASE_URL, ...)
cp .env.example .env

# Tạo schema và nạp dữ liệu mẫu
npx prisma migrate dev
npm run seed -w server

# Chạy server (terminal 1) và client (terminal 2)
npm run dev
npm run dev:client
```

Mở `http://localhost:5173`, nhập PIN hoặc tạo phòng mới. Server API chạy ở `http://localhost:3001`.

## ☁️ Deploy lên Render

Repo đã có [`render.yaml`](render.yaml): 1 PostgreSQL + 1 Node server (Express + Socket.io) + 1 static site (Vite SPA).

1. Bấm **Deploy to Render**:
   `https://render.com/deploy?repo=https://github.com/HungVuLong/Langrush-2`
2. Render tạo `langrush-db`, `langrush-server`, `langrush-web`; `DATABASE_URL`, `CLIENT_ORIGIN` và `VITE_SERVER_URL` được nối tự động.
3. Nạp bộ đề mẫu một lần trong **Shell** của `langrush-server`:
   ```bash
   npm run seed --workspace @langrush/server
   ```
4. Mở `https://langrush-web.onrender.com` và tạo phòng.

Ghi chú:

- Server tự chạy `prisma migrate deploy` mỗi lần khởi động.
- `CLIENT_ORIGIN` là danh sách origin được phép (phẩy ngăn cách) cho REST + Socket.io; để trống thì cho phép tất cả (chỉ nên dùng khi dev).
- Gói **Free** của Render sẽ ngủ sau ~15 phút không dùng: lần mở đầu tiên chậm ~50 giây và phòng đang đua có thể mất kết nối. Dùng gói Starter cho lớp học thật.

## 📚 Tài liệu

- [`docs/requirements.md`](docs/requirements.md) — đặc tả yêu cầu: luồng màn hình, schema CSDL, hợp đồng Socket.io.
- [`docs/tasks.md`](docs/tasks.md) — danh sách công việc theo từng giai đoạn.
- [`AGENTS.md`](AGENTS.md) — quy tắc kiến trúc và quy trình làm việc bắt buộc.

## 🗺️ Trạng thái

Dự án đã hoàn thành **Phase 1–8**: monorepo + PostgreSQL, socket room engine, đường đua 3D, đầy đủ màn hình Home → Lobby → Race → Podium, tối ưu 60 FPS và các cơ chế đặc trưng (thú cưng tiến hóa, Blind Audio, Fever Rush, mây mù, danh hiệu cuối trận). Tiến độ chi tiết nằm trong [`docs/tasks.md`](docs/tasks.md).
