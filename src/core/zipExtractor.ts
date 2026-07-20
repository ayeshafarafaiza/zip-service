import fs from 'node:fs';
import path from 'node:path';
import unzipper from 'unzipper';
import { ExtractOptions, ExtractResult, ZipServiceError, ZipEntryInfo } from '../types';
import { PassThrough } from 'node:stream';
import { ensureDirExistsAsync, fileExistsAsync } from '../utils/fileUtils';

/**
 * Modul inti untuk menangani extract (unzip) file.
 */
export class ZipExtractor {
  /**
   * Mengekstrak seluruh isi file zip ke sebuah folder.
   */
  public async extract(
    zipPath: string,
    targetDir: string,
    options: ExtractOptions = {},
  ): Promise<ExtractResult> {
    const { overwrite = true, createTargetDir = true, password, emitter } = options;
    const zipExists = await fileExistsAsync(zipPath);

    if (!zipExists) {
      throw new ZipServiceError(`ZIP file not found: ${zipPath}`, 'SOURCE_NOT_FOUND');
    }

    if (createTargetDir) {
      await ensureDirExistsAsync(targetDir);
    }

    const directory = await unzipper.Open.file(zipPath).catch((err) => {
      throw new ZipServiceError('Failed to open ZIP file', 'INVALID_ZIP', err);
    });

    const extractedFiles: string[] = [];
    const resolvedTargetDir = path.resolve(targetDir);

    for (const file of directory.files) {
      const isDir = file.type === 'Directory';

      if (emitter) {
        emitter.emit('entry', { name: file.path, isDirectory: isDir, size: file.uncompressedSize });
      }

      /** Filter keamanan: mencegah celah Zip Slip (path traversal) */
      const fullPath = path.resolve(targetDir, file.path);
      if (!fullPath.startsWith(resolvedTargetDir + path.sep)) {
        continue;
      }

      if (isDir) {
        await ensureDirExistsAsync(fullPath);
      } else {
        await ensureDirExistsAsync(path.dirname(fullPath));
        if (!overwrite && (await fileExistsAsync(fullPath))) {
          continue;
        }

        extractedFiles.push(fullPath);
        await new Promise<void>((resolve, reject) => {
          const rs = file.stream(password);
          const ws = fs.createWriteStream(fullPath);
          rs.on('error', reject);
          ws.on('error', reject);
          ws.on('finish', () => {
            if (emitter) {
              emitter.emit(
                'extract',
                { name: file.path, isDirectory: false, size: file.uncompressedSize },
                fullPath,
              );
            }
            resolve();
          });
          rs.pipe(ws);
        });
      }
    }
    return { targetDir, extractedFiles };
  }

  /**
   * Mengambil satu file spesifik dari dalam zip.
   */
  public async extractFile(
    zipPath: string,
    fileName: string,
    targetPath: string,
    options: ExtractOptions = {},
  ): Promise<void> {
    const { overwrite = true, password, emitter } = options;
    const directory = await unzipper.Open.file(zipPath).catch((err) => {
      throw new ZipServiceError('Failed to open ZIP file', 'INVALID_ZIP', err);
    });

    const file = directory.files.find((f) => f.path === fileName && f.type === 'File');
    if (!file) {
      throw new ZipServiceError(
        `File ${fileName} not found inside ZIP archive`,
        'SOURCE_NOT_FOUND',
      );
    }

    await ensureDirExistsAsync(path.dirname(targetPath));
    if (!overwrite && (await fileExistsAsync(targetPath))) {
      return;
    }

    if (emitter) {
      emitter.emit('entry', { name: file.path, isDirectory: false, size: file.uncompressedSize });
    }

    await new Promise<void>((resolve, reject) => {
      const rs = file.stream(password);
      const ws = fs.createWriteStream(targetPath);
      rs.on('error', reject);
      ws.on('error', reject);
      ws.on('finish', () => {
        if (emitter) {
          emitter.emit(
            'extract',
            { name: file.path, isDirectory: false, size: file.uncompressedSize },
            targetPath,
          );
        }
        resolve();
      });
      rs.pipe(ws);
    });
  }

  /**
   * Langsung membaca isi file teks dari dalam zip tanpa menyimpannya.
   */
  public async readFileAsText(zipPath: string, fileName: string): Promise<string> {
    const directory = await unzipper.Open.file(zipPath).catch((err) => {
      throw new ZipServiceError('Failed to open ZIP file', 'INVALID_ZIP', err);
    });

    const file = directory.files.find((f) => f.path === fileName && f.type === 'File');
    if (!file) {
      throw new ZipServiceError(
        `File ${fileName} not found inside ZIP archive`,
        'SOURCE_NOT_FOUND',
      );
    }

    const buffer = await file.buffer();
    return buffer.toString('utf-8');
  }

  /**
   * Menampilkan daftar semua path file/folder di dalam zip tanpa mengekstrak.
   */
  public async listContents(zipPath: string): Promise<string[]> {
    const directory = await unzipper.Open.file(zipPath).catch((err) => {
      throw new ZipServiceError('Failed to open ZIP file', 'INVALID_ZIP', err);
    });
    return directory.files.map((f) => f.path);
  }

  /**
   * Mengambil detail lengkap tiap file/folder di dalam zip (seperti ukuran asli).
   */
  public async getEntries(zipPath: string, options: ExtractOptions = {}): Promise<ZipEntryInfo[]> {
    const directory = await unzipper.Open.file(zipPath).catch((err) => {
      throw new ZipServiceError('Failed to open ZIP file', 'INVALID_ZIP', err);
    });

    const entries: ZipEntryInfo[] = directory.files.map((file) => {
      const info = {
        name: file.path,
        isDirectory: file.type === 'Directory',
        size: file.uncompressedSize,
      };
      if (options.emitter) {
        options.emitter.emit('entry', info);
      }
      return info;
    });
    return entries;
  }

  /**
   * Mengubah satu file di dalam zip menjadi data stream langsung (tanpa simpan disk).
   */
  public async streamFile(
    zipPath: string,
    entryPath: string,
    options: ExtractOptions = {},
  ): Promise<PassThrough> {
    const directory = await unzipper.Open.file(zipPath).catch((err) => {
      throw new ZipServiceError('Failed to open ZIP file', 'INVALID_ZIP', err);
    });

    const file = directory.files.find((f) => f.path === entryPath && f.type === 'File');
    if (!file) {
      throw new ZipServiceError(
        `File ${entryPath} not found inside ZIP archive`,
        'SOURCE_NOT_FOUND',
      );
    }

    if (options.emitter) {
      options.emitter.emit('entry', {
        name: file.path,
        isDirectory: false,
        size: file.uncompressedSize,
      });
    }

    const pt = new PassThrough();
    file.stream(options.password).pipe(pt);
    return pt;
  }

  /**
   * Hanya mengekstrak satu sub-folder spesifik dari dalam zip.
   */
  public async extractFolder(
    zipPath: string,
    folderPath: string,
    targetDir: string,
    options: ExtractOptions = {},
  ): Promise<ExtractResult> {
    const { overwrite = true, password, emitter } = options;
    const directory = await unzipper.Open.file(zipPath).catch((err) => {
      throw new ZipServiceError('Failed to open ZIP file', 'INVALID_ZIP', err);
    });

    await ensureDirExistsAsync(targetDir);
    const resolvedTargetDir = path.resolve(targetDir);
    const targetFolderPrefix = folderPath.endsWith('/') ? folderPath : `${folderPath}/`;
    const filesToExtract = directory.files.filter((f) => f.path.startsWith(targetFolderPrefix));

    const extractedFiles: string[] = [];

    for (const file of filesToExtract) {
      const relativePath = file.path.slice(targetFolderPrefix.length);
      if (!relativePath) {
        continue;
      }

      /** Filter keamanan: mencegah celah Zip Slip (path traversal) */
      const fullPath = path.resolve(targetDir, relativePath);
      if (!fullPath.startsWith(resolvedTargetDir + path.sep)) {
        continue;
      }

      const isDir = file.type === 'Directory';
      if (emitter) {
        emitter.emit('entry', { name: file.path, isDirectory: isDir, size: file.uncompressedSize });
      }

      if (isDir) {
        await ensureDirExistsAsync(fullPath);
      } else {
        await ensureDirExistsAsync(path.dirname(fullPath));
        if (!overwrite && (await fileExistsAsync(fullPath))) {
          continue;
        }

        extractedFiles.push(fullPath);
        await new Promise<void>((resolve, reject) => {
          const rs = file.stream(password);
          const ws = fs.createWriteStream(fullPath);
          rs.on('error', reject);
          ws.on('error', reject);
          ws.on('finish', () => {
            if (emitter) {
              emitter.emit(
                'extract',
                { name: file.path, isDirectory: false, size: file.uncompressedSize },
                fullPath,
              );
            }
            resolve();
          });
          rs.pipe(ws);
        });
      }
    }
    return { targetDir, extractedFiles };
  }
}
