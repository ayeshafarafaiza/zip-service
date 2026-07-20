import fs from 'node:fs';
import path from 'node:path';
import { ZipService } from '../src/services/zipService';

describe('ZipService', () => {
  const zipService = new ZipService();
  const testDir = path.join(__dirname, 'temp_service');
  const sourceFile = path.join(testDir, 'hello.txt');
  const zipPath = path.join(testDir, 'service_test.zip');
  const extractPath = path.join(testDir, 'out');

  beforeAll(async () => {
    if (!fs.existsSync(testDir)) {
      await fs.promises.mkdir(testDir, { recursive: true });
    }
    await fs.promises.writeFile(sourceFile, 'hello zip service');
  });

  afterAll(async () => {
    await fs.promises.rm(testDir, { recursive: true, force: true });
  });

  it('should zip and extract file using service', async () => {
    const zipResult = await zipService.zip(sourceFile, zipPath);
    expect(zipResult.outputPath).toBe(zipPath);
    expect(fs.existsSync(zipPath)).toBe(true);

    const extResult = await zipService.extract(zipPath, extractPath);
    expect(extResult.extractedFiles.length).toBeGreaterThan(0);
    expect(fs.existsSync(path.join(extractPath, 'hello.txt'))).toBe(true);
  });
});
