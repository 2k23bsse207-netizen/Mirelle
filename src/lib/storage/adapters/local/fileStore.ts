import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export interface LocalDataPaths {
  rootDir: string;
  dbDir: string;
  uploadsDir: string;
  imageUploadsDir: string;
  modelUploadsDir: string;
  backupsDir: string;
  productsFile: string;
  modelsFile: string;
  mediaFile: string;
  configFile: string;
  backupsIndexFile: string;
}

const DEFAULT_DATA_DIR_NAME = '.mirelle-data';

export function resolveLocalDataPaths(): LocalDataPaths {
  const configured = process.env.LOCAL_DATA_DIR?.trim();
  const rootDir = configured
    ? path.resolve(configured)
    : path.resolve(process.cwd(), DEFAULT_DATA_DIR_NAME);

  // Never allow local persistence storage to resolve inside /public.
  const publicDir = path.resolve(process.cwd(), 'public');
  if (rootDir === publicDir || rootDir.startsWith(publicDir + path.sep)) {
    throw new Error('LOCAL_DATA_DIR must be outside the public/ directory.');
  }

  const dbDir = path.join(rootDir, 'db');
  const uploadsDir = path.join(rootDir, 'uploads');
  const imageUploadsDir = path.join(uploadsDir, 'images');
  const modelUploadsDir = path.join(uploadsDir, 'models');
  const backupsDir = path.join(rootDir, 'backups');

  return {
    rootDir,
    dbDir,
    uploadsDir,
    imageUploadsDir,
    modelUploadsDir,
    backupsDir,
    productsFile: path.join(dbDir, 'products.json'),
    modelsFile: path.join(dbDir, 'models.json'),
    mediaFile: path.join(dbDir, 'media.json'),
    configFile: path.join(dbDir, 'config.json'),
    backupsIndexFile: path.join(backupsDir, 'index.json'),
  };
}

export function resolveSafeChildPath(baseDir: string, relativeKey: string): string {
  if (!relativeKey || typeof relativeKey !== 'string') {
    throw new Error('Invalid storage key.');
  }
  if (relativeKey.includes('\0') || path.isAbsolute(relativeKey)) {
    throw new Error('Unsafe storage path rejected.');
  }
  const normalizedBase = path.resolve(baseDir);
  const resolved = path.resolve(normalizedBase, relativeKey);
  if (!resolved.startsWith(normalizedBase + path.sep)) {
    throw new Error('Path traversal attempt rejected.');
  }
  return resolved;
}

export async function ensureLocalDirs(paths: LocalDataPaths): Promise<void> {
  await Promise.all([
    fs.mkdir(paths.dbDir, { recursive: true }),
    fs.mkdir(paths.imageUploadsDir, { recursive: true }),
    fs.mkdir(paths.modelUploadsDir, { recursive: true }),
    fs.mkdir(paths.backupsDir, { recursive: true }),
  ]);
}

export async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      return fallback;
    }
    throw err;
  }
}

export async function writeJsonFileAtomic(filePath: string, data: unknown): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`
  );
  const serialized = `${JSON.stringify(data, null, 2)}\n`;
  await fs.writeFile(tempPath, serialized, { encoding: 'utf8', mode: 0o600 });
  await fs.rename(tempPath, filePath);
}

export async function writeBinaryFileAtomic(filePath: string, buffer: Buffer): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`
  );
  await fs.writeFile(tempPath, buffer, { mode: 0o600 });
  await fs.rename(tempPath, filePath);
}

export function sha256Hex(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

const globalMutexState = globalThis as typeof globalThis & {
  __mirelleLocalDbQueue?: Promise<unknown>;
};

export function withLocalDbLock<T>(operation: () => Promise<T>): Promise<T> {
  const previous = globalMutexState.__mirelleLocalDbQueue ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(operation);
  globalMutexState.__mirelleLocalDbQueue = next.catch(() => undefined);
  return next;
}
