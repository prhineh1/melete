import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export function normalizeUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  parsed.hash = "";
  return parsed.toString();
}

export function hashUrl(url: string): string {
  const normalized = normalizeUrl(url);
  return createHash("sha1").update(normalized).digest("hex");
}

export function urlToFilename(url: string): string {
  return `${hashUrl(url)}.html`;
}

export async function ensureDir(dirPath: string): Promise<void> {
  await mkdir(dirPath, { recursive: true });
}

export async function createSeedFile(
  data: unknown,
  outputPath: string,
  exportName: string
): Promise<void> {
  await ensureDir(dirname(outputPath));
  const content = `export const ${exportName} = ${JSON.stringify(data)};`;
  await writeFile(outputPath, content, "utf8");
}
