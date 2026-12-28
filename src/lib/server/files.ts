import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export const dataDir = (): string => process.env.KEEPUP_DATA_DIR || join(process.cwd(), "data");

export async function readIfPresent(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** Write then rename, so a crash never leaves a half-written file behind. */
export async function writeAtomic(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  await writeFile(temporary, content, "utf8");
  await rename(temporary, path);
}

const queues = new Map<string, Promise<unknown>>();

/** Runs tasks on the same file one after another, so a read-then-write cannot be interleaved. */
export function withFileLock<T>(path: string, task: () => Promise<T>): Promise<T> {
  const result = (queues.get(path) ?? Promise.resolve()).then(task);
  queues.set(path, result.catch(() => {}));
  return result;
}
