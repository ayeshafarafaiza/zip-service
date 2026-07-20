import fs from 'node:fs';

/**
 * Mengecek apakah file atau folder benar-benar ada di direktori.
 */
export async function fileExistsAsync(filePath: string): Promise<boolean> {
  try {
    await fs.promises.access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Membuat folder secara otomatis (termasuk parent-nya) jika belum ada.
 */
export async function ensureDirExistsAsync(dirPath: string): Promise<void> {
  if (!(await fileExistsAsync(dirPath))) {
    await fs.promises.mkdir(dirPath, { recursive: true });
  }
}
