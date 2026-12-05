import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { normalizeTitle } from "../shared/dom.js";
import { normalizeUrl } from "../shared/fs.js";
import type { CrawledPhilosopherEntry } from "../shared/types.js";
import { fetchPage, getCrawlConcurrency, mapWithConcurrency } from "./http.js";

const BATCH_SIZE = 50;
const MEDIAWIKI_API =
  "https://en.wikipedia.org/w/api.php?action=query&redirects=1&format=json&titles=";

interface MediaWikiQueryResponse {
  query?: {
    normalized?: Array<{ from: string; to: string }>;
    redirects?: Array<{ from: string; to: string }>;
    pages?: Record<string, { title?: string; missing?: string }>;
  };
}

function extractWikiTitle(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname !== "en.wikipedia.org") return null;
    if (!parsed.pathname.startsWith("/wiki/")) return null;
    if (parsed.searchParams.get("redlink") === "1") return null;
    const slug = parsed.pathname.slice("/wiki/".length);
    if (!slug) return null;
    return decodeURIComponent(slug);
  } catch {
    return null;
  }
}

async function collectInfoboxUrls(
  entries: CrawledPhilosopherEntry[],
  crawlDir: string
): Promise<Map<string, string>> {
  const urlToRawTitle = new Map<string, string>();

  for (const entry of entries) {
    if (!entry.wikipediaFile) continue;

    let html: string;
    try {
      html = await readFile(join(crawlDir, entry.wikipediaFile), "utf8");
    } catch {
      continue;
    }

    const dom = new JSDOM(html, { url: entry.wikipediaUrl });
    const anchors = dom.window.document.querySelectorAll<HTMLAnchorElement>(
      '.infobox td a:not([href*="#"]):not(.new)'
    );

    for (const anchor of anchors) {
      const title = extractWikiTitle(anchor.href);
      if (!title) continue;
      const normalizedHref = normalizeUrl(anchor.href);
      if (!urlToRawTitle.has(normalizedHref)) {
        urlToRawTitle.set(normalizedHref, title);
      }
    }
  }

  return urlToRawTitle;
}

function resolveChain(
  rawTitle: string,
  normalizedMap: Map<string, string>,
  redirectsMap: Map<string, string>
): string {
  let current = normalizedMap.get(rawTitle) ?? rawTitle;
  const visited = new Set<string>([current]);

  while (redirectsMap.has(current)) {
    const next = redirectsMap.get(current)!;
    if (visited.has(next)) break;
    visited.add(next);
    current = next;
  }

  return current;
}

async function resolveBatch(
  titles: string[]
): Promise<Map<string, string>> {
  const resolved = new Map<string, string>();
  const url = `${MEDIAWIKI_API}${encodeURIComponent(titles.join("|"))}`;
  const res = await fetchPage(url);

  if (!res.body) {
    console.warn(`MediaWiki API batch failed (status ${res.status})`);
    return resolved;
  }

  let data: MediaWikiQueryResponse;
  try {
    data = JSON.parse(res.body) as MediaWikiQueryResponse;
  } catch (err) {
    console.warn("Failed to parse MediaWiki API response:", err);
    return resolved;
  }

  const normalizedMap = new Map<string, string>();
  for (const item of data.query?.normalized ?? []) {
    normalizedMap.set(item.from, item.to);
  }

  const redirectsMap = new Map<string, string>();
  for (const item of data.query?.redirects ?? []) {
    redirectsMap.set(item.from, item.to);
  }

  for (const rawTitle of titles) {
    const finalTitle = resolveChain(rawTitle, normalizedMap, redirectsMap);
    const canonical = normalizeTitle(finalTitle);
    if (canonical) {
      resolved.set(rawTitle, canonical);
    }
  }

  return resolved;
}

export async function resolveInfoboxTitles(
  entries: CrawledPhilosopherEntry[],
  crawlDir: string
): Promise<Record<string, string>> {
  const urlToRawTitle = await collectInfoboxUrls(entries, crawlDir);
  const rawTitleToUrls = new Map<string, string[]>();

  for (const [url, rawTitle] of urlToRawTitle.entries()) {
    const list = rawTitleToUrls.get(rawTitle);
    if (list) {
      list.push(url);
    } else {
      rawTitleToUrls.set(rawTitle, [url]);
    }
  }

  const uniqueTitles = Array.from(rawTitleToUrls.keys());
  const batches: string[][] = [];
  for (let i = 0; i < uniqueTitles.length; i += BATCH_SIZE) {
    batches.push(uniqueTitles.slice(i, i + BATCH_SIZE));
  }

  const batchResults = await mapWithConcurrency(
    batches,
    getCrawlConcurrency(),
    (batch) => resolveBatch(batch)
  );

  const pairs: Array<[string, string]> = [];
  for (const batchMap of batchResults) {
    for (const [rawTitle, canonical] of batchMap.entries()) {
      const urls = rawTitleToUrls.get(rawTitle) ?? [];
      for (const url of urls) {
        pairs.push([url, canonical]);
      }
    }
  }

  pairs.sort(([a], [b]) => a.localeCompare(b));
  return Object.fromEntries(pairs);
}
