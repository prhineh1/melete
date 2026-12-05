import { access, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { ensureDir, normalizeUrl, urlToFilename } from "../shared/fs.js";
import type {
  CrawledPhilosopherEntry,
  CrawlManifest,
} from "../shared/types.js";
import { fetchPage, getCrawlConcurrency, mapWithConcurrency } from "./http.js";
import { collectPhilosopherLinks, PHILOSOPHER_LIST_URLS } from "./links.js";
import { resolveInfoboxTitles } from "./titles.js";

const CRAWL_DIR = resolve(process.cwd(), "data/crawl");
const WIKIPEDIA_DIR = join(CRAWL_DIR, "wikipedia");
const WIKIQUOTE_DIR = join(CRAWL_DIR, "wikiquote");
const MANIFEST_PATH = join(CRAWL_DIR, "manifest.json");

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function fetchOrReuse(
  url: string,
  subdir: "wikipedia" | "wikiquote",
  targetDir: string,
  force: boolean
): Promise<{ file: string | null; status: number }> {
  const filename = urlToFilename(url);
  const fullPath = join(targetDir, filename);
  const relPath = `${subdir}/${filename}`;

  if (!force && (await fileExists(fullPath))) {
    return { file: relPath, status: 200 };
  }

  const res = await fetchPage(url);
  if (res.status >= 200 && res.status < 300 && res.body !== null) {
    await writeFile(fullPath, res.body, "utf8");
    return { file: relPath, status: res.status };
  }

  return { file: null, status: res.status };
}

async function main(): Promise<void> {
  const force =
    process.argv.includes("--force") || process.env.CRAWL_FORCE === "1";

  await Promise.all([ensureDir(WIKIPEDIA_DIR), ensureDir(WIKIQUOTE_DIR)]);

  console.log("Collecting philosopher links from Wikipedia lists...");
  const links = await collectPhilosopherLinks();
  console.log(`Found ${links.length} philosopher URLs.`);

  const concurrency = getCrawlConcurrency();
  let completed = 0;

  const entries = await mapWithConcurrency<string, CrawledPhilosopherEntry>(
    links,
    concurrency,
    async (rawUrl) => {
      const wikipediaUrl = normalizeUrl(rawUrl);
      const wikiquoteUrl = wikipediaUrl.replace(
        "en.wikipedia.org",
        "en.wikiquote.org"
      );

      const wiki = await fetchOrReuse(
        wikipediaUrl,
        "wikipedia",
        WIKIPEDIA_DIR,
        force
      );
      const quote = await fetchOrReuse(
        wikiquoteUrl,
        "wikiquote",
        WIKIQUOTE_DIR,
        force
      );

      completed++;
      if (completed % 50 === 0 || completed === links.length) {
        console.log(`Crawled ${completed}/${links.length} philosophers...`);
      }

      return {
        wikipediaUrl,
        wikipediaFile: wiki.file,
        wikipediaStatus: wiki.status,
        wikiquoteUrl,
        wikiquoteFile: quote.file,
        wikiquoteStatus: quote.status,
      };
    }
  );

  console.log("Resolving infobox link titles via MediaWiki API...");
  const resolvedTitles = await resolveInfoboxTitles(entries, CRAWL_DIR);
  console.log(
    `Resolved ${Object.keys(resolvedTitles).length} infobox link titles.`
  );

  const manifest: CrawlManifest = {
    version: 1,
    crawledAt: new Date().toISOString(),
    listUrls: PHILOSOPHER_LIST_URLS,
    philosophers: entries,
    resolvedTitles,
  };

  const tmpPath = `${MANIFEST_PATH}.tmp`;
  await writeFile(tmpPath, JSON.stringify(manifest, null, 2), "utf8");
  await rename(tmpPath, MANIFEST_PATH);

  const wikiOk = entries.filter((e) => e.wikipediaFile !== null).length;
  const quoteOk = entries.filter((e) => e.wikiquoteFile !== null).length;
  console.log(
    `Crawl complete. Saved ${wikiOk} Wikipedia pages, ${quoteOk} Wikiquote pages, and manifest at data/crawl/manifest.json.`
  );
}

main().catch((err) => {
  console.error("Crawler failed:", err);
  process.exit(1);
});
