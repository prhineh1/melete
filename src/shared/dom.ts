export function normalizeTitle(raw: string): string {
  return raw.replace(/\(.*\)$/, "").trim().toLowerCase();
}

export function getMainTitle(doc: Document): string | undefined {
  const raw =
    doc.querySelector(".mw-page-title-main")?.textContent ??
    doc.querySelector("#firstHeading")?.textContent;

  if (!raw) {
    return undefined;
  }

  const normalized = normalizeTitle(raw);
  return normalized.length > 0 ? normalized : undefined;
}

export function getInfoboxLabels(doc: Document): Element[] {
  const bioLabels = doc.querySelectorAll(
    ".infobox.biography.vcard th.infobox-label"
  );
  if (bioLabels.length > 0) {
    return Array.from(bioLabels);
  }
  return Array.from(doc.querySelectorAll(".infobox th.infobox-label"));
}

export function getInfoboxAnchors(
  doc: Document,
  labels: string[]
): HTMLAnchorElement[] {
  const loweredLabels = labels.map((l) => l.toLowerCase());
  const matchingHeaders = getInfoboxLabels(doc).filter((th) => {
    const text = th.textContent?.trim().toLowerCase() ?? "";
    return loweredLabels.some((label) => text.includes(label));
  });

  const anchors: HTMLAnchorElement[] = [];
  for (const th of matchingHeaders) {
    const tr = th.closest("tr");
    if (!tr) continue;
    const rowAnchors = tr.querySelectorAll<HTMLAnchorElement>(
      'td a:not([href*="#"]):not(.new)'
    );
    anchors.push(...rowAnchors);
  }

  return anchors;
}
