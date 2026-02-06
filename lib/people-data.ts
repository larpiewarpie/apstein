import { CELEBRITY_DATA } from "./celebrity-data";

export interface PersonStats {
  name: string;
  appearances: number;
  files: Set<string>;
  totalConfidence: number;
  averageConfidence: number;
}

let peopleStatsCache: Map<string, PersonStats> | null = null;

export function getPeopleIndex(): PersonStats[] {
  if (!peopleStatsCache) {
    buildPeopleIndex();
  }

  return Array.from(peopleStatsCache!.values())
    .sort((a, b) => b.appearances - a.appearances)
    .map((stats) => ({
      ...stats,
      files: stats.files, // Keep as Set
    }));
}

export function getPeopleByName(name: string): PersonStats | null {
  if (!peopleStatsCache) {
    buildPeopleIndex();
  }

  return peopleStatsCache!.get(name) || null;
}

function buildPeopleIndex(): void {
  peopleStatsCache = new Map();

  for (const celebrity of CELEBRITY_DATA) {
    const stats: PersonStats = {
      name: celebrity.name,
      appearances: celebrity.appearances.length,
      files: new Set(celebrity.appearances.map((a) => a.file)),
      totalConfidence: 0,
      averageConfidence: 0,
    };

    // Calculate confidence stats
    let totalConfidence = 0;
    for (const appearance of celebrity.appearances) {
      totalConfidence += appearance.confidence;
    }
    stats.totalConfidence = totalConfidence;
    stats.averageConfidence =
      stats.appearances > 0 ? totalConfidence / stats.appearances : 0;

    peopleStatsCache!.set(celebrity.name, stats);
  }
}
