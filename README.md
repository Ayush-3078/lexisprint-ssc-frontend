# LexiSprint SSC — Frontend

React 19 + TypeScript + Vite + Tailwind CSS v4 SPA for LexiSprint SSC.

## Structure
- `src/api/` — Typed `fetch` client with `credentials: "include"`, automatic `csrftoken`/`X-CSRFToken`, `ApiError`, and 401 cache clearing.
- `src/components/` — Accessible UI primitives (`Button`, `Input`, `Card`, `Spinner`, `ErrorMessage`, `StatTile`, `AppHeader`, `DevStatusBadge`).
- `src/features/` — `auth/`, `onboarding/`, `dashboard/`, `study/`, `quiz/`, `library/`, and `leeches/` screens and hooks.
- `src/routes/` — Session & onboarding route guards plus 404 page.
- `src/lib/` — TanStack Query client and `.dark` class theme utility.

## Scripts
- `npm run dev` — Vite dev server on `http://localhost:5174` (proxies `/api` to `http://127.0.0.1:8001`)
- `npm run typecheck` · `npm run lint` · `npm test` · `npm run build`
