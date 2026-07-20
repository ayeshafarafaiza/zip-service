import fs from 'node:fs';
import path from 'node:path';
import { ZipCreator } from '../src/core/zipCreator';
import { ZipExtractor } from '../src/core/zipExtractor';
import { ZipServiceError } from '../src/types';

describe('ZipExtractor', () => {
  const creator = new ZipCreator();
  const extractor = new ZipExtractor();
  const testDir = path.join(__dirname, 'temp_extractor');
  const sourceFile = path.join(testDir, 'extract_me.txt');
  const zipPath = path.join(testDir, 'test_archive.zip');
  const extractDir = path.join(testDir, 'extracted');

  beforeAll(async () => {
    if (!fs.existsSync(testDir)) {
      await fs.promises.mkdir(testDir, { recursive: true });
    }
    await fs.promises.writeFile(sourceFile, 'test extraction');
    await creator.create(sourceFile, zipPath);
  });

  afterAll(async () => {
    await fs.promises.rm(testDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    if (fs.existsSync(extractDir)) {
      await fs.promises.rm(extractDir, { recursive: true, force: true });
    }
  });

  it('should extract a zip file successfully', async () => {
    const result = await extractor.extract(zipPath, extractDir);
    expect(result.targetDir).toBe(extractDir);
    expect(result.extractedFiles.length).toBeGreaterThan(0);
    const extractedFile = path.join(extractDir, 'extract_me.txt');
    expect(fs.existsSync(extractedFile)).toBe(true);
  });

  it('should read file as text from zip', async () => {
    const text = await extractor.readFileAsText(zipPath, 'extract_me.txt');
    expect(text).toBe('test extraction');
  });

  it('should throw an error when zip does not exist', async () => {
    const invalidZip = path.join(testDir, 'no.zip');
    await expect(extractor.extract(invalidZip, extractDir)).rejects.toThrow(ZipServiceError);
  });
});
