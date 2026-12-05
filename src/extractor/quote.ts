import { JSDOM } from "jsdom";

const PUNCTUATION = new Set([".", ",", ";", "?", "!", ":", "-", "\u2014"]);

function getTextContent(nodeList: ChildNode[]): string {
  let text = "";

  for (const node of nodeList) {
    if (!node.textContent || node.nodeName === "UL") {
      continue;
    }

    const trimmedText = node.textContent.trim();
    if (!trimmedText) {
      continue;
    }

    if (!text) {
      text += trimmedText;
    } else if (PUNCTUATION.has(trimmedText[0])) {
      text += trimmedText;
    } else {
      text += " " + trimmedText;
    }
  }

  return text;
}

function findQuoteNodes(start: Element | null): string[] {
  const quotes: string[] = [];
  let next = start;

  while (next && !next.matches(".mw-heading, h2")) {
    if (next.nodeName === "UL") {
      for (const child of Array.from(next.children)) {
        if (child.nodeName !== "LI" || child.childNodes.length === 0) {
          continue;
        }
        const quote = getTextContent(Array.from(child.childNodes))
          .trim()
          .replaceAll("\n", " ");
        if (quote) {
          quotes.push(quote);
        }
      }
    }
    next = next.nextElementSibling;
  }

  return quotes;
}

export function extractQuotes(html: string, wikiquoteUrl: string): string[] {
  const dom = new JSDOM(html, { url: wikiquoteUrl });
  const { document } = dom.window;

  const quotesEl = document.querySelector("#Quotes");
  const headingWrapper =
    quotesEl?.closest(".mw-heading") ?? quotesEl?.parentElement ?? null;
  const next = headingWrapper?.nextElementSibling ?? null;

  return findQuoteNodes(next);
}
