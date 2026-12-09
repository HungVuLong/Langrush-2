# AGENTS.md - LangRush Project Rules

## 1. Project Overview
LangRush is a lightweight 3D multiplayer language-racing web game designed for Primary (Grade 1-5) and Secondary (Grade 6-9) students.
- **Core Loop:** 3-lane endless runner where players switch lanes (Left/Center/Right) to pass through the correct answer gate.
- **UX Principle:** Zero-login friction (4-digit PIN join), large touch/click targets, bright low-poly 3D visuals.

## 2. Strict Tech Stack
- **Monorepo:** NPM Workspaces (`shared/`, `client/`, `server/`).
- **Frontend (`client/`):** Vite, React 18+, TypeScript, Tailwind CSS, Zustand (game state), `@react-three/fiber`, `@react-three/drei`, `socket.io-client`.
- **Backend (`server/`):** Node.js, Express, TypeScript, `socket.io`, Prisma ORM.
- **Database:** PostgreSQL.
- **Audio:** Native Web Speech API (`window.speechSynthesis`) — DO NOT integrate paid TTS APIs.

## 3. Architectural & Coding Rules
1. **Shared Types First:** All Socket.io payloads, API responses, and game entities MUST be defined in `shared/types.ts` first, then imported by `client` and `server`.
2. **In-Memory Game Loop:** Active race rooms and player lane positions MUST live in server RAM (`Map<string, RoomState>`). Only write `match_histories` to PostgreSQL on `game_over`.
3. **3D Performance:** Use basic Three.js geometries (`BoxGeometry`, `SphereGeometry`, `CylinderGeometry`) for low-poly characters and gates. DO NOT request external `.glb` files unless explicitly provided.
4. **No Over-Engineering:** No user authentication/JWT, no complex physics engines (use simple Z-axis distance collision checks).
5. **Server-Authoritative Scoring:** Never accept raw score increments from the client. Client emits `submit_answer { pin, questionId, chosenIndex }`, and Server calculates points.
6. **Child-Accessible Controls:** Every lane-switching interaction MUST support Keyboard, Touch Swipe, AND Direct 3D Lane Click/Tap.

## 4. Workflow Execution Protocol
- Before writing code, always read `docs/requirements.md` and `docs/tasks.md`.
- Execute ONLY ONE task group at a time from `docs/tasks.md`.
- After completing a task, run `npm run build` (or `tsc --noEmit`) to verify zero TypeScript errors before marking `[x]` in `docs/tasks.md`.
