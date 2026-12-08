# Implementation Tasks - LangRush

## Phase 1: Monorepo & Database Setup
- [ ] Initialize root `package.json` with workspaces (`shared`, `client`, `server`).
- [ ] Create `shared/types.ts` with `GradeLevel`, `QuestionDTO`, `PlayerState`, and Socket event interfaces.
- [ ] Setup `server/` with Express, TypeScript, and Prisma (`schema.prisma` for PostgreSQL).
- [ ] Create `server/prisma/seed.ts` with 2 sample sets (1 `PRIMARY` Animals set, 1 `SECONDARY` Grammar set).

## Phase 2: Backend Room & Socket Engine
- [ ] Implement `RoomManager` class in `server/src/socket/RoomManager.ts` (4-digit PIN generator, RAM state).
- [ ] Wire up Socket.io events (`create_room`, `join_room`, `start_game`, `player_sync`, `game_over`).
- [ ] Add REST endpoint `GET /api/question-sets` to fetch sets by grade level.

## Phase 3: Frontend 3D Core (Vite + React Three Fiber)
- [ ] Setup Vite + React + TS + Tailwind CSS + Zustand (`useGameStore.ts`).
- [ ] Build 3-lane track component (`Track.tsx`) and low-poly player pet (`PlayerPet.tsx`) with Left/Right arrow & swipe controls.
- [ ] Build `AnswerGates.tsx` rendering 3 gates per question and Z-axis collision detection.

## Phase 4: UI Screens & Audio Integration
- [ ] Build `Home.tsx` (PIN input + Create Room modal) and `Lobby.tsx` (3D waiting room).
- [ ] Build `RaceHUD.tsx` with Web Speech API auto-pronunciation and live leaderboard bar.
- [ ] Build `Podium.tsx` with Top 3 stage, coin reward calculation, and wrong-answer review modal.
