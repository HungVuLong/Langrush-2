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

- `QuestionSet`: `id`, `title`, `gradeLevel` (`PRIMARY` | `SECONDARY`), `language`.
- `Question`: `id`, `setId`, `promptText`, `audioText`, `imageUrl`, `options` (JSON array of 3 strings), `correctIndex` (0 | 1 | 2).
- `Pet`: `id`, `name`, `modelConfig` (JSON), `unlockCost` (default 300).
- `MatchHistory`: `id`, `roomPin`, `setId`, `playerResults` (JSON), `playedAt`.

## 3. Socket.io Contract

- `create_room` -> returns `{ pin }`
- `join_room` `{ pin, nickname, petId }` -> broadcasts `room_updated`
- `start_game` `{ pin }` -> broadcasts `game_started` `{ questions }`
- `player_sync` `{ pin, lane, score, combo }` -> broadcasts `opponent_sync`
- `game_over` -> saves to DB & broadcasts `game_over` `{ podium }`
