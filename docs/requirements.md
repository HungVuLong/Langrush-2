# Requirements Specification - LangRush

## 1. User Flows & Screens

1. **Home (`/`):** 4-digit PIN input + "VÀO ĐUA NGAY" button; "Tạo phòng" modal (select `PRIMARY` or `SECONDARY` + Question Set).
2. **3D Lobby (`/lobby/:pin`):** 3D grass stage showing joined player pets, nickname input + randomizer dice, pet selector, "BẮT ĐẦU ĐUA" button (host only).
3. **Race Arena (`/race/:pin`):**
   - 3 lanes at X-coordinates: `[-2.5, 0, 2.5]`.
   - Top HUD: Question prompt, auto-TTS speaker button, mini progress bar, score & combo counter.
   - Collision: Passing correct gate (+100 pts * combo, speed boost); wrong gate (1s stun animation, no elimination).
4. **Podium (`/podium/:pin`):** Top 1-2-3 3D podium, personal summary, wrong-word review cards, egg hatching gacha (300 coins).

## 2. Database Schema (PostgreSQL / Prisma)

- `QuestionSet`: `id`, `title`, `gradeLevel` (`PRIMARY` | `SECONDARY`), `language`, `editCode` (mã PIN 4 số để sửa bộ đề tự tạo; `null` với đề mặc định).
- `Question`: `id`, `setId`, `promptText`, `audioText`, `imageUrl`, `options` (JSON array of 3 strings), `correctIndex` (0 | 1 | 2).
- `Pet`: `id`, `name`, `modelConfig` (JSON), `unlockCost` (default 300).
- `MatchHistory`: `id`, `roomPin`, `setId`, `playerResults` (JSON), `playedAt`.

## 3. Socket.io Contract

- `create_room` -> returns `{ pin }`
- `join_room` `{ pin, nickname, petId }` -> broadcasts `room_updated`
- `start_game` `{ pin }` -> broadcasts `game_started` `{ questions }`
- `player_sync` `{ pin, lane, progress, questionIndex? }` -> broadcasts `opponent_sync` (Server giữ điểm, Client không gửi `score`/`combo`)
- `submit_answer` `{ pin, questionId, chosenIndex, reactionTimeMs }` -> Server đối chiếu đáp án, tính `score`/`combo`/speed bonus và trả ack
- `rejoin_room` `{ pin, playerId, nickname?, petId? }` -> khôi phục `PlayerSessionState`, `RoomStateDTO`, danh sách câu hỏi / podium
- `game_over` -> saves to DB & broadcasts `game_over` `{ podium, matchId }`

## 4. Real-World & Classroom Edge Cases (BẮT BUỘC XỬ LÝ)

### A. Kết nối mạng & Sự cố lớp học (Resilience)
1. **Rớt mạng / F5 tải lại trang giữa chừng (Auto-Reconnect):**
   - Lưu `{ pin, playerId, nickname, petId }` vào `sessionStorage` ngay khi vào phòng.
   - Nếu học sinh vô tình bấm F5 hoặc mất Wi-Fi 3–5 giây, Client tự động gửi sự kiện `rejoin_room` để khôi phục đúng điểm số, vị trí câu hỏi hiện tại và tiếp tục chạy mà không bị văng ra trang chủ.
2. **Chủ phòng (Giáo viên) mất kết nối:**
   - Nếu Host disconnect khi đang ở Lobby, Server không hủy phòng ngay mà giữ phòng trong 60 giây hoặc tự động chuyển quyền Host (`isHost: true`) cho người chơi tiếp theo trong danh sách.
3. **Chống trùng tên & Từ ngữ không phù hợp:**
   - Nếu học sinh nhập trùng tên đã có trong phòng, Server tự động thêm số thứ tự (VD: `Mèo Con` -> `Mèo Con (2)`).
   - Bộ lọc từ cấm cơ bản (profanity filter tiếng Việt & tiếng Anh) ở Server khi nhận `nickname`.

### B. Trải nghiệm thiết bị & Tương tác trẻ em (Child-Friendly UX)
4. **Đa thiết bị (Chuột, Phím, Cảm ứng iPad/Điện thoại):**
   - Hỗ trợ đồng thời 3 cách điều khiển: Phím mũi tên `ArrowLeft`/`ArrowRight` (hoặc `A`/`D`), Vuốt màn hình (`onTouchStart`/`onTouchEnd` với ngưỡng vuốt > 30px), và **Click/Chạm trực tiếp vào 1 trong 3 làn đường** trên màn hình (cực kỳ quan trọng cho học sinh lớp 1–2 dùng chuột hoặc màn hình cảm ứng).
5. **Chống bấm nhầm liên tục (Input Debounce & Lane Lock):**
   - Khi nhân vật đang chuyển làn (animation kéo dài ~150ms), khóa nhận lệnh chuyển tiếp theo hoặc xếp hàng (queue) tối đa 1 lệnh để tránh trẻ bấm loạn xạ làm nhân vật nhảy quá lố sang làn ngoài cùng.
6. **Xử lý TTS (Giọng đọc) trên trình duyệt Safari/iOS & Chrome:**
   - Trình duyệt chặn tự động phát âm thanh nếu chưa có tương tác người dùng. Kích hoạt `speechSynthesis.speak("")` (một chuỗi rỗng) ngay khi học sinh bấm nút **"VÀO ĐUA NGAY"** để mở khóa Audio Context cho toàn bộ ván đua sau đó.
   - Có fallback hiển thị rõ chữ to nếu thiết bị không hỗ trợ gói giọng đọc ngôn ngữ đó.

### C. Cân bằng Gameplay & Công bằng (Fairness)
7. **Giới hạn thời gian tối đa của ván đua (Hard Match Timeout):**
   - Ngoài điều kiện hoàn thành hết N câu hỏi, đặt bộ đếm tổng thời gian trận (VD: tối đa 90 giây). Tránh trường hợp 1 học sinh treo máy làm cả lớp phải chờ mãi không sang được màn hình Bục Vinh Quang.
8. **Chống gian lận & Xác thực điểm phía Server:**
   - Client gửi `{ questionId, chosenIndex, reactionTimeMs }` lên Server khi qua cổng. Server đối chiếu `correctIndex` và tính điểm + thưởng tốc độ (Speed Bonus: +0 đến +50 điểm tùy độ nhanh) thay vì tin tưởng tuyệt đối con số `score` từ Client gửi lên.

## 5. Teacher Utilities (Tạo bộ đề & Báo cáo lớp học)

### A. Tạo bộ đề nhanh (Quick Question Set Builder - `/create-set`)
1. **Nhập thủ công trực quan:**
   - Giáo viên nhập Tên bộ đề, chọn Cấp học (`PRIMARY` / `SECONDARY`), ngôn ngữ (`EN` / `JA`).
   - Thêm từng câu hỏi (tối thiểu 5 câu): Nhập câu hỏi, nhập 3 đáp án và bấm chọn nút radio đánh dấu đáp án đúng.
   - Với `PRIMARY`: Cho phép chọn nhanh icon/emoji minh họa có sẵn hoặc dán link ảnh (tránh bắt giáo viên phải upload file rườm rà).
2. **Import nhanh từ CSV / Dán từ Excel:**
   - Hỗ trợ nút **"Dán từ Excel/CSV"** theo định dạng 5 cột: `Câu hỏi | Đáp án A | Đáp án B | Đáp án C | Vị trí đúng (1/2/3)`. Hệ thống tự động parse thành danh sách câu hỏi trong 1 giây.
   - Bảo vệ bộ đề bằng **Mã chỉnh sửa 4 số (`editCode`)** lưu trong bảng `question_sets` để giáo viên có thể sửa lại bộ đề của mình sau này mà không cần tạo tài khoản.

### B. Báo cáo & Xuất kết quả lớp học (Post-Match Teacher Report)
1. **Thống kê câu hỏi khó nhất lớp:**
   - Ngay trên màn hình Podium của Host (Giáo viên), hiển thị thẻ **"Câu hỏi cả lớp hay sai nhất"** (tỷ lệ trả lời đúng thấp nhất) để giáo viên giảng lại ngay trên lớp.
2. **Xuất file CSV / Excel (`Xuất Bảng Điểm`):**
   - Nút tải file `.csv` (mã hóa UTF-8 BOM để mở bằng Excel tiếng Việt không bị lỗi font) gồm các cột: `Hạng | Tên học sinh | Tổng điểm | Số câu đúng | Tổng số câu | Tỷ lệ chính xác (%)`.

### C. REST API cho bộ đề tự tạo
- `POST /api/question-sets`: body `{ title, gradeLevel, language, editCode, questions[] }`; trả `201 { ok: true, set }`. Bắt buộc từ 5 đến 100 câu, mỗi câu đúng 3 đáp án, `editCode` gồm đúng 4 chữ số. `editCode` không bao giờ trả về trong DTO.
- `PUT /api/question-sets/:id`: body như trên; Server kiểm tra `editCode` trước khi thay toàn bộ danh sách câu hỏi.
- Mã lỗi: `INVALID_SET_TITLE`, `INVALID_LANGUAGE`, `INVALID_EDIT_CODE_FORMAT`, `INVALID_EDIT_CODE`, `QUESTION_SET_NOT_EDITABLE` (đề mặc định không có `editCode`), `TOO_FEW_QUESTIONS`, `TOO_MANY_QUESTIONS`, `INVALID_QUESTIONS`.
- Thống kê độ khó từng câu được tính trong RAM lúc `game_over` (dựa trên `answeredQuestionIds` / `wrongQuestionIds` của người chơi) rồi gửi kèm `game_over` và `rejoin_room` (khi phòng đã `finished`): `hardestQuestion`, `totalQuestions`, mỗi `PodiumEntry` có thêm `correct` / `wrong`.

## 6. Visual Polish & Hiệu năng 60 FPS
1. **Môi trường 3D không cấp phát (Zero-Allocation):**
   - Cây ven đường, mây và vạch kẻ làn dùng `THREE.InstancedMesh` + pool vị trí tái sử dụng (cuộn vòng khi ra sau camera) thay vì tạo mesh riêng lẻ.
   - Mục tiêu: toàn bộ môi trường (nền, đường, lan can, vạch, cây, mây) ≤ 15 draw call.
2. **Đường cong chân trời (Curved World) & MatCap:**
   - Hook `onBeforeCompile` trên vật liệu đường đua/cổng để bẻ cong thế giới theo khoảng cách tầm nhìn, tạo cảm giác "hành tinh đồ chơi".
   - Nhân vật và cổng đáp án dùng `MeshMatcapMaterial` (matcap sinh bằng canvas, không tải asset ngoài) để bỏ chi phí tính sáng phức tạp; không bật `castShadow` động.
3. **"Juice" cho nhân vật & camera:**
   - Squash-and-Stretch khi nhún/nhảy và khi combo tăng, nghiêng thân khi chuyển làn.
   - FOV camera giãn 60 → 72 khi combo ≥ 2, thu về 60 khi hết combo.
   - Vụ nổ hạt 3D dùng pool cố định (1 draw call) tại cổng vừa trả lời.
4. **HUD cập nhật trực tiếp DOM:**
   - Điểm, combo, thanh tiến độ và bảng xếp hạng cập nhật qua `useGameStore.subscribe` + `ref` (textContent / style.width), không re-render React trong lúc đua.
   - `RaceScene` chỉ re-render khi đổi câu hỏi / đổi pha / đổi ngôn ngữ.
5. **Hệ UI "Toy-Box":** nút bấm có viền đáy 3D nhấn xuống được, thẻ câu hỏi/modal bật lên bằng spring animation, overlay speed-line bằng CSS thuần khi đang combo.


## 7. Signature Mechanics (Phase 8)
- **Pet Evolution:** combo `0-2` base, `3-5` Junior (scale 1.12 + speed trail), `6+` Evolved (scale 1.26 + wings + aura ring). Tier is read in `useFrame`; no React re-render.
- **Blind Audio:** `Question.isAudioOnly` (Prisma `is_audio_only`, `QuestionDTO.isAudioOnly`). HUD hides prompt text/image and shows an animated soundwave; falls back to text if the device has no TTS voice. Teachers toggle it per question in `/create-set` or via an optional 6th CSV column (`audio`/`nghe`/`1`/`x`).
- **Fever Rush:** server emits `fever_rush { endsAt }` 10s before the 90s hard match timeout. Client lerps sky/fog to sunset, multiplies world + gate speed by 1.3x and spawns gates closer (rapid-fire). Rejoin restores it via `feverEndsAt`.
- **Cloud Mist:** at combo >= 3 the HUD cloud button emits `send_cloud { pin }`. Server validates combo + 8s cooldown and sends `cloud_incoming` to the best-scoring rival. The overlay pops on tap/click.
- **Fun Titles:** `game_over` / rejoin payload includes `funTitles` (`fastest` avg reaction, `perfect` accuracy, `laneMaster` most lane switches); ties award all tied players.