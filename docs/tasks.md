# Implementation Tasks - LangRush

## Phase 1: Monorepo & Database Setup
- [x] Initialize root `package.json` with workspaces (`shared`, `client`, `server`).
- [x] Create `shared/types.ts` with `GradeLevel`, `QuestionDTO`, `PlayerState`, and Socket event interfaces.
- [x] Setup `server/` with Express, TypeScript, and Prisma (`schema.prisma` for PostgreSQL).
- [x] Create `server/prisma/seed.ts` with 2 sample sets (1 `PRIMARY` Animals set, 1 `SECONDARY` Grammar set).

## Phase 2: Backend Room & Socket Engine
- [x] Implement `RoomManager` class in `server/src/socket/RoomManager.ts` (4-digit PIN generator, RAM state).
- [x] Wire up Socket.io events (`create_room`, `join_room`, `start_game`, `player_sync`, `game_over`).
- [x] Add REST endpoint `GET /api/question-sets` to fetch sets by grade level.

## Phase 3: Frontend 3D Core (Vite + React Three Fiber)
- [x] Setup Vite + React + TS + Tailwind CSS + Zustand (`useGameStore.ts`).
- [x] Build 3-lane track component (`Track.tsx`) and low-poly player pet (`PlayerPet.tsx`) with Left/Right arrow & swipe controls.
- [x] Build `AnswerGates.tsx` rendering 3 gates per question and Z-axis collision detection.

## Phase 4: UI Screens & Audio Integration
- [x] Build `Home.tsx` (PIN input + Create Room modal) and `Lobby.tsx` (3D waiting room).
- [x] Build `RaceHUD.tsx` with Web Speech API auto-pronunciation and live leaderboard bar.
- [x] Build `Podium.tsx` with Top 3 stage, coin reward calculation, and wrong-answer review modal.

## Phase 5: Real-World Hardening & Classroom Readiness
- [x] **Session Reconnect:** Save player session in `sessionStorage` and implement `rejoin_room` socket handler on Express server to restore score/progress after accidental refresh.
- [x] **Server-Side Score Validation:** Update `submit_answer` socket event so the server validates `correctIndex`, calculates speed bonus, and prevents client-side score tampering.
- [x] **Multi-Input Controls:** Add tap/click-on-lane raycasting (in R3F) and touch swipe gestures alongside keyboard controls for Grade 1-2 tablet/mouse users.
- [x] **Audio Unlock & Fallback:** Trigger silent `speechSynthesis` unlock on the Home screen "Join" button click; add visual fallback badge if TTS voice is unavailable.
- [x] **Match Hard-Timeout & Host Migration:** Add a 90-second server-side room timer to force `game_over` if a player goes AFK, plus automatic host transfer if the creator disconnects in Lobby.
- [x] **Nickname Sanitizer:** Add duplicate suffix numbering (`Name (2)`) and basic VN/EN profanity filtering in `RoomManager.ts`.

## Phase 6: Teacher Tools & Classroom Reporting
- [x] **Database Migration:** Add optional `editCode` column to `QuestionSet` in `schema.prisma` and run Prisma migration.
- [x] **Question Set API:** Create `POST /api/question-sets` and `PUT /api/question-sets/:id` (validated by `editCode`) in Express.
- [x] **Quick Set Builder UI (`/create-set`):** Build a form allowing teachers to add questions manually or bulk-import via pasted CSV/TSV text from Excel.
- [x] **Classroom Analytics & CSV Export:** Calculate per-question accuracy on the server at `game_over`, display the "Hardest Question" card to the Host on Podium, and add a UTF-8 BOM `.csv` scoreboard download button.

## Phase 7: Visual Polish ("Juicy" UI/3D) & 60 FPS Performance Optimization
- [x] **Zero-Allocation 3D Environment:** Replace individual environment meshes with `THREE.InstancedMesh` + object pooling for roadside trees, clouds, and track stripes (target < 15 draw calls total).
- [x] **Curved World Shader & MatCap Materials:** Inject a custom vertex shader hook (`onBeforeCompile`) on track/gate materials to create a horizon-curving effect, and switch characters/gates to lightweight `MeshMatcapMaterial` (disable expensive dynamic `castShadow`).
- [x] **Character "Juice" & Camera Dynamics:** Implement Squash-and-Stretch scaling, body tilt on lane switch, dynamic FOV widening (`60` -> `72`) during Combo boosts, and a pooled 3D particle burst on gate collision.
- [x] **Transient HUD Updates:** Refactor `RaceHUD.tsx` to update progress bars and speed overlays via direct DOM refs (`zustand.subscribe`) to eliminate React re-renders during active gameplay.
- [x] **Toy-Box CSS UI System:** Upgrade buttons, question cards, and Podium modals with tactile 3D bottom-borders, spring animations, and CSS-only anime speed-line overlays.


## Phase 8: Signature Mechanics & "Wow" Factor
- [x] **In-Match Pet Evolution:** Scale and swap low-poly accessories/wings on `PlayerPet.tsx` dynamically based on live combo tiers (`0-2`: Base, `3-5`: Junior + Trail, `6+`: Evolved + Wings & Aura).
- [x] **Blind Audio Challenge:** Add `isAudioOnly` flag on questions to hide prompt text/image and render an animated 3D/HUD soundwave icon, forcing pure listening comprehension.
- [x] **Fever Rush Finale (Last 10s):** Trigger sky color lerp (sunset gradient), speed multiplier (`1.3x`), and rapid-fire short vocabulary gates during the final 10 seconds of the match.
- [x] **Interactive Cloud Mist Power-up:** At Combo x3, allow players to send a harmless tappable/clickable cartoon cloud overlay to leaders; tapping/clicking the cloud pops it immediately.
- [x] **End-Game Fun Titles:** Compute behavioral stats on `game_over` (`fastestAvgMs`, `perfectAccuracy`, `mostLaneSwitches`) and display playful badges alongside the Top 3 Podium.