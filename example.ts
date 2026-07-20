import path from 'node:path';
import { ZipService } from './src';

async function runSimulation() {
  console.log('MEMULAI DEMO ZIP SERVICE\n');
  const zipService = new ZipService();

  /** Folder utama */
  const rootDir = path.join(__dirname, 'all-file');
  const outputDir = path.join(__dirname, 'all-file-output');

  try {
    /** MENGOMPRESI SATU FOLDER UTUH (Manual) */
    console.log('Mengompresi Satu Folder Spesifik');
    const folderTarget = path.join(rootDir, 'source-zip');
    const outputFolderZip = path.join(outputDir, 'hasil-zip-folder.zip');
    const zipResult = await zipService.zip(folderTarget, outputFolderZip);

    console.log(`Berhasil! Folder di-zip menjadi: ${path.basename(zipResult.outputPath)}`);
    console.log(`Total isi di dalamnya: ${zipResult.fileCount} file/folder\n`);

    /** SIMULASI BATCH */
    console.log('Menjalankan Batch Processing Otomatis');
    const results = await zipService.processBatchDirectory(rootDir, outputDir);

    console.log('HASIL BATCH ZIPPING:');
    results.zipped.forEach((res, idx) => {
      console.log(`${idx + 1}. Dibuat: ${path.basename(res.outputPath)}`);
    });

    console.log('HASIL BATCH EXTRACTING:');
    results.extracted.forEach((res, idx) => {
      console.log(`${idx + 1}. Diekstrak ke folder: ${path.basename(res.targetDir)}`);
    });

    console.log('\nSemua simulasi berhasil 100%! Silakan periksa folder "all-file-output".');
  } catch (error) {
    console.error('Terjadi kesalahan:', error);
  }
}

runSimulation();
