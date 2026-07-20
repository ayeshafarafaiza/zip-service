import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import {
  ZipOptions,
  ExtractOptions,
  ZipResult,
  ExtractResult,
  ZipServiceError,
  ZipEntryInfo,
  BatchProcessOptions,
} from '../types';
import { ZipCreator } from '../core/zipCreator';
import { ZipExtractor } from '../core/zipExtractor';
import { ensureDirExistsAsync, fileExistsAsync } from '../utils/fileUtils';

/**
 * Service utama untuk mengurus semua fitur ZIP.
 * Menggabungkan modul ZipCreator dan ZipExtractor jadi satu, plus ditambah fitur pemrosesan massal (batch).
 */
export class ZipService extends EventEmitter {
  private zipCreator: ZipCreator;
  private zipExtractor: ZipExtractor;

  constructor() {
    super();
    this.zipCreator = new ZipCreator();
    this.zipExtractor = new ZipExtractor();
  }

  /**
   * Membuat file zip dari sebuah folder utuh atau sebuah file.
   */
  async zip(sourcePath: string, outputPath: string, options: ZipOptions = {}): Promise<ZipResult> {
    return this.zipCreator.create(sourcePath, outputPath, { ...options, emitter: this });
  }

  /**
   * Alias untuk fungsi zip, bedanya dipakai khusus jika inputnya cuma 1 file.
   */
  async zipFile(
    sourcePath: string,
    outputPath: string,
    options: ZipOptions = {},
  ): Promise<ZipResult> {
    return this.zipCreator.create(sourcePath, outputPath, { ...options, emitter: this });
  }

  /**
   * Menyatukan banyak file dan folder ke dalam satu file zip sekaligus.
   */
  async zipMultiple(
    sourcePaths: string[],
    outputPath: string,
    options: ZipOptions = {},
  ): Promise<ZipResult> {
    return this.zipCreator.createMultiple(sourcePaths, outputPath, { ...options, emitter: this });
  }

  /**
   * Mengekstrak / membongkar isi file zip sepenuhnya ke sebuah folder.
   */
  async extract(
    zipPath: string,
    targetDir: string,
    options: ExtractOptions = {},
  ): Promise<ExtractResult> {
    return this.zipExtractor.extract(zipPath, targetDir, { ...options, emitter: this });
  }

  /**
   * Membongkar cuma 1 file tertentu dari dalam zip (tidak membongkar semuanya).
   */
  async extractFile(
    zipPath: string,
    fileName: string,
    targetPath: string,
    options: ExtractOptions = {},
  ): Promise<void> {
    return this.zipExtractor.extractFile(zipPath, fileName, targetPath, {
      ...options,
      emitter: this,
    });
  }

  /**
   * Membaca isi file teks di dalam zip secara instan tanpa perlu disimpan ke disk.
   */
  async readFileAsText(zipPath: string, fileName: string): Promise<string> {
    return this.zipExtractor.readFileAsText(zipPath, fileName);
  }

  /**
   * Mengintip semua daftar nama file dan folder di dalam zip tanpa mengekstraknya.
   */
  async listContents(zipPath: string): Promise<string[]> {
    return this.zipExtractor.listContents(zipPath);
  }

  /**
   * Mendapatkan ukuran dan detail lengkap setiap file/folder di dalam zip secara instan.
   */
  async getEntries(zipPath: string, options: ExtractOptions = {}): Promise<ZipEntryInfo[]> {
    return this.zipExtractor.getEntries(zipPath, { ...options, emitter: this });
  }

  /**
   * Mengalirkan data satu file di dalam zip menjadi read stream.
   */
  async streamFile(
    zipPath: string,
    entryPath: string,
    options: ExtractOptions = {},
  ): Promise<PassThrough> {
    return this.zipExtractor.streamFile(zipPath, entryPath, { ...options, emitter: this });
  }

  /**
   * Mengekstrak secara khusus satu sub-folder tertentu dari dalam zip.
   */
  async extractFolder(
    zipPath: string,
    folderPath: string,
    targetDir: string,
    options: ExtractOptions = {},
  ): Promise<ExtractResult> {
    return this.zipExtractor.extractFolder(zipPath, folderPath, targetDir, {
      ...options,
      emitter: this,
    });
  }

  /**
   * Fitur otomasi (batch) pintar: mencari semua sub-folder untuk di-zip, dan mengekstrak semua file zip secara sekaligus.
   */
  async processBatchDirectory(
    rootDir: string,
    outputDir: string,
    options: BatchProcessOptions = {},
  ): Promise<{ zipped: ZipResult[]; extracted: ExtractResult[] }> {
    const rootExists = await fileExistsAsync(rootDir);
    if (!rootExists) {
      throw new ZipServiceError(`Root directory not found: ${rootDir}`, 'SOURCE_NOT_FOUND');
    }

    await ensureDirExistsAsync(outputDir);

    const results = {
      zipped: [] as ZipResult[],
      extracted: [] as ExtractResult[],
    };

    const sourceZipDir = options.sourceZipDir || path.join(rootDir, 'source-zip');
    const sourceExtractDir = options.sourceExtractDir || path.join(rootDir, 'source-extract');
    const outZipDir = options.outZipDir || path.join(outputDir, 'hasil-zip');
    const outExtractDir = options.outExtractDir || path.join(outputDir, 'hasil-extract');

    /** Proses zip otomatis */
    const sourceZipExists = await fileExistsAsync(sourceZipDir);
    if (sourceZipExists) {
      await ensureDirExistsAsync(outZipDir);

      const itemsToZip = await fs.promises.readdir(sourceZipDir, { withFileTypes: true });
      for (const item of itemsToZip) {
        const itemPath = path.join(sourceZipDir, item.name);
        const zipOutputPath = path.join(outZipDir, `${item.name}.zip`);
        const zipResult = await this.zip(itemPath, zipOutputPath);
        results.zipped.push(zipResult);
      }
    }

    /** Proses ekstrak otomatis */
    const sourceExtractExists = await fileExistsAsync(sourceExtractDir);
    if (sourceExtractExists) {
      await ensureDirExistsAsync(outExtractDir);

      const itemsToExtract = await fs.promises.readdir(sourceExtractDir, { withFileTypes: true });
      for (const item of itemsToExtract) {
        if (item.isFile() && item.name.toLowerCase().endsWith('.zip')) {
          const itemPath = path.join(sourceExtractDir, item.name);
          const folderName = item.name.replace(/\.zip$/i, '');
          const extractOutputDir = path.join(outExtractDir, folderName);
          const extractResult = await this.extract(itemPath, extractOutputDir);
          results.extracted.push(extractResult);
        }
      }
    }

    return results;
  }
}
