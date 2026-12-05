import { join } from "node:path";
import { createSeedFile } from "../shared/fs.js";
import type {
  EraSeedRow,
  ExtractedPhilosopher,
  PhilosopherEraSeedRow,
  PhilosopherSchoolSeedRow,
  PhilosopherSeedRow,
  QuoteEraSeedRow,
  QuoteSeedRow,
  SchoolSeedRow,
} from "../shared/types.js";

export interface SeedCounts {
  philosopher: number;
  era: number;
  school: number;
  quote: number;
  philosopherEra: number;
  quoteEra: number;
  philosopherSchool: number;
}

interface MergedPhilosopher {
  name: string;
  eras: Set<string>;
  schools: Set<string>;
  quotes: Set<string>;
}

export async function writeSeedFiles(
  extracted: ExtractedPhilosopher[],
  seedsDir: string
): Promise<SeedCounts> {
  // Deduplicate philosophers by name, merging eras, schools, and quotes
  const mergedByName = new Map<string, MergedPhilosopher>();
  for (const item of extracted) {
    let merged = mergedByName.get(item.name);
    if (!merged) {
      merged = {
        name: item.name,
        eras: new Set<string>(),
        schools: new Set<string>(),
        quotes: new Set<string>(),
      };
      mergedByName.set(item.name, merged);
    }
    for (const era of item.eras) merged.eras.add(era);
    for (const school of item.schools) merged.schools.add(school);
    for (const quote of item.quotes) merged.quotes.add(quote);
  }

  const sortedPhilosophers = Array.from(mergedByName.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  const philosopherRows: PhilosopherSeedRow[] = [];
  const eraRows: EraSeedRow[] = [];
  const schoolRows: SchoolSeedRow[] = [];
  const quoteRows: QuoteSeedRow[] = [];
  const philosopherEraRows: PhilosopherEraSeedRow[] = [];
  const quoteEraRows: QuoteEraSeedRow[] = [];
  const philosopherSchoolRows: PhilosopherSchoolSeedRow[] = [];

  const philosopherToId = new Map<string, number>();
  const eraToId = new Map<string, number>();
  const schoolToId = new Map<string, number>();

  const philEraSeen = new Set<string>();
  const quoteEraSeen = new Set<string>();
  const philSchoolSeen = new Set<string>();

  function getOrCreateEraId(eraName: string): number {
    let id = eraToId.get(eraName);
    if (id === undefined) {
      id = eraRows.length + 1;
      eraToId.set(eraName, id);
      eraRows.push({ id, era: eraName });
    }
    return id;
  }

  function getOrCreateSchoolId(schoolName: string): number {
    let id = schoolToId.get(schoolName);
    if (id === undefined) {
      id = schoolRows.length + 1;
      schoolToId.set(schoolName, id);
      schoolRows.push({ id, name: schoolName });
    }
    return id;
  }

  for (const phil of sortedPhilosophers) {
    const philosopherId = philosopherRows.length + 1;
    philosopherToId.set(phil.name, philosopherId);
    philosopherRows.push({ id: philosopherId, name: phil.name });

    const sortedEras = Array.from(phil.eras).sort((a, b) => a.localeCompare(b));
    const eraIds: number[] = [];
    for (const eraName of sortedEras) {
      const eraId = getOrCreateEraId(eraName);
      eraIds.push(eraId);

      const pairKey = `${philosopherId}:${eraId}`;
      if (!philEraSeen.has(pairKey)) {
        philEraSeen.add(pairKey);
        philosopherEraRows.push({ philosopherId, eraId });
      }
    }

    const sortedSchools = Array.from(phil.schools).sort((a, b) =>
      a.localeCompare(b)
    );
    for (const schoolName of sortedSchools) {
      const schoolId = getOrCreateSchoolId(schoolName);

      const pairKey = `${philosopherId}:${schoolId}`;
      if (!philSchoolSeen.has(pairKey)) {
        philSchoolSeen.add(pairKey);
        philosopherSchoolRows.push({ philosopherId, schoolId });
      }
    }

    for (const text of phil.quotes) {
      const quoteId = quoteRows.length + 1;
      quoteRows.push({
        id: quoteId,
        authorId: philosopherId,
        text,
      });

      for (const eraId of eraIds) {
        const pairKey = `${quoteId}:${eraId}`;
        if (!quoteEraSeen.has(pairKey)) {
          quoteEraSeen.add(pairKey);
          quoteEraRows.push({ quoteId, eraId });
        }
      }
    }
  }

  await Promise.all([
    createSeedFile(
      philosopherRows,
      join(seedsDir, "philosopher.js"),
      "philosopher"
    ),
    createSeedFile(eraRows, join(seedsDir, "era.js"), "era"),
    createSeedFile(schoolRows, join(seedsDir, "school.js"), "school"),
    createSeedFile(quoteRows, join(seedsDir, "quote.js"), "quote"),
    createSeedFile(
      philosopherEraRows,
      join(seedsDir, "philosopherEra.js"),
      "philosopherEra"
    ),
    createSeedFile(quoteEraRows, join(seedsDir, "quoteEra.js"), "quoteEra"),
    createSeedFile(
      philosopherSchoolRows,
      join(seedsDir, "philosopherSchool.js"),
      "philosopherSchool"
    ),
  ]);

  return {
    philosopher: philosopherRows.length,
    era: eraRows.length,
    school: schoolRows.length,
    quote: quoteRows.length,
    philosopherEra: philosopherEraRows.length,
    quoteEra: quoteEraRows.length,
    philosopherSchool: philosopherSchoolRows.length,
  };
}
