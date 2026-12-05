import { JSDOM } from "jsdom";
import { normalizeUrl } from "../shared/fs.js";
import { fetchPage } from "./http.js";

export const PHILOSOPHER_LIST_URLS = [
  "https://en.wikipedia.org/wiki/List_of_philosophers_born_in_the_centuries_BC",
  "https://en.wikipedia.org/wiki/List_of_philosophers_born_in_the_1st_through_10th_centuries",
  "https://en.wikipedia.org/wiki/List_of_philosophers_born_in_the_11th_through_14th_centuries",
  "https://en.wikipedia.org/wiki/List_of_philosophers_born_in_the_15th_and_16th_centuries",
  "https://en.wikipedia.org/wiki/List_of_philosophers_born_in_the_17th_century",
  "https://en.wikipedia.org/wiki/List_of_philosophers_born_in_the_18th_century",
  "https://en.wikipedia.org/wiki/List_of_philosophers_born_in_the_19th_century",
  "https://en.wikipedia.org/wiki/List_of_philosophers_born_in_the_20th_century",
];

function isValidArticleUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname !== "en.wikipedia.org") return false;
    if (!parsed.pathname.startsWith("/wiki/")) return false;
    if (parsed.searchParams.get("redlink") === "1") return false;
    return true;
  } catch {
    return false;
  }
}

async function collectLinksFromListPage(url: string): Promise<string[]> {
  const res = await fetchPage(url);
  if (!res.body) {
    console.warn(`Skipping list page (status ${res.status}): ${url}`);
    return [];
  }

  const dom = new JSDOM(res.body, { url });
  const { document } = dom.window;
  const links: string[] = [];
  const headings = document.querySelectorAll(".mw-parser-output h2");

  for (const h2 of headings) {
    // Support both modern (<h2 id="A">) and legacy (<span class="mw-headline" id="A">) Wikipedia markup
    const sectionId = h2.id || h2.querySelector(".mw-headline")?.id || "";

    // Only collect from alphabetical A–Z sections (skips "Notes", "See also", etc.)
    if (!/^[A-Z]$/.test(sectionId)) {
      continue;
    }

    // Step out of the <div class="mw-heading mw-heading2"> wrapper if present
    let next = (h2.closest(".mw-heading") ?? h2).nextElementSibling;

    while (next && !next.matches(".mw-heading, h2")) {
      if (next.nodeName === "UL") {
        const rowLinks = Array.from(
          next.querySelectorAll<HTMLAnchorElement>(
            "li > a:first-of-type:not(.new)"
          )
        )
          .map((a) => a.href)
          .filter(isValidArticleUrl)
          .map((href) => normalizeUrl(href));

        links.push(...rowLinks);
      }
      next = next.nextElementSibling;
    }
  }

  return links;
}

export async function collectPhilosopherLinks(): Promise<string[]> {
  const seen = new Set<string>();
  const limitRaw = process.env.CRAWL_LIMIT;
  const limit =
    limitRaw !== undefined ? Number.parseInt(limitRaw, 10) : undefined;
  const hasLimit = limit !== undefined && Number.isFinite(limit) && limit > 0;

  for (const listUrl of PHILOSOPHER_LIST_URLS) {
    const pageLinks = await collectLinksFromListPage(listUrl);
    for (const link of pageLinks) {
      seen.add(link);
      if (hasLimit && seen.size >= limit) {
        return Array.from(seen);
      }
    }
  }

  return Array.from(seen);
}
