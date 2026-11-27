import type {
  CastMember,
  ClueReliability,
  ClueSourceSystem,
  InvestigationCase,
  InvestigationClue,
  PoliticalFaction,
  SessionState,
  WorldConfig,
} from '../../types';
import { setConsequenceFlag, recordStoryBranch } from '../consequenceEngine/consequenceEngine';
import { recordWorldEvent } from '../worldEvents/worldEventsEngine';

export function buildInitialInvestigationState(
  world: Pick<WorldConfig, 'title' | 'genre' | 'location'>,
  cast: CastMember[] = [],
  factions: PoliticalFaction[] = [],
): { cases: InvestigationCase[]; clues: InvestigationClue[] } {
  const firstFaction = factions[0];
  const primaryNpc = cast[0];
  const locShort = (world.location || 'จุดเริ่มต้น').split('—')[0].trim();

  const cases: InvestigationCase[] = [
    {
      id: 'case-shadow-ledger',
      title: `เงื่อนงำเบื้องหลังความเคลื่อนไหว ณ ${locShort}`,
      mysterySummary: firstFaction
        ? `มีร่องรอยการเคลื่อนย้ายทรัพยากรและคำสั่งลับเชื่อมโยงกับ ${firstFaction.name} ที่ยังไม่เปิดเผยต่อสาธารณะ`
        : `เกิดความผิดปกติลับหลังฉากใน ${world.title} ที่อาจพลิกสมดุลอำนาจทั้งหมด`,
      suspects: [
        firstFaction?.leaderName || 'บุคคลปริศนาในเงามืด',
        primaryNpc?.name || 'สายข่าวท้องถิ่น',
      ].filter(Boolean),
      linkedFactionId: firstFaction?.id,
      requiredClues: 3,
      status: 'open',
      rewardGold: 65,
      rewardXp: 70,
    },
  ];

  const clues: InvestigationClue[] = [
    {
      id: 'clue-init-rumor',
      caseId: 'case-shadow-ledger',
      title: `ข่าวลือการนัดพบลับใน ${locShort}`,
      detail: `ผู้คนในพื้นที่ซุบซิบถึงร่องรอยเอกสารและสัญญาณลับที่ปรากฏก่อนหน้านี้`,
      sourceSystem: 'story',
      sourceLabel: 'บทนำเนื้อเรื่อง',
      reliability: 'rumor',
      discoveredAtTurn: 1,
      relatedNpcName: primaryNpc?.name,
      relatedFactionId: firstFaction?.id,
    },
  ];

  return { cases, clues };
}

export function discoverInvestigationClue(
  session: SessionState,
  input: {
    caseId?: string;
    title: string;
    detail: string;
    sourceSystem: ClueSourceSystem;
    sourceLabel: string;
    reliability?: ClueReliability;
    relatedNpcName?: string;
    relatedFactionId?: string;
  },
): { ok: boolean; added: boolean; session: SessionState; clue?: InvestigationClue } {
  const cleanTitle = input.title.trim();
  if (!cleanTitle) {
    return { ok: false, added: false, session };
  }

  const existingCases =
    Array.isArray(session.investigationCases) && session.investigationCases.length > 0
      ? [...session.investigationCases]
      : buildInitialInvestigationState(
          session.world,
          session.cast,
          session.politics?.factions,
        ).cases;
  const existingClues = Array.isArray(session.investigationClues)
    ? [...session.investigationClues]
    : [];

  if (existingClues.some((c) => c.title.toLowerCase() === cleanTitle.toLowerCase())) {
    return { ok: true, added: false, session };
  }

  const targetCase =
    existingCases.find((c) => c.id === input.caseId && c.status === 'open') ||
    existingCases.find((c) => c.status === 'open') ||
    existingCases[0];

  const caseId = targetCase?.id || `case-${Date.now()}`;
  if (!targetCase) {
    existingCases.unshift({
      id: caseId,
      title: `คดีใหม่: ${cleanTitle}`,
      mysterySummary: input.detail,
      suspects: input.relatedNpcName ? [input.relatedNpcName] : ['ผู้ต้องสงสัยปริศนา'],
      linkedFactionId: input.relatedFactionId,
      requiredClues: 3,
      status: 'open',
      rewardGold: 60,
      rewardXp: 65,
    });
  }

  const newClue: InvestigationClue = {
    id: `clue-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    caseId,
    title: cleanTitle,
    detail: input.detail.trim() || cleanTitle,
    sourceSystem: input.sourceSystem,
    sourceLabel: input.sourceLabel,
    reliability: input.reliability || 'corroborated',
    discoveredAtTurn: session.turn,
    relatedNpcName: input.relatedNpcName,
    relatedFactionId: input.relatedFactionId,
  };

  return {
    ok: true,
    added: true,
    clue: newClue,
    session: {
      ...session,
      investigationCases: existingCases,
      investigationClues: [newClue, ...existingClues],
    },
  };
}

export function deduceCaseTruth(
  session: SessionState,
  caseId: string,
): { ok: boolean; message: string; session: SessionState; solvedCase?: InvestigationCase } {
  const cases = [...(session.investigationCases || [])];
  const clues = [...(session.investigationClues || [])];
  const idx = cases.findIndex((c) => c.id === caseId);
  if (idx === -1) {
    return { ok: false, message: 'ไม่พบแฟ้มคดีนี้', session };
  }
  const target = cases[idx];
  if (target.status === 'solved') {
    return { ok: false, message: `คดี "${target.title}" ถูกเปิดโปงความจริงเรียบร้อยแล้ว`, session };
  }

  const linkedClues = clues.filter((c) => c.caseId === caseId);
  if (linkedClues.length < target.requiredClues) {
    return {
      ok: false,
      message: `ต้องการเบาะแสอย่างน้อย ${target.requiredClues} ชิ้นเพื่อเชื่อมโยงความจริง (ปัจจุบันมี ${linkedClues.length}/${target.requiredClues})`,
      session,
    };
  }

  const deducedTruth = `ข้อเท็จจริงถูกเปิดโปง: ${linkedClues
    .slice(0, 3)
    .map((c) => c.title)
    .join(' + ')} เชื่อมโยงตรงสู่ "${target.suspects[0] || 'ผู้บงการ'}"`;

  const solvedCase: InvestigationCase = {
    ...target,
    status: 'solved',
    deducedTruth,
    solvedAtTurn: session.turn,
  };
  cases[idx] = solvedCase;

  // Verify related clues & flip matching world event rumors to established facts
  const verifiedClues = clues.map((c) =>
    c.caseId === caseId ? { ...c, reliability: 'verified' as const } : c,
  );

  const nextGold = session.rpg.gold + target.rewardGold;
  let nextXp = session.rpg.xp + target.rewardXp;
  let nextLv = session.rpg.level;
  let nextUnspent = session.rpg.unspentPoints || 0;
  let nextXpToNext = session.rpg.xpToNext;
  let nextMaxHp = session.rpg.maxHp;
  let nextMaxMp = session.rpg.maxMp;
  while (nextXp >= nextXpToNext) {
    nextXp -= nextXpToNext;
    nextLv += 1;
    nextUnspent += 2;
    nextXpToNext = Math.round(nextXpToNext * 1.35);
    nextMaxHp += 15;
    nextMaxMp += 10;
  }

  const nextFlags = setConsequenceFlag(session.consequenceFlags || [], {
    key: `truth_${target.id}`,
    label: `เปิดโปง: ${target.title}`,
    value: true,
    originTurn: session.turn,
    originEvent: deducedTruth,
    category: 'political',
  });

  const nextBranches = recordStoryBranch(session.storyBranches || [], {
    turn: session.turn,
    choiceSummary: `คลี่คลายคดี "${target.title}"`,
    consequences: [deducedTruth, `+${target.rewardGold} G · +${target.rewardXp} XP`],
    category: 'investigation',
  });

  const nextLedger = recordWorldEvent(
    (session.worldEventLedger || []).map((e) => (e.isRumor ? { ...e, isRumor: false, resolved: true } : e)),
    {
      id: `wevt-case-${Date.now()}`,
      title: `เปิดโปงความจริง: ${target.title}`,
      summary: deducedTruth,
      category: 'political',
      severity: 'major',
      turn: session.turn,
      worldTime: `จังหวะ ${session.turn}`,
      location: session.location.split('—')[0].trim(),
      involvedFactions: target.linkedFactionId ? [target.linkedFactionId] : [],
      involvedCharacters: target.suspects,
      consequences: ['ข่าวลือเปลี่ยนเป็นข้อเท็จจริงที่ยืนยันแล้ว', 'ความเชื่อมั่นของฝ่ายพันธมิตรเพิ่มขึ้น'],
      isRumor: false,
      resolved: true,
    },
  );

  const nextPolitics = session.politics
    ? {
        ...session.politics,
        factions: session.politics.factions.map((f) =>
          f.id === target.linkedFactionId
            ? { ...f, playerStanding: Math.min(100, f.playerStanding + 8) }
            : f,
        ),
      }
    : session.politics;

  // Spawn a fresh follow-up case so Investigation Board never runs dry
  const followUpCase: InvestigationCase = {
    id: `case-followup-${session.turn}-${Math.floor(Math.random() * 1000)}`,
    title: `ปริศนาเครือข่ายชั้นในหลังคดี "${target.title.slice(0, 24)}"`,
    mysterySummary: 'เอกสารที่ยึดได้บ่งชี้ว่ายังมีผู้สมรู้ร่วมคิดระดับสูงกว่าซ่อนตัวอยู่ในเงามืด',
    suspects: ['ตัวการระดับสูง', ...target.suspects.slice(0, 1)],
    linkedFactionId: session.politics?.factions[1]?.id || target.linkedFactionId,
    requiredClues: 3,
    status: 'open',
    rewardGold: 95,
    rewardXp: 90,
  };

  return {
    ok: true,
    solvedCase,
    message: `คลี่คลาย "${target.title}" สำเร็จ! (+${target.rewardGold} G · +${target.rewardXp} XP)`,
    session: {
      ...session,
      rpg: {
        ...session.rpg,
        level: nextLv,
        xp: nextXp,
        xpToNext: nextXpToNext,
        unspentPoints: nextUnspent,
        maxHp: nextMaxHp,
        hp: nextLv > session.rpg.level ? nextMaxHp : session.rpg.hp,
        maxMp: nextMaxMp,
        mp: nextLv > session.rpg.level ? nextMaxMp : session.rpg.mp,
        gold: nextGold,
      },
      economy: session.economy ? { ...session.economy, wallet: nextGold } : session.economy,
      politics: nextPolitics,
      investigationCases: [...cases, followUpCase],
      investigationClues: verifiedClues,
      consequenceFlags: nextFlags,
      storyBranches: nextBranches,
      worldEventLedger: nextLedger,
      memories: [...session.memories, deducedTruth],
    },
  };
}
