# Milestone F11 — Production Hardening, Request Correlation, Offline Vault Cache & Governance

> **Modules:** Circulation Guard (`cleanup.service.ts`, `confirm.ts`), Versioned DB Migrations (`pool.ts`, `002_cascade_purge_function.sql`), Request Tracing (`requestId.ts`, `imageServiceClient.ts`, `main.py`, `client.ts`, `logger.ts`), Offline Vault Cache (`vaultCache.ts`), Storage Abstraction (`storage.ts`), Permanent Integration Tests (`manufacturerDelete.test.ts`), Root Governance (`custom-workflow.md`, `FEATURES.md`, `HOW_TO_RUN.md`)

---

## 1. What Milestone F11 Does

1. **Circulation Lock Guard on Manufacturer Delete (`00_SHARED_CONTRACT.md` v1.2.0)**:
   * [`assertDeletionAllowed`](file:///D:/mini_project/VeriTwin/backend/api/src/modules/manufacturer/cleanup.service.ts) checks whether any targeted twin has entered retail or consumer custody (`IN_TRANSIT`, `IN_RETAIL`, `SOLD`).
   * Unless `?force=true` is supplied, `DELETE /api/manufacturer/{products,batches,twins}/:id` fails safely with `409 RESOURCE_IN_CIRCULATION` and includes `{ circulated_count, breakdown, force_required: true }`.
   * On the frontend, shared helper [`runCascadeDeleteWithPrompt`](file:///D:/mini_project/VeriTwin/frontend/src/utils/confirm.ts) handles standard delete confirmations across all 5 Manufacturer screens and automatically prompts a second explicit confirmation (`Force Purge` -> `?force=true`) when active custody items exist.

2. **Cross-Service `X-Request-Id` Correlation**:
   * Express exposes `X-Request-Id` via CORS ([`app.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/app.ts)), propagates it through [`requireAuth`](file:///D:/mini_project/VeriTwin/backend/api/src/middleware/auth.ts) / [`requireRole`](file:///D:/mini_project/VeriTwin/backend/api/src/middleware/requireRole.ts) -> [`errorHandler`](file:///D:/mini_project/VeriTwin/backend/api/src/middleware/errorHandler.ts) (`error.request_id`), and forwards `X-Request-Id` inside [`imageServiceClient.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/services/imageServiceClient.ts).
   * FastAPI [`main.py`](file:///D:/mini_project/VeriTwin/backend/image-service/app/main.py) echoes `X-Request-Id` in response headers and logs structured timings per request ID.
   * Frontend [`client.ts`](file:///D:/mini_project/VeriTwin/frontend/src/api/client.ts) and [`logger.ts`](file:///D:/mini_project/VeriTwin/frontend/src/utils/logger.ts) surface `[req:<shortId>]` in `DevLogsModal` and attach `requestId` to `ApiError`.

3. **Versioned Migrations, Secret Audit & Storage Provider Abstraction**:
   * [`pool.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/db/pool.ts) now manages a transactional `public.schema_migrations` table, bootstraps existing unversioned `001_init.sql` databases safely, and applies [`002_cascade_purge_function.sql`](file:///D:/mini_project/VeriTwin/backend/api/src/db/migrations/002_cascade_purge_function.sql).
   * [`env.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/config/env.ts) warns on insecure dev secrets in development and refuses startup if placeholders are left in `NODE_ENV=production`.
   * [`storage.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/services/storage.ts) introduces a `StorageProvider` interface backed by `LocalDiskStorageProvider`.

4. **Offline Consumer Vault & Ownership Certificate Cache**:
   * [`vaultCache.ts`](file:///D:/mini_project/VeriTwin/frontend/src/utils/vaultCache.ts) caches the signed-in consumer's Vault list and individual `TwinView` certificates scoped by `user_id` via [`storage.ts`](file:///D:/mini_project/VeriTwin/frontend/src/utils/storage.ts).
   * [`(consumer)/(tabs)/index.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(consumer)/(tabs)/index.tsx) and [`(consumer)/vault/[twinId].tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(consumer)/vault/[twinId].tsx) fall back gracefully to cached snapshots with an amber `"Offline snapshot"` notice banner when offline.

5. **Process Habit Sync & Permanent Integration Tests**:
   * Updated [`custom-workflow.md`](file:///D:/mini_project/VeriTwin/custom-workflow.md) Definition of Done (`FEATURES.md` sync + permanent integration tests + device QA checklists).
   * Synced [`FEATURES.md`](file:///D:/mini_project/VeriTwin/FEATURES.md) with `F7`–`F11` and added the Physical Phone Camera QA Matrix to [`HOW_TO_RUN.md`](file:///D:/mini_project/VeriTwin/HOW_TO_RUN.md).
   * Committed [`manufacturerDelete.test.ts`](file:///D:/mini_project/VeriTwin/testing/src/integration/manufacturerDelete.test.ts) to the permanent Vitest integration suite.

---

## 2. Verification Summary

| Check | Result | Scope |
|---|---|---|
| DB Migration (`npm run migrate`) | Passed | `schema_migrations` created; `001_init.sql` bootstrapped; `002_cascade_purge_function.sql` applied |
| Backend TypeScript (`npx tsc --noEmit`) & Build (`npm run build`) | Passed (0 errors) | `backend/api` |
| Python Syntax (`python -m py_compile app/main.py`) | Passed (0 errors) | `backend/image-service` |
| Frontend TypeScript (`npx tsc --noEmit`) & Lint (`npx expo lint`) | Passed (0 errors) | `frontend` |
| Full Vitest Suite (`npm test` in `testing/`) | Passed (**13 files, 75 tests**) | 6 unit suites (`29` tests) + 7 integration suites (`46` tests, including `manufacturerDelete.test.ts`) |
| Web Bundle Export (`npx expo export --platform web`) | Passed (`dist/` exported) | 45 web bundles, 37 assets |
