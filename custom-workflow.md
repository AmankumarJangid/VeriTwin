# Custom Engineering Workflow & Project Playbook

> **How to use in any new project:** Copy this file to the root of your repository (or reference it in `AGENTS.md` / `.cursorrules` / chat start) and start your first message with:  
> *"Read `custom-workflow.md` fully and follow its workflow, architecture, UI standards, debugging, testing, and documentation rules for this project."*

---

## 1. Core Working Method

1. **Audit Before Building:**
   - On entering an existing repo, inspect checkpoint docs, contracts, and actual source files first (never rely on memory or assume a milestone is complete from docs alone).
   - Identify gaps, stubbed/hardcoded data, and route or schema mismatches before writing new code.
2. **Contract-First Development:**
   - Maintain a single source of truth (`00_SHARED_CONTRACT.md` or OpenAPI/schema spec) defining exact URLs, request/response DTOs, enums, state transitions, role permissions, and error codes.
   - Never invent undocumented endpoints or fields silently; update the contract + both ends together.
3. **Milestone-by-Milestone Execution:**
   - Break work into numbered milestones (e.g., `F0..F11`, `B0..B9`) and maintain:
     - `CHECKPOINT.md` — current status, verified build checks, how to run, and tracked next milestone.
     - `docs/TODO_FIXES.md` — prioritized bug/feature backlog (`Priority 1..N`) with file paths and root causes.
     - `docs/MILESTONE_<ID>.md` — dedicated doc per completed milestone covering *what it does*, *ASCII/Mermaid flow*, and *key technical components* with clickable links.
   - **Definition of Done (Root Doc Sync):** At the close of every milestone, update `FEATURES.md` (and `HOW_TO_RUN.md` / `README.md` if setup or verification changed) so root documentation never lags behind `CHECKPOINT.md`.
4. **Honesty & Grounded Reporting:**
   - Only report checks, tests, files, and behaviors directly observed after the final edit.
   - Clearly separate verified automated/API checks from manual hardware QA (e.g., physical phone camera) and include an actionable device checklist whenever physical hardware is involved.

---

## 2. Creation & Architecture Standards

### Navigation & Auth
- **Canonical Stack + Tabs Pattern:** Keep an outer `<Stack>` wrapping `(tabs)` and push detail, creation, and handshake sub-screens onto the Stack so bottom tab bars auto-hide cleanly on sub-flows.
- **Route Guards (`RoleGuard`):** Wrap every role-scoped route group so unauthenticated users redirect to login and cross-role deep links redirect to the user's own dashboard.
- **Session Hygiene:**
  - Silent `401 TOKEN_EXPIRED` refresh with request queueing (refresh once, replay queued calls, logout on refresh failure).
  - Real server logout call (`POST /auth/logout`) before wiping local/secure storage.
  - Validate stored sessions on startup (`GET /auth/me`).

### Business Logic & API Layer
- **Backend-Driven UI:** Render contextual actions from backend-computed permissions/actions (e.g., `allowed_actions`) and state machines rather than duplicating business rules on the client.
- **Typed Error Code Branching:** Normalize API errors into `{ code, message, details, status }` and branch on `error.code` (never fragile string matching on error messages).
- **Cross-Platform Uploads (`FormData`):**
  - On **Web**, convert `data:`/`blob:` URIs via `fetch(uri) -> blob -> new File([blob], name, { type })` and let the browser/Axios set the `multipart/form-data; boundary=...` header (never hardcode `'Content-Type': 'multipart/form-data'` on Web).
  - On **Native (iOS/Android)**, pass `{ uri, name, type }` and normalize `.jpg` to `image/jpeg` when servers validate MIME allowlists.

---

## 3. UI & UX Taste

### Visual Language
- **Clean, High-Craft Minimalism:** Soft warm neutral ground (`#f5f1ec`), crisp white surface cards (`#ffffff`), subtle 1px hairline borders (`#d3cec6`), high-contrast dark ink (`#111111`), and distinct role accent colors (e.g., Indigo / Orange / Teal) plus unambiguous semantic status/verdict banners (Green / Amber / Red).
- **Zero Placeholder Clutter:** Replace static explainers or hardcoded mock arrays with live backend data as soon as the corresponding API exists.

### Mandatory Screen States (Every Screen)
Every screen and list must cleanly implement:
1. **Loading State:** Centered spinner or skeleton (avoid synchronous `setState` inside `useEffect` bodies to stay React Compiler clean).
2. **Empty State:** Icon, clear title/description, and primary CTA button leading to the next logical action.
3. **Error State (`ErrorState`):** Friendly offline/API error message with a working **Retry** button.
4. **Refresh Behavior:** Pull-to-refresh (`RefreshControl`) plus `useFocusEffect` auto-refresh on tabs/lists so mutations elsewhere reflect immediately when returning.
5. **Mutation Safety:** Disable submit buttons + show loading spinners during requests; require confirmation dialogs for destructive or financial/custody actions.
6. **Desktop/Web Ergonomics:** Always include practical Web fallbacks for hardware-only features (e.g., Gallery image decoding + manual payload paste modal alongside live camera QR scanning, and multi-window/incognito demo instructions).

### Built-In Observability
- Include an in-app **API/Debug Logs Modal** (`DevLogsModal`) accessible from headers/profile screens capturing timestamped requests, responses, auth events, and errors.
- **No Blocking Dev RedBoxes on Expected 4xx:** Log expected client/validation/fallback responses (`422`, `400`, etc.) using `console.warn` instead of `console.error` so React Native/Expo dev overlays never obscure bottom sheets or user error banners.

---

## 4. Debugging Playbook

1. **Trace Both Ends Together:** When an API call fails (`400`, `422`, `500`), inspect the client request builder **and** the backend controller/middleware/env simultaneously instead of guessing from the frontend alone.
2. **Reproduce in Isolation First:**
   - Test algorithms, microservices, or HTTP endpoints directly via short isolated scripts (`curl`, Python, Node) before wiring UI.
   - For media/steganography/OCR pipelines, benchmark against real sample assets (including pure `#000`/`#FFF` logos, resized dimensions, and lossy JPEG compression) and assert both positive decode accuracy and clean negative rejection (0 false positives).
3. **Verify Health & Env Parity:** Check `/health` across all services (IPv4 `127.0.0.1` vs `localhost` IPv6, mock flags like `IMAGE_SERVICE_MOCK`, LAN IP vs `localhost`) early when debugging service failures.
4. **React / Compiler Cleanliness:** Derive state from route params or update state in async `.then/.catch` callbacks rather than calling `setState` synchronously in `useEffect`; clean up timers/intervals (`clearInterval`) when target timestamps expire.

---

## 5. Testing & Verification Protocol

Before declaring any milestone or fix complete, run **all applicable checks after the final edit**:

1. **Static & Bundle Checks:**
   - Typecheck: `npx tsc --noEmit` (0 errors)
   - Lint: `npx expo lint` / `npm run lint` (0 errors, 0 warnings)
   - Production bundle / build: `npx expo export --platform web` / `npm run build`
2. **Unit & Algorithm Tests:**
   - Core cryptographic, state-machine, hashing, and media-processing tests (both positive round-trips and negative/tamper cases).
3. **Live End-to-End API Verification & Permanent Suites:**
   - Exercise real flows against the running backend + database using seeded accounts (happy paths, RBAC guards, invalid inputs, replay/expiry protection, and ownership transitions).
   - **Promote Smoke Checks into `testing/`:** Never rely solely on throwaway verification scripts—commit new API/RBAC/cascade checks into the permanent integration test suite (`testing/src/integration/`) so regressions are caught with one command.
4. **Manual Device Checklist:**
   - Explicitly note any hardware-only paths (e.g., physical phone camera viewfinder) that require manual testing on device.

---

## 6. Project Documentation Kit

Every project should maintain these up-to-date root/docs files:
- `HOW_TO_RUN.md` — Prerequisites, DB setup, multi-terminal startup commands, `.env` / LAN IP config, health checks, seeded accounts, test commands, and troubleshooting.
- `FEATURES.md` — Clear inventory of implemented features by role + remaining roadmap.
- `README.md` — Concise project overview, quick start, verification commands, and end-to-end demo rehearsal script.
- `CHECKPOINT.md` — Living build status & next steps.
- `docs/TODO_FIXES.md` & `docs/MILESTONE_*.md` — Prioritized fixes and per-milestone architecture docs.
