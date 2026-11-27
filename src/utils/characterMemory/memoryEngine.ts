import type {
  CastMember,
  CharacterKnowledgeFact,
  CharacterMemoryCategory,
  CharacterMemoryEntry,
  FactStatus,
} from '../../types';

export interface AddCharacterMemoryInput {
  summary: string;
  involvedCharacters?: string[];
  location: string;
  worldTime: string;
  turn: number;
  importance?: number;
  emotionalImpact?: number;
  category?: CharacterMemoryCategory;
  permanent?: boolean;
  witnessed?: boolean;
  factStatus?: FactStatus;
}

export function compactCharacterMemories(
  memories: CharacterMemoryEntry[],
  maxEntries = 18,
): CharacterMemoryEntry[] {
  if (!Array.isArray(memories) || memories.length <= maxEntries) {
    return Array.isArray(memories) ? memories : [];
  }

  const permanentEntries = memories.filter((m) => m.permanent || m.importance >= 8);
  const nonPermanent = memories.filter((m) => !m.permanent && m.importance < 8);
  const keepRecentCount = Math.max(4, maxEntries - Math.min(permanentEntries.length, maxEntries - 4) - 1);
  const keptRecent = nonPermanent.slice(-keepRecentCount);
  const overflow = nonPermanent.slice(0, Math.max(0, nonPermanent.length - keepRecentCount));

  if (overflow.length === 0) {
    return [...permanentEntries.slice(-(maxEntries - keptRecent.length)), ...keptRecent];
  }

  const summaryFragments = overflow
    .slice(-4)
    .map((m) => m.summary.replace(/\s+/g, ' ').trim().slice(0, 48))
    .join(' / ');
  const avgEmotion = Math.round(
    overflow.reduce((acc, m) => acc + (m.emotionalImpact || 0), 0) / overflow.length,
  );
  const lastOverflow = overflow[overflow.length - 1];

  const condensedEntry: CharacterMemoryEntry = {
    id: `mem-condensed-${lastOverflow.turn}-${overflow.length}`,
    summary: `ความทรงจำรวม (${overflow.length} เหตุการณ์): ${summaryFragments}`,
    involvedCharacters: Array.from(
      new Set(overflow.flatMap((m) => m.involvedCharacters || [])),
    ).slice(0, 5),
    location: lastOverflow.location,
    worldTime: lastOverflow.worldTime,
    turn: lastOverflow.turn,
    importance: Math.min(9, Math.max(5, Math.max(...overflow.map((m) => m.importance)))),
    emotionalImpact: avgEmotion,
    category: 'long_term',
    permanent: false,
    witnessed: overflow.some((m) => m.witnessed),
    factStatus: overflow.some((m) => m.factStatus === 'established_fact')
      ? 'established_fact'
      : 'rumor',
  };

  return [
    ...permanentEntries.slice(-Math.max(2, maxEntries - keepRecentCount - 1)),
    condensedEntry,
    ...keptRecent,
  ].slice(-maxEntries);
}

export function recordCharacterMemory(
  member: CastMember,
  input: AddCharacterMemoryInput,
): CastMember {
  const cleanSummary = input.summary.trim();
  if (!cleanSummary) return member;

  const importance = Math.max(1, Math.min(10, Math.round(input.importance ?? 5)));
  const emotionalImpact = Math.max(-10, Math.min(10, Math.round(input.emotionalImpact ?? 0)));
  const permanent = Boolean(input.permanent ?? importance >= 8);
  const category: CharacterMemoryCategory =
    input.category ||
    (Math.abs(emotionalImpact) >= 6
      ? 'emotional'
      : permanent
        ? 'long_term'
        : 'short_term');

  const existing = Array.isArray(member.characterMemories) ? member.characterMemories : [];
  const duplicate = existing.some(
    (m) => m.summary.toLowerCase() === cleanSummary.toLowerCase() && Math.abs(m.turn - input.turn) <= 1,
  );
  if (duplicate) return member;

  const entry: CharacterMemoryEntry = {
    id: `cmem-${member.id}-${input.turn}-${existing.length + 1}`,
    summary: cleanSummary,
    involvedCharacters: input.involvedCharacters || [],
    location: input.location,
    worldTime: input.worldTime,
    turn: input.turn,
    importance,
    emotionalImpact,
    category,
    permanent,
    witnessed: input.witnessed ?? true,
    factStatus: input.factStatus || 'established_fact',
  };

  const nextMemories = compactCharacterMemories([...existing, entry], 18);
  const nextTrustNotes = Array.from(
    new Set([...(member.trustNotes || []), cleanSummary]),
  ).slice(-10);

  return {
    ...member,
    characterMemories: nextMemories,
    trustNotes: nextTrustNotes,
  };
}

export function addCharacterKnowledgeFact(
  member: CastMember,
  factInput: {
    fact: string;
    factStatus: FactStatus;
    source: string;
    turn: number;
    worldTime: string;
  },
): CastMember {
  const cleanFact = factInput.fact.trim();
  if (!cleanFact) return member;
  const existing = Array.isArray(member.knowledgeFacts) ? member.knowledgeFacts : [];
  const existingIdx = existing.findIndex(
    (f) => f.fact.toLowerCase() === cleanFact.toLowerCase(),
  );

  // Upgrade rumor -> established_fact if witnessed/confirmed later, never downgrade
  if (existingIdx >= 0) {
    const prev = existing[existingIdx];
    if (prev.factStatus === 'established_fact' || factInput.factStatus !== 'established_fact') {
      return member;
    }
    const updated = existing.map((item, idx) =>
      idx === existingIdx
        ? {
            ...item,
            factStatus: 'established_fact' as const,
            source: factInput.source,
            learnedAtTurn: factInput.turn,
            worldTime: factInput.worldTime,
          }
        : item,
    );
    return { ...member, knowledgeFacts: updated };
  }

  const nextFact: CharacterKnowledgeFact = {
    id: `kfact-${member.id}-${factInput.turn}-${existing.length + 1}`,
    fact: cleanFact,
    factStatus: factInput.factStatus,
    source: factInput.source,
    learnedAtTurn: factInput.turn,
    worldTime: factInput.worldTime,
  };

  return {
    ...member,
    knowledgeFacts: [...existing, nextFact].slice(-20),
  };
}

export function recordWitnessedEvent(
  cast: CastMember[],
  options: {
    summary: string;
    factText?: string;
    witnessNames: string[];
    locationNodeId?: string;
    locationLabel: string;
    worldTime: string;
    turn: number;
    importance?: number;
    emotionalImpact?: number;
  },
): { nextCast: CastMember[]; witnessedBy: string[] } {
  const witnessSet = new Set(options.witnessNames.map((n) => n.trim().toLowerCase()).filter(Boolean));
  const witnessedBy: string[] = [];

  const nextCast = cast.map((member) => {
    const isExplicitWitness = witnessSet.has(member.name.trim().toLowerCase());
    const isCoLocated =
      Boolean(options.locationNodeId) &&
      Boolean(member.currentLocationNodeId) &&
      member.currentLocationNodeId === options.locationNodeId;

    if (!isExplicitWitness && !isCoLocated) {
      // Witness gating: absent NPCs do NOT learn private/local witnessed events
      return member;
    }

    witnessedBy.push(member.name);
    let updated = recordCharacterMemory(member, {
      summary: options.summary,
      involvedCharacters: options.witnessNames,
      location: options.locationLabel,
      worldTime: options.worldTime,
      turn: options.turn,
      importance: options.importance ?? 6,
      emotionalImpact: options.emotionalImpact ?? 1,
      witnessed: true,
      factStatus: 'established_fact',
    });

    if (options.factText) {
      updated = addCharacterKnowledgeFact(updated, {
        fact: options.factText,
        factStatus: 'established_fact',
        source: `เห็นเหตุการณ์ด้วยตนเอง ณ ${options.locationLabel}`,
        turn: options.turn,
        worldTime: options.worldTime,
      });
    }
    return updated;
  });

  return { nextCast, witnessedBy };
}

export function propagateRumorToNpc(
  member: CastMember,
  options: {
    rumorText: string;
    sourceName: string;
    locationLabel: string;
    worldTime: string;
    turn: number;
  },
): CastMember {
  let updated = recordCharacterMemory(member, {
    summary: `ได้ยินข่าวลือจาก${options.sourceName}: ${options.rumorText}`,
    involvedCharacters: [options.sourceName],
    location: options.locationLabel,
    worldTime: options.worldTime,
    turn: options.turn,
    importance: 4,
    emotionalImpact: 0,
    category: 'social',
    permanent: false,
    witnessed: false,
    factStatus: 'rumor',
  });
  updated = addCharacterKnowledgeFact(updated, {
    fact: options.rumorText,
    factStatus: 'rumor',
    source: `ข่าวลือจาก ${options.sourceName}`,
    turn: options.turn,
    worldTime: options.worldTime,
  });
  return updated;
}

export function canNpcKnowFact(
  member: CastMember,
  keyword: string,
): { known: boolean; factStatus: FactStatus | 'unknown'; matchedFact?: string } {
  const needle = keyword.trim().toLowerCase();
  if (!needle) return { known: false, factStatus: 'unknown' };

  const facts = member.knowledgeFacts || [];
  const factMatch = facts.find((f) => f.fact.toLowerCase().includes(needle));
  if (factMatch) {
    return {
      known: true,
      factStatus: factMatch.factStatus,
      matchedFact: factMatch.fact,
    };
  }

  const memMatch = (member.characterMemories || []).find((m) =>
    m.summary.toLowerCase().includes(needle),
  );
  if (memMatch) {
    return {
      known: true,
      factStatus: memMatch.factStatus,
      matchedFact: memMatch.summary,
    };
  }

  return { known: false, factStatus: 'unknown' };
}

export function buildNpcMemorySlice(
  member: CastMember,
  maxItems = 6,
): CharacterMemoryEntry[] {
  const list = Array.isArray(member.characterMemories) ? member.characterMemories : [];
  return [...list]
    .sort((a, b) => {
      const scoreA = (a.permanent ? 10 : 0) + a.importance + Math.abs(a.emotionalImpact) * 0.5 + a.turn * 0.1;
      const scoreB = (b.permanent ? 10 : 0) + b.importance + Math.abs(b.emotionalImpact) * 0.5 + b.turn * 0.1;
      return scoreB - scoreA;
    })
    .slice(0, maxItems);
}
