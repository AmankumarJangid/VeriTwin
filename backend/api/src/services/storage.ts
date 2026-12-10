import fs from 'fs';
import path from 'path';
import { env } from '../config/env';

/**
 * Storage provider abstraction so local disk can be swapped for S3/R2
 * without altering twin creation or cleanup controllers.
 */
export interface StorageProvider {
  saveFile(dir: string, filename: string, buffer: Buffer): void;
  getFilePath(dir: string, filename: string): string;
  buildUrl(kind: string, filename: string): string;
  deleteFile(dir: string, filename: string): void;
}

class LocalDiskStorageProvider implements StorageProvider {
  saveFile(dir: string, filename: string, buffer: Buffer): void {
    const targetDir = path.join(env.STORAGE_DIR, dir);
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, filename), buffer);
  }

  getFilePath(dir: string, filename: string): string {
    return path.join(env.STORAGE_DIR, dir, filename);
  }

  buildUrl(kind: string, filename: string): string {
    return `${env.PUBLIC_BASE_URL}/api/assets/${kind}/${filename}`;
  }

  deleteFile(dir: string, filename: string): void {
    try {
      const fullPath = path.join(env.STORAGE_DIR, dir, filename);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    } catch {
      // Ignore deletion errors in rollback cleanup
    }
  }
}

export const storageProvider: StorageProvider = new LocalDiskStorageProvider();

export const saveFile = (dir: string, filename: string, buffer: Buffer): void =>
  storageProvider.saveFile(dir, filename, buffer);

export const getFilePath = (dir: string, filename: string): string =>
  storageProvider.getFilePath(dir, filename);

export const buildUrl = (kind: string, filename: string): string =>
  storageProvider.buildUrl(kind, filename);

export const deleteFile = (dir: string, filename: string): void =>
  storageProvider.deleteFile(dir, filename);
