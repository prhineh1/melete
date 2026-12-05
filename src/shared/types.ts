export interface CrawlManifest {
  version: 1;
  crawledAt: string;
  listUrls: string[];
  philosophers: CrawledPhilosopherEntry[];
  /**
   * Maps normalized Wikipedia article URL (https://en.wikipedia.org/wiki/...)
   * to its canonicalized title (lowercase, trailing parenthetical stripped),
   * matching getMainTitle() behavior after following Wikipedia redirects.
   */
  resolvedTitles: Record<string, string>;
}

export interface CrawledPhilosopherEntry {
  wikipediaUrl: string;
  wikipediaFile: string | null;
  wikipediaStatus: number;
  wikiquoteUrl: string;
  wikiquoteFile: string | null;
  wikiquoteStatus: number;
}

export interface ExtractedPhilosopher {
  name: string;
  eras: string[];
  schools: string[];
  quotes: string[];
}

export interface PhilosopherSeedRow {
  id: number;
  name: string;
}

export interface EraSeedRow {
  id: number;
  era: string;
}

export interface SchoolSeedRow {
  id: number;
  name: string;
}

export interface QuoteSeedRow {
  id: number;
  authorId?: number;
  text: string;
}

export interface PhilosopherEraSeedRow {
  philosopherId: number;
  eraId: number;
}

export interface QuoteEraSeedRow {
  quoteId: number;
  eraId: number;
}

export interface PhilosopherSchoolSeedRow {
  philosopherId: number;
  schoolId: number;
}
