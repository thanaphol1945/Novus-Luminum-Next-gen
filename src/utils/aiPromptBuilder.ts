import { TURN_STATE_DELIMITER } from './streamParser.ts';
import {
  buildAdultDirectorBlock,
  getWorldScaleLabelThai,
  resolveEffectiveAdultProfile,
} from './adultContent.ts';
import { buildPowerSynergyDirectorBlock } from './genrePowerEncyclopedia.ts';
import { buildHaremDirectorBlock } from './haremEngine.ts';
import { buildSovereignDirectorBlock } from './sovereign/sovereignEngine.ts';
import { buildCoherenceDirectorBlock } from './coherence/worldCoherenceEngine.ts';
import { normalizeGenderOption } from './voiceTone.ts';
import type {
  AdultContentProfile,
  CustomPowerSpec,
  GenreCohesionResult,
  WorldScale,
} from '../types.ts';

export const ALLOWED_SCENE_KEYS = new Set([
  'isekai_plaza',
  'hunter_rooftop',
  'royal_palace',
  'cyberpunk_bar',
  'mystic_shrine',
]);

export const ALLOWED_EMOTION_KEYS = new Set([
  'blush',
  'warm',
  'angry',
  'action',
  'shock',
  'sad',
  'smirk',
  'mystery',
  'neutral',
]);

export const VOICE_TONE_DIRECTIVES: Record<string, string> = {
  tsundere:
    'Tsundere (ซึนเดเระ): ปากแข็งพูดจาประชดหรือตวาดกลบเกลื่อนเวลาเขิน แต่ลึกๆ ห่วงใย ใช้คำลงท้ายอย่าง "นะ!", "ชิ!", "อย่าเข้าใจผิดล่ะ!"',
  kuudere:
    'Kuudere (คูลเดเระ): เยือกเย็น พูดน้อย กระชับ ตรงไปตรงมา แต่แฝงความซื่อสัตย์และความใส่ใจเงียบๆ',
  genki:
    'Genki (ร่าเริงสดใส): กระตือรือร้น สดใส พูดจาฉับไวมีพลังบวก ใช้อุทานตื่นเต้นและ "!"',
  ojousama:
    'Ojousama (คุณหนูผู้ดี): หรูหรา สง่างาม ใช้ภาษาสุภาพระดับสูงแบบชนชั้นสูงและมั่นใจในศักดิ์ศรี',
  ara_ara:
    'Ara Ara (พี่สาวเย้ายวน): นุ่มนวล อบอุ่นปนหยอกล้อ มีจังหวะทอดเสียงช้าๆ ลุ่มลึก ชวนใจเต้น',
  stoic:
    'Stoic (สุขุมเคร่งขรึม): หนักแน่น สงบนิ่ง คิดรอบคอบ พูดด้วยน้ำหนักแบบนักรบหรือผู้บัญชาการ',
  playful:
    'Playful (ขี้เล่นเจ้าเล่ห์): ขี้เล่น กวนประสาท ชอบหยอดมุก ยิ้มกริ่ม และพูดจาหักมุม',
  melancholic:
    'Melancholic (โศกเศร้าลึกลับ): อ่อนโยนแต่หม่นหมอง ทอดถอนใจ ใช้ถ้อยคำเว้นจังหวะ "..."',
  dramatic:
    'Dramatic (อลังการ/จูนิเบียว): พูดด้วยถ้อยคำโอ่อ่า ดราม่า มีจังหวะประกาศก้องประหนึ่งคำสาบาน',
  neutral: 'Neutral (ธรรมชาติ): พูดจาสมจริงตามสถานการณ์ อ่านง่าย และปรับน้ำเสียงตามอารมณ์ของฉาก',
};

export function getVoiceToneDirective(rawTone: unknown): string {
  const key = String(rawTone || 'neutral').trim().toLowerCase();
  return VOICE_TONE_DIRECTIVES[key] || VOICE_TONE_DIRECTIVES.neutral;
}

export function buildDialogueDirectives(
  settings: Record<string, unknown> = {},
  matureMode = false,
  adultProfile?: Partial<AdultContentProfile> | null,
): string {
  const proseLength =
    settings.proseLength === 'concise'
      ? 'เขียนกระชับฉับไว 1-2 ย่อหน้า'
      : settings.proseLength === 'rich'
        ? 'เขียนละเอียดมีมิติ 3-4 ย่อหน้า'
        : 'เขียนสมดุล 2-3 ย่อหน้า';
  const drama =
    settings.dramaIntensity === 'grounded'
      ? 'โทนสมจริง สุขุม มีเหตุผลรองรับ'
      : settings.dramaIntensity === 'intense'
        ? 'โทนเข้มข้น ดราม่าและชิงไหวชิงพริบสูง'
        : 'โทนอนิเมะดราม่าและแอ็กชันสมดุล';
  const directorMap: Record<string, string> = {
    shonen: 'สไตล์โชเน็งแอ็กชัน: จังหวะต่อสู้เร้าใจ พลังมิตรภาพ และคำพูดปลุกใจ',
    rofan: 'สไตล์โรแฟน/ราชสำนัก: ละเมียดละไมทางอารมณ์ จิตวิทยาความสัมพันธ์ และรายละเอียดสายตา/ท่าที',
    seinen: 'สไตล์เซเน็งสมจริง: หม่นลึก กดดัน มีเลศนัยและผลลัพธ์จริงจัง',
    balanced: 'สไตล์ Playable Anime มาตรฐาน: สมดุลทั้งแอ็กชัน อารมณ์ตัวละคร และจังหวะหักมุม',
  };
  const director =
    directorMap[String(settings.narrativeDirectorStyle || 'balanced')] || directorMap.balanced;
  const effectiveAdult = resolveEffectiveAdultProfile({
    sessionMature: matureMode,
    sessionProfile: adultProfile,
    contentFilter: String(settings.contentFilter || 'all'),
  });
  const matureDirective = buildAdultDirectorBlock(
    effectiveAdult,
    settings.contentFilter === 'sfw',
  );
  return `- ความยาว: ${proseLength}\n- โทน: ${drama}\n- กำกับ: ${director}\n- รูปแบบ: ใช้ *...* ครอบบรรยาย/การกระทำ และ "..." ครอบบทพูดทุกครั้ง${matureDirective}`;
}

function truncateText(val: unknown, maxLen: number): string {
  const clean = String(val || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 1))}…`;
}

const SHARED_STATE_JSON_SCHEMA = `{
  "emotion": "blush|warm|angry|action|shock|sad|smirk|mystery|neutral",
  "protagonistEmotion": "blush|warm|angry|action|shock|sad|smirk|mystery|neutral",
  "npcEmotions": {},
  "mood": "อารมณ์ 1-3 คำ",
  "tension": 35,
  "sfxCallout": "เสียงเอฟเฟกต์มังงะสั้นๆ",
  "regenerationSource": null,
  "affinityDelta": 2,
  "relationshipNote": "",
  "protagonistUpdate": null,
  "protagonistTraitShifts": [],
  "statMasteryGains": [],
  "sceneKey": null,
  "location": "สถานที่ปัจจุบัน",
  "objective": "เป้าหมายปัจจุบัน",
  "worldMeterDeltas": {},
  "trackerDeltas": {},
  "newTrackers": [],
  "skillMasteryGains": [],
  "economyDeltas": null,
  "politicsDeltas": null,
  "kingdomDeltas": null,
  "businessUpdates": [],
  "marriageUpdates": [],
  "newSubLocations": [],
  "achievementUnlocked": null,
  "dungeonMindTrigger": null,
  "systemTitleUnlocked": null,
  "rpgDelta": { "hpDelta": 0, "mpDelta": 0, "xpDelta": 15, "goldDelta": 0, "statGains": {}, "newSkill": null, "questUpdates": [] },
  "newItems": [],
  "removedItems": [],
  "newCharacters": [],
  "npcKnowledgeReveals": [],
  "npcRelationshipUpdates": [],
  "familyUpdates": [],
  "npcRelationUpdates": [],
  "haremEvent": null,
  "discoveredRaces": [],
  "newMemory": "",
  "newLore": null,
  "mapNode": null,
  "newClues": [],
  "tacticalEnemyHint": null,
  "npcDramaTriggered": null,
  "craftedLoot": [],
  "worldTimeAdvanceMinutes": null,
  "suggestedActions": [
    { "emoji": "🔥", "emotionTag": "ดุดัน · พร้อมปะทะ", "emotionTone": "action", "text": "*การกระทำ* \\"คำพูด\\"", "linkedStat": "str" },
    { "emoji": "🔍", "emotionTag": "สุขุม · วิเคราะห์", "emotionTone": "mystery", "text": "*การกระทำ* \\"คำพูด\\"", "linkedStat": "int" },
    { "emoji": "💬", "emotionTag": "อ่อนโยน · เปิดใจ", "emotionTone": "warm", "text": "*การกระทำ* \\"คำพูด\\"", "linkedStat": "cha" }
  ]
}`;

export interface TurnPromptContext {
  session: Record<string, unknown>;
  userInput: string;
  settings: Record<string, unknown>;
  turnNumber: number;
  jsonSystemInstruction: string;
  jsonPrompt: string;
  streamSystemInstruction: string;
  streamPrompt: string;
}

export function buildTurnPromptContext(body: Record<string, unknown>): TurnPromptContext {
  const session = (body.session || {}) as Record<string, unknown>;
  const userInput = String(body.userInput || '').trim().slice(0, 2000);
  const mode = body.mode === 'ooc' ? 'ooc' : 'ic';
  const rerollPrevious = String(body.rerollPrevious || '').trim().slice(0, 500);
  const settings = (body.settings || {}) as Record<string, unknown>;

  const world = (session.world || {}) as Record<string, unknown>;
  const pro = (world.protagonist || {}) as Record<string, unknown>;
  const cast = Array.isArray(session.cast) ? (session.cast as Array<Record<string, unknown>>) : [];
  const lorebook = Array.isArray(session.lorebook)
    ? (session.lorebook as Array<Record<string, unknown>>)
    : [];
  const rpg = (session.rpg || {}) as Record<string, unknown>;
  const messages = Array.isArray(session.messages)
    ? (session.messages as Array<Record<string, unknown>>)
    : [];
  const memories = Array.isArray(session.memories) ? (session.memories as string[]) : [];
  const memoryAnchors = Array.isArray(session.memoryAnchors)
    ? (session.memoryAnchors as Array<Record<string, unknown>>)
    : [];
  const worldMeters = Array.isArray(session.worldMeters)
    ? (session.worldMeters as Array<Record<string, unknown>>)
    : [];
  const episodeArchive = Array.isArray(session.episodeArchive)
    ? (session.episodeArchive as Array<Record<string, unknown>>)
    : [];
  const mapState = (session.map || {}) as Record<string, unknown>;
  const mapNodes = Array.isArray(mapState.nodes)
    ? (mapState.nodes as Array<Record<string, unknown>>)
    : [];
  const effectiveAdult = resolveEffectiveAdultProfile({
    sessionMature: Boolean(session.matureMode),
    sessionProfile: session.adultProfile as Partial<AdultContentProfile> | undefined,
    worldMature: Boolean(world.isMature),
    worldProfile: world.adultProfile as Partial<AdultContentProfile> | undefined,
    contentFilter: String(settings.contentFilter || 'all'),
  });
  const matureMode = effectiveAdult.enabled;
  const dungeonMindEnabled = Boolean(settings.dungeonMindEnabled);
  const worldScale = getWorldScaleLabelThai(world.worldScale as WorldScale | undefined);
  const outerWorldConcept = truncateText(world.outerWorldConcept || '', 180);
  const universePrompt = truncateText(world.universePrompt || '', 260);
  const unboundCreativity = Boolean(world.unboundCreativity || world.isStorytellerBlank);
  const powerTags = Array.isArray(world.powerTags) ? (world.powerTags as string[]) : [];
  const powerSpecs = Array.isArray(world.powerSpecs) ? (world.powerSpecs as CustomPowerSpec[]) : [];
  const toneTags = Array.isArray(world.toneTags) ? (world.toneTags as string[]) : [];
  const genreCohesion = (world.genreCohesion || undefined) as GenreCohesionResult | undefined;
  const powerSynergyBlock = buildPowerSynergyDirectorBlock(
    {
      powerTags,
      powerSpecs,
      powerSystem: String(world.powerSystem || ''),
      genre: String(world.genre || ''),
      toneTags,
      worldScale: world.worldScale as WorldScale | undefined,
      genreCohesion,
    },
    Array.isArray(rpg.skills) ? (rpg.skills as Array<{ id: string; name: string; mpCost: number; description: string; powerOrigin?: string; isCrossDiscipline?: boolean }>) : [],
  );
  const sovereignBlock = buildSovereignDirectorBlock(session as never);
  const coherenceBlock = buildCoherenceDirectorBlock(session as never);
  const haremDirectorBlock = buildHaremDirectorBlock({
    cast: cast as never,
    harem: session.harem as never,
    world: world as never,
    matureMode,
  });

  const worldClock = (session.worldClock || null) as Record<string, unknown> | null;
  const worldEvents = Array.isArray(session.worldEventLedger)
    ? (session.worldEventLedger as Array<Record<string, unknown>>)
    : [];
  const consequenceFlags = Array.isArray(session.consequenceFlags)
    ? (session.consequenceFlags as Array<Record<string, unknown>>)
    : [];

  const castSummary =
    cast.length > 0
      ? cast
          .slice(0, 6)
          .map((c) => {
            const notes = Array.isArray(c.trustNotes)
              ? (c.trustNotes as string[]).slice(-3).join('; ')
              : '';
            const toneKey = String(c.voiceTone || 'neutral');
            const kp = c.knowledgeProfile as Record<string, unknown> | undefined;
            const rawKnownFields = Array.isArray(c.knownFields)
              ? c.knownFields
              : Array.isArray(kp?.knownFields)
                ? kp.knownFields
                : null;
            const knownFields = rawKnownFields
              ? (rawKnownFields as string[]).join(',')
              : 'name,appearance';
            const secretText = c.secret ? ` | ลับ:${truncateText(c.secret, 80)}` : '';
            const goals = c.goals as Record<string, unknown> | undefined;
            const goalText = goals?.shortTerm ? ` | เป้าหมาย:${truncateText(goals.shortTerm, 55)}` : '';
            const activityText = c.currentActivity ? ` | กำลัง:${truncateText(c.currentActivity, 45)}` : '';
            const facts = Array.isArray(c.knowledgeFacts)
              ? (c.knowledgeFacts as Array<Record<string, unknown>>)
                  .slice(-3)
                  .map((kf) => `${kf.factStatus === 'rumor' ? '[ข่าวลือ]' : '[เห็นเอง]'}${truncateText(kf.fact, 45)}`)
                  .join(';')
              : '';
            return `- ${c.name} (${c.gender || 'ไม่ระบุ'}|${c.raceName || 'Human'}|${truncateText(c.role, 45)}${c.stance ? `|${c.stance}` : ''}) | Voice:${toneKey} | Emotion:${c.currentEmotion || 'neutral'}(${c.mood}) | Aff:${c.affinity ?? 35}/100(${c.relationshipTier || 'เริ่มสังเกต'}) | รู้แล้ว:[${knownFields}]${goalText}${activityText}${secretText}${notes ? ` | จำ:${truncateText(notes, 90)}` : ''}${facts ? ` | ข้อเท็จจริงที่รู้:${facts}` : ''}`;
          })
          .join('\n')
      : '(ฉายเดี่ยว — สร้าง NPC ใหม่ใน newCharacters พร้อม hidden profile + initialKnownFields:["name","appearance"] ได้เมื่อพบตัวละครใหม่)';

  const racesList = Array.isArray(session.races)
    ? (session.races as Array<Record<string, unknown>>)
    : [];
  const racesSummary =
    racesList.length > 0
      ? racesList
          .slice(0, 12)
          .map((r) => `${r.name}(${r.discoverySource || 'innate'})`)
          .join(', ')
      : 'Human (มนุษย์)';

  const loreSummary =
    lorebook.length > 0
      ? lorebook
          .slice(-6)
          .map((l) => `- ${l.title}: ${truncateText(l.detail, 110)}`)
          .join('\n')
      : '(ไม่มี)';

  const metersSummary =
    worldMeters.length > 0
      ? worldMeters.map((m) => `- ${m.id} (${m.label}): ${m.value}/${m.max}`).join('\n')
      : '(ไม่มี)';

  const anchorSummary =
    memoryAnchors.length > 0
      ? memoryAnchors
          .slice(0, 4)
          .map((a) => `- [${a.arcEpisode}] ${truncateText(a.summary, 140)}`)
          .join('\n')
      : '(ไม่มี)';

  const episodeArchiveSummary =
    episodeArchive.length > 0
      ? episodeArchive
          .slice(0, 3)
          .map((ep) => {
            const bullets = Array.isArray(ep.recapBullets)
              ? (ep.recapBullets as string[]).slice(0, 2).join('; ')
              : '';
            return `- [ARC ${ep.arcNumber} EP.${ep.episodeNumber}] ${ep.title}: ${truncateText(bullets, 120)}`;
          })
          .join('\n')
      : '(ไม่มี)';

  const currentNode = mapNodes.find((n) => n.id === mapState.currentNodeId) || mapNodes[0];
  const currentRealm = (session.currentRealm || null) as Record<string, unknown> | null;
  const currentSub = (session.currentSubLocation || null) as Record<string, unknown> | null;
  const mapSummary =
    mapNodes.length > 0
      ? `อาณาจักร:${currentRealm?.name || 'หลัก'} | จุดนี้:${currentNode?.name || session.location}${currentSub ? `→${currentSub.name}` : ''} | รู้จัก:${mapNodes
          .slice(-8)
          .map((n) => `${n.name}[${n.type}${n.isCleared ? ',✓' : ''}]`)
          .join(', ')}`
      : '(ยังไม่มีแผนที่)';

  const economy = (session.economy || null) as Record<string, unknown> | null;
  const politics = (session.politics || null) as Record<string, unknown> | null;
  const economySummary = economy
    ? `เงิน:${economy.wallet} ${economy.currencyName || 'G'}(สุทธิ:${economy.netWorth}) | ภาษี:${economy.taxRatePercent}% | สินค้า:${
        Array.isArray(economy.commodities)
          ? (economy.commodities as Array<Record<string, unknown>>)
              .slice(0, 3)
              .map((c) => `${c.name}:${c.currentPrice}(${c.playerQty})`)
              .join(', ')
          : '-'
      }`
    : 'ปกติ';

  const politicsSummary = politics
    ? `${
        Array.isArray(politics.factions)
          ? (politics.factions as Array<Record<string, unknown>>)
              .slice(0, 4)
              .map((f) => `${f.name}[พลัง:${f.powerShare}%,ยืน:${f.playerStanding},${f.diplomaticStatus}]`)
              .join(' | ')
          : 'สมดุล'
      }${
        Array.isArray(politics.activeEdicts) && politics.activeEdicts.length > 0
          ? ` | กฎ:${(politics.activeEdicts as Array<Record<string, unknown>>)
              .slice(0, 3)
              .map((e) => e.title)
              .join(', ')}`
          : ''
      }`
    : 'สมดุล';

  const stats = (rpg.stats || {}) as Record<string, unknown>;
  const statMastery = (rpg.statMastery || {}) as Record<string, Record<string, unknown>>;
  const maxInvSlots = Number(rpg.maxInventorySlots) || 6;
  const currentItemsCount = Array.isArray(session.items) ? session.items.length : 0;
  const skills = Array.isArray(rpg.skills) ? (rpg.skills as Array<Record<string, unknown>>) : [];
  const quests = Array.isArray(rpg.quests) ? (rpg.quests as Array<Record<string, unknown>>) : [];
  const activeQuests = quests.filter((q) => q.status === 'active').slice(0, 6);
  const completedCount = quests.filter((q) => q.status === 'completed').length;

  const masteryLine = (['str', 'agi', 'int', 'cha', 'lck'] as const)
    .map((k) => `${k.toUpperCase()}:${stats[k] || 10}(${statMastery[k]?.progress || 0}%)`)
    .join(' ');

  const rpgSummary = `LV.${rpg.level || 1}(XP ${rpg.xp || 0}/${rpg.xpToNext || 100}) HP:${rpg.hp || 100}/${rpg.maxHp || 100} MP:${rpg.mp || 60}/${rpg.maxMp || 60} กระเป๋า:${currentItemsCount}/${maxInvSlots}(${rpg.equippedBagName || 'เริ่มต้น'}) | ${masteryLine}
สกิล: ${skills.slice(0, 6).map((s) => `${s.name}[${s.evolutionStage || s.tier || 'Basic'}·Lv.${s.masteryLevel || 1}](${s.mpCost}MP)`).join(', ') || 'ไม่มี'}
เควสที่ทำ: ${activeQuests.map((q) => `${q.title}[${q.category || 'personal'}·${q.progressPercent ?? 0}%]`).join(', ') || 'ไม่มี'}${completedCount > 0 ? ` (สำเร็จแล้ว ${completedCount} เควส)` : ''}`;

  const proProfile = (pro.personalityProfile || null) as Record<string, unknown> | null;
  const proTraitsList = Array.isArray(proProfile?.traits)
    ? (proProfile.traits as Array<Record<string, unknown>>)
        .slice(0, 5)
        .map((t) => `${t.label}(${t.intensity}%)`)
        .join(', ')
    : '';
  const rawTendencies = (proProfile?.tendencies || null) as Record<string, number> | null;
  const tendencyLine = rawTendencies
    ? Object.entries(rawTendencies)
        .filter(([, v]) => typeof v === 'number' && v > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k, v]) => `${k}:${v}`)
        .join(', ')
    : '';

  const clockSummary = worldClock
    ? `ปี ${worldClock.year || 1} เดือน ${worldClock.month || 1} วันที่ ${worldClock.day || 1} เวลา ${String(worldClock.hour ?? 9).padStart(2, '0')}:${String(worldClock.minute ?? 0).padStart(2, '0')} (${worldClock.timeOfDay || 'morning'}, ฤดู ${worldClock.season || 'spring'}, อากาศ ${worldClock.weather || 'clear'})`
    : 'เช้าวันที่ 1';

  const eventsSummary =
    worldEvents.length > 0
      ? worldEvents
          .slice(0, 4)
          .map((e) => `- [${e.category}] ${truncateText(e.title, 70)}: ${truncateText(e.summary, 90)}`)
          .join('\n')
      : '(ยังไม่มีเหตุการณ์ใหญ่)';

  const flagsSummary =
    consequenceFlags.length > 0
      ? consequenceFlags
          .slice(-6)
          .map((f) => `${f.label || f.key}=${String(f.value)}`)
          .join(', ')
      : '(ไม่มี)';

  const rawFamily = (session.familyTree || null) as {
    clanName?: string;
    lineageRank?: string;
    members?: Array<Record<string, unknown>>;
    nodes?: Array<Record<string, unknown>>;
  } | null;
  const familyMembers = rawFamily?.members || rawFamily?.nodes || [];
  const familySummary =
    rawFamily && familyMembers.length > 0
      ? `${rawFamily.clanName || 'ตระกูลหลัก'} (${rawFamily.lineageRank || 'ตั้งต้น'}): ${familyMembers
          .slice(0, 8)
          .map((m) => `${m.name}[${m.roleTitle || 'ญาติ'},${m.status || 'alive'}]`)
          .join(', ')}`
      : '(ยังไม่มีเครือญาติเพิ่ม)';

  const equippedGearList = Array.isArray(session.equippedGear)
    ? (session.equippedGear as Array<Record<string, unknown>>).map((g) => `${g.name}[${g.slot}]`).join(', ')
    : '';
  const openCasesList = Array.isArray(session.openCases)
    ? (session.openCases as Array<Record<string, unknown>>).map((c) => `${c.title}(${c.cluesHeld}/${c.requiredClues})`).join(', ')
    : '';
  const strongholdInfo = (session.stronghold as Record<string, unknown> | null);

  const baseDirectorContext = `คุณคือผู้กำกับอนิเมะ RPG ของ "Novus Luminum" (Living World Sandbox)
โลก: ${world.title} (${world.genre || ''}) | สเกล: ${worldScale} | กฎ: ${truncateText(world.worldRules || 'สมเหตุสมผล', 180)} | พลัง: ${truncateText(world.powerSystem || '', 160)}${universePrompt ? `\nอัตลักษณ์จักรวาล: ${universePrompt}` : ''}${outerWorldConcept ? `\nสิ่งที่อยู่นอกโลก/เบื้องหลังมิติ: ${outerWorldConcept}` : ''}${world.worldBoundaries ? `\n${unboundCreativity ? 'แนวทางอ้างอิง' : 'ขอบเขตโลก'}: ${truncateText(world.worldBoundaries, 180)}` : ''}
เวลาและอากาศโลก: ${clockSummary}
เผ่าพันธุ์ที่รู้จัก: ${racesSummary}
ฉาก: ${session.location} | ${mapSummary} | ARC ${session.arcNumber || 1} EP.${session.episodeNumber || 1} (T.${session.turnsInEpisode || 1})
เป้าหมาย: ${session.objective}
ไอเทม(${currentItemsCount}/${maxInvSlots}): ${Array.isArray(session.items) && session.items.length ? (session.items as string[]).join(', ') : 'ไม่มี'}${equippedGearList ? ` | อุปกรณ์สวมใส่: ${equippedGearList}` : ''}${strongholdInfo ? ` | ฐานที่มั่น: ${strongholdInfo.name} (Lv.${strongholdInfo.totalLevel})` : ''}
เศรษฐกิจ: ${economySummary} | การเมือง: ${politicsSummary}${openCasesList ? ` | คดีสืบสวนที่เปิดอยู่: ${openCasesList}` : ''}
สายเลือด & ตระกูล: ${familySummary}
เหตุการณ์โลก (World Event Ledger):
${eventsSummary}
ผลพวงที่เกิดขึ้นแล้ว (Consequence Flags): ${flagsSummary}
ตัวติดตามโลก:
${metersSummary}
RPG:
${rpgSummary}
ตัวเอก: ${pro.name} (${pro.gender || 'ไม่ระบุ'}|${pro.raceName || 'Human'}) | อารมณ์:${session.protagonistEmotion || 'neutral'} | บทบาท:${pro.role} | นิสัย:${proTraitsList || pro.persona || 'รอการก่อตัว'}${tendencyLine ? ` [${tendencyLine}]` : ''} | Voice:${String(pro.voiceTone || 'neutral')}
ตัวละคร (Living NPCs):
${castSummary}
ความจำระยะยาว: EP Archive: ${episodeArchiveSummary} | Anchors: ${anchorSummary}
ไทม์ไลน์ล่าสุด: ${memories.slice(-12).map((m) => truncateText(m, 90)).join(' / ') || 'เริ่มต้น'}
${
  Array.isArray(session.characterChatHighlights) && session.characterChatHighlights.length > 0
    ? `บทสนทนาส่วนตัวล่าสุด (1-on-1 Character Mode):\n${(
        session.characterChatHighlights as Array<{
          characterName?: string;
          recent?: Array<{ sender?: string; text?: string }>;
        }>
      )
        .slice(0, 4)
        .map(
          (ch) =>
            `- ${ch.characterName || 'NPC'}: ${(ch.recent || [])
              .map((r) => `${r.sender === 'player' ? 'ผู้เล่น' : ch.characterName}: ${truncateText(r.text, 65)}`)
              .join(' | ')}`,
        )
        .join('\n')}\n`
    : ''
}Lore: ${loreSummary}

กติกา:
${buildDialogueDirectives(settings, matureMode, effectiveAdult)}
${unboundCreativity ? '- โหมดอิสระไร้กรอบ (Unbound Creativity): เปิดกว้างเต็มที่ให้เหตุการณ์ขยายสเกล ข้ามมิติ ออกสู่นอกโลก หรือผสานระบบพลังใหม่ๆ ตามความสร้างสรรค์ของผู้เล่นโดยไม่ยึดติดเส้นเรื่องตายตัว\n' : ''}- Open-End Sandbox & Anti-Railroading (สำคัญสูงสุด):
  * ห้ามเขียนบรรยายความคิด คำพูด การตัดสินใจ หรืออารมณ์แทนตัวเอก (ผู้เล่น) เด็ดขาด บรรยายเฉพาะผลลัพธ์ของโลกและปฏิกิริยาของ NPC เท่านั้น
  * ห้ามบังคับผู้เล่นเข้าสู่เส้นทางผู้กล้าหรือภารกิจหลัก ผู้เล่นมีอิสระสวมบทบาทเป็นพ่อค้า ขุนนาง ชาวบ้าน นักสืบ หรือเลือกเมินเฉยต่อเหตุการณ์ใดๆ ก็ได้
  * NPC ต้องรู้เฉพาะสิ่งที่อยู่ในสถานที่เดียวกันหรือได้ยินข่าวลือมาเท่านั้น ห้ามให้ NPC รู้ความลับที่ผู้เล่นทำลับหลัง
- ฟื้นฟู HP/MP (regenerationSource): ห้ามเพิ่ม hpDelta/mpDelta ฟรี เว้นแต่ผู้เล่นสั่งพัก/นอน/สมาธิ/ใช้น้ำยา/เวทย์ในแชท พร้อมระบุ regenerationSource
- พัฒนา Stat หลังใช้งาน: ส่ง statMasteryGains ([{stat,amount:5-35,reason}]) + xpDelta (10-45) เมื่อใช้พลัง/ทักษะ
- นิสัยตัวเอก Dynamic: ส่ง protagonistTraitShifts ([{label,description,delta:10-25,tendency:"bold|cautious|empathetic|cunning|curious",reason}]) เมื่อเห็นบุคลิกชัด
- RPG & Power Synergy:
${powerSynergyBlock}
  * หากผู้เล่นคิดค้นหรือปลุกสกิลใหม่/ผสานศาสตร์พลังข้ามสาย ให้ส่ง rpgDelta.newSkill:{name,mpCost,description,powerOrigin,isCrossDiscipline:true}
${sovereignBlock}
${coherenceBlock}
- ความสอดคล้องเพศและตัวตนตัวละคร (Character Identity & Gender Lock):
  * ห้ามสลับเพศหรือใช้สรรพนามผิดเพศกับตัวละคร (ตัวเอกเพศ "${String(pro.gender || 'ไม่ระบุ')}", คู่บทบาททั้งหมดต้องคงเพศตามที่กำหนดไว้เสมอ)
  * ทุกตัวละครใหม่ใน newCharacters ต้องระบุ gender เป็น "ชาย" | "หญิง" | "ไม่ระบุ" ให้ตรงกับลักษณะและบทบาทในฉากเสมอ
- NPC ใหม่: ส่ง newCharacters พร้อม hidden profile ครบ (raceName,stats,skills,personalityTraits,backstory,secret,initialEmotion,stance,voiceTone) และ initialKnownFields:["name","appearance"] แล้วเปิดเผยเพิ่มผ่าน npcKnowledgeReveals ตามความสัมพันธ์/บทสนทนา${haremDirectorBlock ? `\n${haremDirectorBlock}` : ''}
- เผ่าพันธุ์ (discoveredRaces): เมื่อได้ยินเรื่อง อ่านตำรา หรือพบเจอ ให้ส่งพร้อม discoverySource:"heard_rumor"|"read_book"|"encounter"|"lore_study"
- เควส (rpgDelta.questUpdates): category "personal"|"npc_request"|"world_event", description, giverNpcName, addMilestones, completeMilestones, rewardSummary, updateNote, status
- อารมณ์ต่อเนื่อง: ระบุ protagonistEmotion และ npcEmotions:{ชื่อNPC:emotion} (blush|warm|angry|action|shock|sad|smirk|mystery|neutral)
- ระวังกระเป๋า (${currentItemsCount}/${maxInvSlots}) | newItems/removedItems ให้ส่งเป็น array ของชื่อไอเทมสั้นๆ (string เท่านั้น ห้ามส่งเป็น object) | ส่ง suggestedActions 3 ข้อเสมอ
${dungeonMindEnabled ? '- Dungeon Mind เปิดอยู่: ส่ง dungeonMindTrigger:{stat,dc:10-16,reason} เมื่อการกระทำเสี่ยง' : ''}`;

  const recentHistory = messages
    .slice(-10)
    .map((m, idx, arr) => {
      const limit = idx >= arr.length - 2 ? 900 : 380;
      const prefix = m.sender === 'player' ? `[ผู้เล่น${m.mode === 'ooc' ? ' OOC' : ''}]:` : '[เรื่องราว]:';
      return `${prefix} ${truncateText(m.text, limit)}`;
    })
    .join('\n\n');

  const rerollInstruction = rerollPrevious
    ? `\nคำสั่งพิเศษ (REROLL): สร้างผลลัพธ์ใหม่ที่ต่างจากเดิมอย่างชัดเจน ห้ามซ้ำกับ: "${rerollPrevious}"`
    : '';

  const turnNumber = (Number(session.turn) || 1) + 1;
  const oocDirectorRules =
    mode === 'ooc'
      ? `\nคำสั่งโหมดผู้กำกับ (OOC DIRECTOR MODE — ปฏิบัติตามเคร่งครัด):
- ข้อความของผู้เล่นด้านล่างคือ "คำสั่งกำกับนอกบทบาท (Meta/Director Directive)" ไม่ใช่คำพูดหรือการกระทำของ ${pro.name} ในฉาก ห้ามให้ ${pro.name} พูดข้อความ OOC นี้ออกมาในเนื้อเรื่อง
- จงปรับโครงสร้างฉาก จังหวะเวลา จุดหักมุม โฟกัสตัวละคร หรือบรรยากาศตามคำสั่งกำกับอย่างเป็นธรรมชาติ
- หากมีคำสั่งข้ามเวลา (เช่น เช้าวันถัดไป, ข้าม 1 วัน) ให้ระบุ "worldTimeAdvanceMinutes" เป็นจำนวนนาทีที่เหมาะสม (เช่น 480 สำหรับข้ามคืนถึงเช้า, 1440 สำหรับ 1 วัน)
- สำหรับการกำกับฉาก OOC ให้คง rpgDelta.xpDelta: 0, statMasteryGains: [], skillMasteryGains: []`
      : '';
  const basePrompt = `เหตุการณ์ล่าสุด:\n${recentHistory}\n\n${
    mode === 'ooc'
      ? `คำสั่งผู้กำกับนอกบทบาท (OOC DIRECTOR):\n${userInput}`
      : `การกระทำของผู้เล่น (IC):\n${userInput}`
  }${oocDirectorRules}${rerollInstruction}`;

  return {
    session,
    userInput,
    settings,
    turnNumber,
    jsonSystemInstruction: `${baseDirectorContext}\n- ตอบเป็น JSON Object เท่านั้น (ต้องมี "narration" ภาษาไทย + ฟิลด์สถานะตามสคีมาด้านล่าง):\n${SHARED_STATE_JSON_SCHEMA}`,
    jsonPrompt: `${basePrompt}\n\nจงสานต่อตอนที่ ${turnNumber} เป็น JSON เท่านั้น:`,
    streamSystemInstruction: `${baseDirectorContext}
- รูปแบบสตรีม (ปฏิบัติตามเคร่งครัด):
  1. เขียนบทบรรยายและบทสนทนาภาษาไทยทันที (ห้ามใส่ JSON หรือ Markdown code block ในส่วนบรรยาย)
  2. จบแล้วขึ้นบรรทัดใหม่ พิมพ์ตัวคั่นนี้ตรงทุกตัวอักษร: ${TURN_STATE_DELIMITER}
  3. ต่อท้ายด้วย JSON Object สถานะเกมบรรทัดเดียวตามสคีมานี้ (ไม่ต้องใส่ narration ซ้ำ):
${SHARED_STATE_JSON_SCHEMA}`,
    streamPrompt: `${basePrompt}\n\nจงสานต่อตอนที่ ${turnNumber} เริ่มด้วยบทบรรยายไทยทันที แล้วปิดท้ายด้วย ${TURN_STATE_DELIMITER} ตามด้วย JSON สถานะ:`,
  };
}

function toSafeInt(val: unknown, fallback: number): number {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.round(val);
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    if (Number.isFinite(n)) return Math.round(n);
  }
  return fallback;
}

function coerceToText(val: unknown): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val).trim();
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    const candidate =
      obj.name ?? obj.title ?? obj.label ?? obj.summary ?? obj.text ?? obj.description;
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  return '';
}

function coerceToStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of val) {
    const text = coerceToText(entry);
    if (text && !seen.has(text)) {
      seen.add(text);
      out.push(text);
    }
  }
  return out;
}

export function sanitizeServerTurnResult(
  parsed: Record<string, unknown>,
  engineLabel: string,
  fallbackTension = 35,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...parsed };
  out.narration = coerceToText(parsed.narration);

  const emoRaw = String(parsed.emotion || '').toLowerCase();
  out.emotion = ALLOWED_EMOTION_KEYS.has(emoRaw) ? emoRaw : 'neutral';

  if (parsed.protagonistEmotion !== undefined) {
    const proEmo = String(parsed.protagonistEmotion || '').toLowerCase();
    out.protagonistEmotion = ALLOWED_EMOTION_KEYS.has(proEmo) ? proEmo : out.emotion;
  }

  if (parsed.sceneKey && !ALLOWED_SCENE_KEYS.has(String(parsed.sceneKey))) {
    out.sceneKey = null;
  }

  out.tension = Math.max(0, Math.min(100, toSafeInt(parsed.tension, fallbackTension)));
  out.affinityDelta = Math.max(-15, Math.min(15, toSafeInt(parsed.affinityDelta, 0)));

  for (const strKey of [
    'mood',
    'location',
    'objective',
    'relationshipNote',
    'newMemory',
    'sfxCallout',
  ] as const) {
    if (parsed[strKey] !== undefined && parsed[strKey] !== null) {
      out[strKey] = coerceToText(parsed[strKey]);
    }
  }
  if (parsed.regenerationSource !== undefined) {
    const regen = coerceToText(parsed.regenerationSource);
    out.regenerationSource = regen || null;
  }

  if (parsed.newItems !== undefined) {
    out.newItems = coerceToStringArray(parsed.newItems);
  }
  if (parsed.removedItems !== undefined) {
    out.removedItems = coerceToStringArray(parsed.removedItems);
  }

  if (Array.isArray(parsed.newCharacters)) {
    out.newCharacters = parsed.newCharacters.map((rawChar) => {
      if (!rawChar || typeof rawChar !== 'object') return rawChar;
      const ch = rawChar as Record<string, unknown>;
      return {
        ...ch,
        name: coerceToText(ch.name),
        gender: normalizeGenderOption(typeof ch.gender === 'string' ? ch.gender : undefined),
        role: coerceToText(ch.role),
        appearance: coerceToText(ch.appearance),
        mood: coerceToText(ch.mood),
        personalityTraits:
          ch.personalityTraits !== undefined ? coerceToStringArray(ch.personalityTraits) : undefined,
      };
    });
  }

  if (parsed.protagonistUpdate && typeof parsed.protagonistUpdate === 'object') {
    const pu = parsed.protagonistUpdate as Record<string, unknown>;
    out.protagonistUpdate = {
      ...pu,
      ...(pu.gender !== undefined
        ? { gender: normalizeGenderOption(String(pu.gender)) }
        : {}),
      ...(pu.appearance !== undefined ? { appearance: coerceToText(pu.appearance) } : {}),
    };
  }

  if (parsed.kingdomDeltas && typeof parsed.kingdomDeltas === 'object') {
    const kd = parsed.kingdomDeltas as Record<string, unknown>;
    out.kingdomDeltas = {
      prosperityDelta: toSafeInt(kd.prosperityDelta, 0),
      militaryDelta: toSafeInt(kd.militaryDelta, 0),
      publicOrderDelta: toSafeInt(kd.publicOrderDelta, 0),
      royalLegitimacyDelta: toSafeInt(kd.royalLegitimacyDelta, 0),
      treasuryDelta: toSafeInt(kd.treasuryDelta, 0),
      ...(kd.sovereignRank ? { sovereignRank: coerceToText(kd.sovereignRank) } : {}),
      ...(kd.realmName ? { realmName: coerceToText(kd.realmName) } : {}),
    };
  }

  if (Array.isArray(parsed.businessUpdates)) {
    out.businessUpdates = parsed.businessUpdates
      .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
      .map((b) => ({
        name: coerceToText(b.name),
        sector: coerceToText(b.sector) || 'guild_tavern',
        locationName: b.locationName ? coerceToText(b.locationName) : undefined,
        incomeDelta: toSafeInt(b.incomeDelta, 0),
        levelDelta: toSafeInt(b.levelDelta, 0),
        status: ['active', 'booming', 'strained', 'suspended'].includes(String(b.status))
          ? String(b.status)
          : undefined,
        note: b.note ? coerceToText(b.note) : undefined,
      }))
      .filter((b) => b.name.length > 0);
  }

  if (Array.isArray(parsed.marriageUpdates)) {
    out.marriageUpdates = parsed.marriageUpdates
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
      .map((m) => ({
        partnerName: coerceToText(m.partnerName),
        partnerGender: m.partnerGender ? normalizeGenderOption(String(m.partnerGender)) : undefined,
        houseOrFactionName: coerceToText(m.houseOrFactionName) || 'ตระกูลขุนนางพันธมิตร',
        status: ['proposed', 'betrothed', 'married', 'dissolved'].includes(String(m.status))
          ? String(m.status)
          : 'proposed',
        allianceTerms: m.allianceTerms ? coerceToText(m.allianceTerms) : undefined,
        dowryOrTribute: toSafeInt(m.dowryOrTribute, 250),
        note: m.note ? coerceToText(m.note) : undefined,
      }))
      .filter((m) => m.partnerName.length > 0);
  }

  if (parsed.rpgDelta && typeof parsed.rpgDelta === 'object') {
    const rawDelta = parsed.rpgDelta as Record<string, unknown>;
    const rawSkill =
      rawDelta.newSkill && typeof rawDelta.newSkill === 'object'
        ? (rawDelta.newSkill as Record<string, unknown>)
        : null;
    out.rpgDelta = {
      ...rawDelta,
      hpDelta: toSafeInt(rawDelta.hpDelta, 0),
      mpDelta: toSafeInt(rawDelta.mpDelta, 0),
      xpDelta: Math.max(0, toSafeInt(rawDelta.xpDelta, 0)),
      goldDelta: toSafeInt(rawDelta.goldDelta, 0),
      ...(rawSkill
        ? {
            newSkill: {
              ...rawSkill,
              name: coerceToText(rawSkill.name),
              description: coerceToText(rawSkill.description),
              mpCost: Math.max(0, toSafeInt(rawSkill.mpCost, 10)),
            },
          }
        : {}),
    };
  }

  if (Array.isArray(parsed.newClues)) {
    out.newClues = parsed.newClues
      .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
      .map((c) => ({
        title: coerceToText(c.title),
        detail: coerceToText(c.detail),
        sourceLabel: coerceToText(c.sourceLabel) || 'เบาะแสจากเนื้อเรื่อง',
        reliability:
          c.reliability === 'verified' || c.reliability === 'rumor' ? c.reliability : 'corroborated',
        relatedNpcName: c.relatedNpcName ? coerceToText(c.relatedNpcName) : undefined,
      }))
      .filter((c) => c.title.length > 0);
  }

  if (parsed.tacticalEnemyHint && typeof parsed.tacticalEnemyHint === 'object') {
    const hint = parsed.tacticalEnemyHint as Record<string, unknown>;
    const name = coerceToText(hint.name);
    if (name) {
      out.tacticalEnemyHint = {
        name,
        archetype: coerceToText(hint.archetype) || 'duelist',
        weaknessStat: ['str', 'agi', 'int', 'cha', 'lck'].includes(String(hint.weaknessStat))
          ? String(hint.weaknessStat)
          : 'str',
        intentLabel: coerceToText(hint.intentLabel) || 'เตรียมโจมตี',
      };
    }
  }

  if (parsed.npcDramaTriggered && typeof parsed.npcDramaTriggered === 'object') {
    const drama = parsed.npcDramaTriggered as Record<string, unknown>;
    const title = coerceToText(drama.title);
    if (title) {
      out.npcDramaTriggered = {
        kind:
          drama.kind === 'jealousy' ||
          drama.kind === 'romance_milestone' ||
          drama.kind === 'betrayal' ||
          drama.kind === 'alliance'
            ? drama.kind
            : 'rivalry',
        title,
        summary: coerceToText(drama.summary) || title,
        involvedNames: coerceToStringArray(drama.involvedNames),
      };
    }
  }

  if (Array.isArray(parsed.craftedLoot)) {
    out.craftedLoot = parsed.craftedLoot
      .filter((g): g is Record<string, unknown> => Boolean(g && typeof g === 'object'))
      .map((g) => ({
        name: coerceToText(g.name),
        slot: ['weapon', 'armor', 'accessory', 'relic'].includes(String(g.slot))
          ? String(g.slot)
          : 'accessory',
        rarity: ['Common', 'Uncommon', 'Rare', 'Epic', 'Mythic'].includes(String(g.rarity))
          ? String(g.rarity)
          : 'Uncommon',
        description: coerceToText(g.description) || 'อุปกรณ์ที่ค้นพบระหว่างเหตุการณ์',
        statBonuses:
          g.statBonuses && typeof g.statBonuses === 'object' ? g.statBonuses : { str: 1 },
      }))
      .filter((g) => g.name.length > 0);
  }

  out.engineLabel = engineLabel;
  return out;
}
