import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { CrawlManifest, ExtractedPhilosopher } from "../shared/types.js";
import { extractPhilosopher } from "./philosopher.js";
import { extractQuotes } from "./quote.js";
import { writeSeedFiles } from "./seeds.js";

const CRAWL_DIR = resolve(process.cwd(), "data/crawl");
const MANIFEST_PATH = join(CRAWL_DIR, "manifest.json");
const SEEDS_DIR = resolve(process.cwd(), "prisma/seeds");

async function loadManifest(): Promise<CrawlManifest> {
  try {
    const raw = await readFile(MANIFEST_PATH, "utf8");
    return JSON.parse(raw) as CrawlManifest;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      console.error(
        "Crawl manifest not found at data/crawl/manifest.json. Run 'npm run crawl' first."
      );
      process.exit(1);
    }
    throw err;
  }
}

async function main(): Promise<void> {
  const startTime = Date.now();
  const manifest = await loadManifest();
  const extracted: ExtractedPhilosopher[] = [];

  for (const entry of manifest.philosophers) {
    if (!entry.wikipediaFile) {
      continue;
    }

    let wikiHtml: string;
    try {
      wikiHtml = await readFile(join(CRAWL_DIR, entry.wikipediaFile), "utf8");
    } catch {
      continue;
    }

    const parsed = extractPhilosopher(
      wikiHtml,
      entry.wikipediaUrl,
      manifest.resolvedTitles
    );
    if (!parsed) {
      continue;
    }

    let quotes: string[] = [];
    if (entry.wikiquoteFile) {
      try {
        const quoteHtml = await readFile(
          join(CRAWL_DIR, entry.wikiquoteFile),
          "utf8"
        );
        quotes = extractQuotes(quoteHtml, entry.wikiquoteUrl);
      } catch {
        quotes = [];
      }
    }

    extracted.push({
      name: parsed.name,
      eras: parsed.eras,
      schools: parsed.schools,
      quotes,
    });
  }

  const counts = await writeSeedFiles(extracted, SEEDS_DIR);
  const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(2);

  console.log(`Extraction complete in ${elapsedSec}s. Seed counts:`);
  console.log(`  philosopher:       ${counts.philosopher}`);
  console.log(`  era:               ${counts.era}`);
  console.log(`  school:            ${counts.school}`);
  console.log(`  quote:             ${counts.quote}`);
  console.log(`  philosopherEra:    ${counts.philosopherEra}`);
  console.log(`  quoteEra:          ${counts.quoteEra}`);
  console.log(`  philosopherSchool: ${counts.philosopherSchool}`);
}

main().catch((err) => {
  console.error("Extractor failed:", err);
  process.exit(1);
});
