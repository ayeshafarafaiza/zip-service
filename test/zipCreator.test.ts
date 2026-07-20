import fs from 'node:fs';
import path from 'node:path';
import { ZipCreator } from '../src/core/zipCreator';
import { ZipServiceError } from '../src/types';

describe('ZipCreator', () => {
  const creator = new ZipCreator();
  const testDir = path.join(__dirname, 'temp_creator');
  const sourceFile = path.join(testDir, 'test.txt');
  const outZip = path.join(testDir, 'out.zip');

  beforeAll(async () => {
    if (!fs.existsSync(testDir)) {
      await fs.promises.mkdir(testDir, { recursive: true });
    }
    await fs.promises.writeFile(sourceFile, 'hello world');
  });

  afterAll(async () => {
    await fs.promises.rm(testDir, { recursive: true, force: true });
  });

  afterEach(async () => {
    if (fs.existsSync(outZip)) {
      await fs.promises.unlink(outZip);
    }
  });

  it('should create a zip file successfully', async () => {
    const result = await creator.create(sourceFile, outZip);
    expect(result.outputPath).toBe(outZip);
    expect(result.fileCount).toBeGreaterThan(0);
    expect(fs.existsSync(outZip)).toBe(true);
  });

  it('should throw an error if source path does not exist', async () => {
    const invalidSource = path.join(testDir, 'does_not_exist.txt');
    await expect(creator.create(invalidSource, outZip)).rejects.toThrow(ZipServiceError);
  });

  it('should not overwrite if overwrite option is false', async () => {
    await creator.create(sourceFile, outZip);
    await expect(creator.create(sourceFile, outZip, { overwrite: false })).rejects.toThrow(ZipServiceError);
  });
});
