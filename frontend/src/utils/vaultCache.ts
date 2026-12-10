import { storage } from '@/utils/storage';
import { VaultItem } from '@/api/consumer';
import { TwinView } from '@/types/api';

interface CachedEntry<T> {
  cachedAt: string;
  data: T;
}

const vaultListKey = (userId: string) => `vt_vault_list_${userId}`;
const vaultItemKey = (userId: string, twinId: string) => `vt_vault_item_${userId}_${twinId}`;

/**
 * Stores the consumer's vault list per user_id for offline read-only access.
 */
export async function saveCachedVault(userId: string, items: VaultItem[]): Promise<void> {
  const payload: CachedEntry<VaultItem[]> = {
    cachedAt: new Date().toISOString(),
    data: items,
  };
  await storage.setItem(vaultListKey(userId), JSON.stringify(payload));
}

export async function loadCachedVault(userId: string): Promise<CachedEntry<VaultItem[]> | null> {
  const raw = await storage.getItem(vaultListKey(userId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CachedEntry<VaultItem[]>;
  } catch {
    return null;
  }
}

/**
 * Stores an individual consumer ownership certificate (TwinView) per user_id.
 */
export async function saveCachedCertificate(userId: string, twin: TwinView): Promise<void> {
  const payload: CachedEntry<TwinView> = {
    cachedAt: new Date().toISOString(),
    data: twin,
  };
  await storage.setItem(vaultItemKey(userId, twin.twin_id), JSON.stringify(payload));
}

export async function loadCachedCertificate(
  userId: string,
  twinId: string
): Promise<CachedEntry<TwinView> | null> {
  const raw = await storage.getItem(vaultItemKey(userId, twinId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CachedEntry<TwinView>;
  } catch {
    return null;
  }
}
