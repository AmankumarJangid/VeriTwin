# Milestone F10 — Manufacturer Easy Delete & Full Database Cleanup

> **Modules:** Backend Cascade Purge (`cleanup.service.ts`, `forbid_event_mutation`), Shared Contract (`00_SHARED_CONTRACT.md` v1.1.0), Cross-Platform Confirm Helper (`src/utils/confirm.ts`), Manufacturer Delete UX  
> **Scope:** One-click Manufacturer deletion of Digital Twins, Batches, and Products with full transactional cascade cleanup across PostgreSQL and local asset storage (`watermarked/`, `qr/`, `originals/`).

---

## 1. What Milestone F10 Does

1. **Shared API Contract (`00_SHARED_CONTRACT.md` v1.1.0)**:
   * Added `DELETE /api/manufacturer/twins/:twinId`
   * Added `DELETE /api/manufacturer/batches/:batchId`
   * Added `DELETE /api/manufacturer/products/:productId`

2. **Safe Append-Only Override & Transactional Cascade Purge (`backend/api`)**:
   * Preserved normal append-only protection on `lifecycle_events` while updating `forbid_event_mutation()` in [`001_init.sql`](file:///D:/mini_project/VeriTwin/backend/api/src/db/migrations/001_init.sql) and [`pool.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/db/pool.ts) so `DELETE` succeeds **only** when transaction-local GUC `veritwin.allow_cascade_purge = 'on'` is set inside the purge transaction.
   * Created [`cleanup.service.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/modules/manufacturer/cleanup.service.ts) (`purgeTwinsInTx` + `deleteOrphanedAssets`) to delete dependent `scan_logs`, `transfer_tokens`, `lifecycle_events`, and `digital_twins`, then unlink orphaned PNGs in `storage/watermarked/`, `storage/qr/`, and unreferenced `storage/originals/`.
   * Implemented `deleteTwin` ([`twins.controller.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/modules/manufacturer/twins.controller.ts)), `deleteBatch` ([`batches.controller.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/modules/manufacturer/batches.controller.ts)), and `deleteProduct` ([`products.controller.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/modules/manufacturer/products.controller.ts)), wired in [`manufacturer.routes.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/modules/manufacturer/manufacturer.routes.ts).

3. **Manufacturer Delete Controls (`frontend/src/`)**:
   * Added [`deleteTwin`](file:///D:/mini_project/VeriTwin/frontend/src/api/manufacturer.ts), [`deleteBatch`](file:///D:/mini_project/VeriTwin/frontend/src/api/manufacturer.ts), and [`deleteProduct`](file:///D:/mini_project/VeriTwin/frontend/src/api/manufacturer.ts) API client methods plus response interfaces in [`src/types/api.ts`](file:///D:/mini_project/VeriTwin/frontend/src/types/api.ts).
   * Created [`src/utils/confirm.ts`](file:///D:/mini_project/VeriTwin/frontend/src/utils/confirm.ts) (`confirmDestructiveAction` + `showNotice`) supporting both React Native `Alert.alert` and Web `window.confirm` / `window.alert`.
   * Added trash/delete triggers with cascade impact warnings across:
     * [`TwinCard.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/components/ui/TwinCard.tsx) & [`twins/index.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/twins/index.tsx) (per-twin quick delete)
     * [`twins/[id].tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/twins/[id].tsx) (Danger Zone `"Delete Twin from Database"`)
     * [`(tabs)/batches.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/(tabs)/batches.tsx) (per-batch `"Delete"` button)
     * [`(tabs)/products.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/(tabs)/products.tsx) (per-product trash button)
     * [`products/[id].tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/products/[id].tsx) (`"Delete Product (N Twins)"` button)

---

## 2. Verification Summary

| Check | Result | Scope |
|---|---|---|
| Backend TypeScript (`npx tsc --noEmit`) & Build (`npm run build`) | Passed (0 errors) | `backend/api` |
| Frontend TypeScript (`npx tsc --noEmit`) & Lint (`npx expo lint`) | Passed (0 errors) | `frontend` |
| Unit Tests (`npm run test:unit`) | Passed (6 files, 29 tests) | `testing/src/unit` |
| Live E2E API Purge Test (`http://127.0.0.1:4000/api`) | Passed | Temp Product -> 2 Batches -> 2 Minted Twins + `QA_PASSED` event -> `DELETE` twin / batch / product -> `404` & PNG file removal verified |
| Web Bundle Export (`npx expo export --platform web`) | Passed (`dist/` exported) | 45 web bundles, 37 assets |
