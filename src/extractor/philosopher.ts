import { JSDOM } from "jsdom";
import {
  getInfoboxAnchors,
  getInfoboxLabels,
  getMainTitle,
  normalizeTitle,
} from "../shared/dom.js";
import { normalizeUrl } from "../shared/fs.js";

export interface ParsedPhilosopher {
  name: string;
  eras: string[];
  schools: string[];
}

function isPhilosopherPage(doc: Document): boolean {
  const labels = getInfoboxLabels(doc);
  return labels.some((th) => {
    const text = th.textContent?.trim().toLowerCase() ?? "";
    return text === "region" || text === "era" || text.includes("school");
  });
}

function resolveAnchorTitles(
  anchors: HTMLAnchorElement[],
  resolvedTitles: Record<string, string>
): string[] {
  const unique = new Set<string>();

  for (const anchor of anchors) {
    let resolved: string | undefined;
    try {
      const normalizedHref = normalizeUrl(anchor.href);
      resolved = resolvedTitles[normalizedHref];
    } catch {
      // Ignore malformed hrefs and fall back to anchor text
    }

    const title = resolved ?? normalizeTitle(anchor.textContent ?? "");
    if (title) {
      unique.add(title);
    }
  }

  return Array.from(unique);
}

export function extractPhilosopher(
  html: string,
  wikipediaUrl: string,
  resolvedTitles: Record<string, string>
): ParsedPhilosopher | null {
  const dom = new JSDOM(html, { url: wikipediaUrl });
  const { document } = dom.window;

  if (!isPhilosopherPage(document)) {
    return null;
  }

  const name = getMainTitle(document);
  if (!name) {
    return null;
  }

  const eraAnchors = getInfoboxAnchors(document, ["era"]);
  const schoolAnchors = getInfoboxAnchors(document, [
    "school",
    "tradition",
    "movement",
  ]);

  const eras = resolveAnchorTitles(eraAnchors, resolvedTitles);
  const schools = resolveAnchorTitles(schoolAnchors, resolvedTitles);

  return { name, eras, schools };
}
