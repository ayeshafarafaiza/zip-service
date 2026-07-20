import fs from 'node:fs';
import path from 'node:path';
import { Archiver } from 'archiver';
const archiver = require('archiver');
import { ZipOptions, ZipResult, ZipServiceError } from '../types';
import { ensureDirExistsAsync, fileExistsAsync } from '../utils/fileUtils';

/**
 * Modul inti untuk zip file.
 */
export class ZipCreator {
  /**
   * Membuat file zip dari sebuah file atau folder.
   */
  public async create(
    sourcePath: string,
    outputPath: string,
    options: ZipOptions = {},
  ): Promise<ZipResult> {
    const { overwrite = true, flattenRoot = true, compressionLevel = 6, emitter } = options;

    await this.validateWritableTarget(outputPath, overwrite);
    await ensureDirExistsAsync(path.dirname(outputPath));

    const sourceExists = await fileExistsAsync(sourcePath);
    if (!sourceExists) {
      throw new ZipServiceError(`Source path not found: ${sourcePath}`, 'SOURCE_NOT_FOUND');
    }

    const outputStream = fs.createWriteStream(outputPath);
    const archive: Archiver = archiver('zip', {
      zlib: { level: compressionLevel },
    });

    return new Promise((resolve, reject) => {
      let fileCount = 0;

      outputStream.on('close', () => {
        resolve({
          outputPath,
          fileCount,
          sizeBytes: archive.pointer(),
        });
      });

      archive.on('warning', (err: any) => {
        if (emitter) {
          emitter.emit('warning', err);
        }
      });

      archive.on('error', (err: any) => {
        reject(new ZipServiceError('Failed to create zip archive', 'UNKNOWN', err));
      });

      archive.on('entry', (entryData: any) => {
        fileCount++;
        if (emitter) {
          emitter.emit('entry', { name: entryData.name });
        }
      });

      archive.pipe(outputStream);

      this.addSourceToArchive(archive, sourcePath, flattenRoot)
        .then(() => archive.finalize())
        .catch(reject);
    });
  }

  /**
   * Membuat file zip khusus untuk satu file tunggal. (Fungsi alias untuk create)
   */
  public async createFile(
    sourcePath: string,
    outputPath: string,
    options: ZipOptions = {},
  ): Promise<ZipResult> {
    return this.create(sourcePath, outputPath, options);
  }

  /**
   * Menggabungkan banyak file atau folder ke dalam satu file zip sekaligus.
   */
  public async createMultiple(
    sourcePaths: string[],
    outputPath: string,
    options: ZipOptions = {},
  ): Promise<ZipResult> {
    const { overwrite = true, flattenRoot, compressionLevel = 6, emitter } = options;

    const missingChecks = await Promise.all(sourcePaths.map((p) => fileExistsAsync(p)));
    const missing = sourcePaths.filter((_, idx) => !missingChecks[idx]);

    if (missing.length > 0) {
      throw new ZipServiceError(
        `Source paths not found: ${missing.join(', ')}`,
        'SOURCE_NOT_FOUND',
      );
    }

    await this.validateWritableTarget(outputPath, overwrite);
    await ensureDirExistsAsync(path.dirname(outputPath));

    const outputStream = fs.createWriteStream(outputPath);
    const archive: Archiver = archiver('zip', {
      zlib: { level: compressionLevel },
    });

    return new Promise((resolve, reject) => {
      let fileCount = 0;

      outputStream.on('close', () => {
        resolve({
          outputPath,
          fileCount,
          sizeBytes: archive.pointer(),
        });
      });

      archive.on('warning', (err: any) => {
        if (emitter) {
          emitter.emit('warning', err);
        }
      });

      archive.on('error', (err: any) => {
        reject(new ZipServiceError('Failed to create multiple zip archive', 'UNKNOWN', err));
      });

      archive.on('entry', (entryData: any) => {
        fileCount++;
        if (emitter) {
          emitter.emit('entry', { name: entryData.name });
        }
      });

      archive.pipe(outputStream);

      const processSources = async () => {
        for (const sourcePath of sourcePaths) {
          await this.addSourceToArchive(archive, sourcePath, flattenRoot ?? false);
        }
        await archive.finalize();
      };

      processSources().catch(reject);
    });
  }

  private async addSourceToArchive(
    archive: Archiver,
    sourcePath: string,
    flattenRoot: boolean,
  ): Promise<void> {
    const stat = await fs.promises.stat(sourcePath);

    if (stat.isDirectory()) {
      archive.directory(sourcePath, flattenRoot ? false : path.basename(sourcePath));
      return;
    }

    archive.file(sourcePath, { name: path.basename(sourcePath) });
  }

  private async validateWritableTarget(outputPath: string, overwrite: boolean): Promise<void> {
    const exists = await fileExistsAsync(outputPath);
    if (exists && !overwrite) {
      throw new ZipServiceError(
        `Target output file already exists: ${outputPath}`,
        'TARGET_EXISTS',
      );
    }
  }
}
