import { EventEmitter } from 'node:events';

/**
 * Opsi standar untuk pengaturan pembuatan zip.
 */
export interface ZipOptions {
  flattenRoot?: boolean;
  overwrite?: boolean;
  compressionLevel?: number;
  emitter?: EventEmitter;
}

/**
 * Opsi standar untuk pengaturan ekstraksi zip.
 */
export interface ExtractOptions {
  overwrite?: boolean;
  createTargetDir?: boolean;
  password?: string;
  emitter?: EventEmitter;
}

/**
 * Konfigurasi untuk pemrosesan direktori secara otomatis (batch).
 */
export interface BatchProcessOptions {
  sourceZipDir?: string;
  sourceExtractDir?: string;
  outZipDir?: string;
  outExtractDir?: string;
}

/**
 * Objek hasil dari proses kompresi zip.
 */
export interface ZipResult {
  outputPath: string;
  fileCount: number;
  sizeBytes: number;
}

/**
 * Informasi detail tentang file atau folder di dalam zip.
 */
export interface ZipEntryInfo {
  name: string;
  isDirectory: boolean;
  size: number;
}

/**
 * Objek hasil dari proses ekstraksi.
 */
export interface ExtractResult {
  targetDir: string;
  extractedFiles: string[];
}

/**
 * Custom error untuk melacak error spesifik di ZipService.
 */
export class ZipServiceError extends Error {
  constructor(
    message: string,
    public readonly code: 'SOURCE_NOT_FOUND' | 'INVALID_ZIP' | 'TARGET_EXISTS' | 'UNKNOWN',
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'ZipServiceError';
  }
}
