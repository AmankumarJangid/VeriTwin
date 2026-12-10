import { PoolClient } from 'pg';
import { pool } from '../../db/pool';
import * as storage from '../../services/storage';
import { resourceInCirculation } from '../../utils/errors';

export interface TwinAssetRefs {
  original_logo_url: string;
  watermarked_logo_url: string;
  fallback_qr_url: string;
}

/**
 * Prevents accidental deletion of twins that have entered retail/consumer custody
 * unless the caller explicitly sets force=true.
 */
export async function assertDeletionAllowed(
  client: PoolClient,
  twinIds: string[],
  force: boolean,
): Promise<void> {
  if (force || twinIds.length === 0) return;

  const statusRes = await client.query<{ status: string; count: string }>(
    `SELECT status, COUNT(*) AS count
     FROM digital_twins
     WHERE id = ANY($1::uuid[])
       AND status IN ('IN_TRANSIT', 'IN_RETAIL', 'SOLD')
     GROUP BY status`,
    [twinIds],
  );

  if (statusRes.rows.length === 0) return;

  const breakdown: Record<string, number> = {};
  let circulatedCount = 0;
  for (const row of statusRes.rows) {
    const n = parseInt(row.count, 10);
    breakdown[row.status] = n;
    circulatedCount += n;
  }

  throw resourceInCirculation(circulatedCount, breakdown);
}

function extractFilename(assetUrl: string | null | undefined): string | null {
  if (!assetUrl) return null;
  const clean = assetUrl.split('?')[0];
  const parts = clean.split('/');
  const last = parts[parts.length - 1];
  return last || null;
}

/**
 * Deletes digital_twins and all dependent child rows (scan_logs, transfer_tokens,
 * lifecycle_events) inside an active DB transaction. Returns deleted asset refs
 * so orphaned files on disk can be removed after COMMIT.
 */
export async function purgeTwinsInTx(
  client: PoolClient,
  twinIds: string[],
): Promise<TwinAssetRefs[]> {
  if (twinIds.length === 0) return [];

  const assetRes = await client.query<TwinAssetRefs>(
    `SELECT original_logo_url, watermarked_logo_url, fallback_qr_url
     FROM digital_twins
     WHERE id = ANY($1::uuid[])`,
    [twinIds],
  );

  // Scoped to this transaction only; append-only immutability remains enforced everywhere else.
  await client.query(`SET LOCAL veritwin.allow_cascade_purge = 'on'`);
  await client.query(`DELETE FROM scan_logs WHERE twin_id = ANY($1::uuid[])`, [twinIds]);
  await client.query(`DELETE FROM transfer_tokens WHERE twin_id = ANY($1::uuid[])`, [twinIds]);
  await client.query(`DELETE FROM lifecycle_events WHERE twin_id = ANY($1::uuid[])`, [twinIds]);
  await client.query(`DELETE FROM digital_twins WHERE id = ANY($1::uuid[])`, [twinIds]);

  return assetRes.rows;
}

/**
 * Removes watermarked/QR PNG files for deleted twins, plus original logo files
 * that are no longer referenced by any remaining twin.
 */
export async function deleteOrphanedAssets(assets: TwinAssetRefs[]): Promise<void> {
  if (assets.length === 0) return;

  const originalUrls = new Set<string>();
  for (const a of assets) {
    const wmFile = extractFilename(a.watermarked_logo_url);
    if (wmFile) storage.deleteFile('watermarked', wmFile);

    const qrFile = extractFilename(a.fallback_qr_url);
    if (qrFile) storage.deleteFile('qr', qrFile);

    if (a.original_logo_url) originalUrls.add(a.original_logo_url);
  }

  for (const origUrl of originalUrls) {
    try {
      const refCheck = await pool.query(
        `SELECT 1 FROM digital_twins WHERE original_logo_url = $1 LIMIT 1`,
        [origUrl],
      );
      if (refCheck.rows.length === 0) {
        const origFile = extractFilename(origUrl);
        if (origFile) storage.deleteFile('originals', origFile);
      }
    } catch {
      // Non-fatal file cleanup
    }
  }
}
