import type {
  CastMember,
  CharacterChatMessage,
  EmotionKey,
  NpcKnowledgeField,
  SessionState,
} from '../types';
import { formatWorldClockThai, createInitialWorldClock } from './worldClock/worldClock';
import { applyRelationshipDimensionDeltas, enrichCastMember } from './npcSimulation/npcEngine';
import { recordCharacterMemory, addCharacterKnowledgeFact } from './characterMemory/memoryEngine';

export interface CharacterModeReplyResult {
  replyText: string;
  emotion: EmotionKey;
  trustDelta: number;
  respectDelta: number;
  friendshipDelta: number;
  suspicionDelta: number;
  memoryCreated?: string;
}

export function generateOfflineCharacterReply(
  session: SessionState,
  character: CastMember,
  playerMessage: string,
): CharacterModeReplyResult {
  const enriched = enrichCastMember(character, {
    mapNodes: session.map?.nodes,
    factions: session.politics?.factions,
    currentNodeId: session.map?.currentNodeId,
    timeOfDay: session.worldClock?.timeOfDay,
  });
  const text = playerMessage.trim();
  const lower = text.toLowerCase();
  const dims = enriched.relationshipDimensions!;
  const recentMem = (enriched.characterMemories || []).slice(-1)[0];
  const latestRumor = (enriched.knowledgeFacts || []).find((f) => f.factStatus === 'rumor');
  const voiceTone = enriched.voiceTone || 'neutral';
  const locShort = session.location.split('—')[0].trim();

  const isGreeting = /(สวัสดี|เป็นไง|สบายดี|อยู่ไหน|ทำอะไร)/.test(lower);
  const isAskSecret = /(ความลับ|เบื้องหลัง|อดีต|จริงหรือ|โกหก|แผน)/.test(lower);
  const isOfferHelpOrWarm = /(ช่วย|เชื่อใจ|ขอบคุณ|ห่วง|ไปด้วย|ปกป้อง|ร่วมมือ)/.test(lower);
  const isAskWorld = /(ข่าว|เมือง|ราคา|กบฏ|เหตุการณ์|สถานการณ์)/.test(lower);
  const isProvoke = /(ขู่|สงสัย|โกง|ศัตรู|ไม่ไว้ใจ|โจมตี)/.test(lower);

  let emotion: EmotionKey = enriched.currentEmotion || 'warm';
  let trustDelta = 1;
  let respectDelta = 1;
  let friendshipDelta = 1;
  let suspicionDelta = 0;
  let coreLine = '';
  let actionLine = `*${enriched.name} เงยหน้าขึ้นจากการ${enriched.currentActivity || 'สังเกตการณ์'} และหันมาสบตาคุณ*`;
  let memoryCreated = '';

  if (isProvoke) {
    emotion = 'angry';
    trustDelta = -4;
    respectDelta = -1;
    friendshipDelta = -3;
    suspicionDelta = 6;
    actionLine = `*${enriched.name} ถอยหลังครึ่งก้าว แววตาคมกริบจับจ้องทุกท่าทีของคุณ*`;
    coreLine = `"ระวังคำพูดหน่อยนะ หากคิดจะทดสอบความอดทนกันตรงนี้ ฉันเองก็ไม่ถอยเหมือนกัน"`;
    memoryCreated = `เกิดความตึงเครียดระหว่างคุยส่วนตัวกับผู้เล่น: "${text.slice(0, 48)}"`;
  } else if (isAskSecret) {
    if (dims.trust >= 60 && enriched.secret) {
      emotion = 'mystery';
      trustDelta = 2;
      friendshipDelta = 2;
      actionLine = `*${enriched.name} มองซ้ายขวาให้แน่ใจว่าไม่มีใครแอบฟัง ก่อนลดเสียงลง*`;
      coreLine = `"ถ้าเป็นคุณ... ฉันจะเล่าให้ฟังตามตรง เรื่องที่ซ่อนอยู่ก็คือ: ${enriched.secret}"`;
      memoryCreated = `เปิดเผยความลับส่วนตัวให้ผู้เล่นฟังในการคุยตัวต่อตัว`;
    } else {
      emotion = 'smirk';
      suspicionDelta = 2;
      coreLine = `"เรื่องส่วนตัวบางอย่าง ยังไม่ใช่เวลาที่จะเล่าให้ใครฟังทั้งหมดหรอก รอให้เราผ่านเหตุการณ์ด้วยกันมากกว่านี้ก่อน"`;
    }
  } else if (isAskWorld) {
    emotion = 'mystery';
    respectDelta = 2;
    const rumorSnippet = latestRumor
      ? `เท่าที่ได้ยินข่าวลือมา ตอนนี้มีเรื่อง "${latestRumor.fact.slice(0, 65)}"`
      : `แถว ${locShort} ช่วงนี้เคลื่อนไหวเร็วมาก เป้าหมายหลักของฉันตอนนี้คือ "${enriched.goals?.shortTerm || 'จับตาสถานการณ์'}"`;
    coreLine = `"${rumorSnippet} คุณเองก็ระวังตัวไว้ด้วยล่ะ"`;
  } else if (isOfferHelpOrWarm) {
    emotion = dims.romanticInterest >= 55 ? 'blush' : 'warm';
    trustDelta = 3;
    friendshipDelta = 4;
    respectDelta = 2;
    suspicionDelta = -2;
    actionLine =
      voiceTone === 'tsundere'
        ? `*${enriched.name} เบือนหน้าหนีเล็กน้อยเพื่อซ่อนสีหน้า ก่อนพยักหน้ารับ*`
        : `*${enriched.name} ยิ้มบางๆ ด้วยความโล่งใจและพยักหน้ารับ*`;
    coreLine =
      voiceTone === 'tsundere'
        ? `"ม-ไม่ได้ร้องขอสักหน่อย! แต่ถ้าคุณยืนยันจะช่วยขนาดนั้น... ฉันจะยอมให้ร่วมมือด้วยก็ได้นะ!"`
        : `"ได้ยินแบบนั้นก็อุ่นใจขึ้นมาก ขอบคุณที่อยู่ข้างกันนะ ฉันจะจำน้ำใจนี้ไว้"`;
    memoryCreated = `ผู้เล่นแสดงความจริงใจและเสนอความช่วยเหลือในการพูดคุยส่วนตัว`;
  } else if (isGreeting) {
    emotion = 'warm';
    friendshipDelta = 2;
    coreLine = `"ตอนนี้ฉันกำลัง${enriched.currentActivity || 'จัดการธุระอยู่'} ณ ${locShort} พอดี${recentMem ? ` ยังนึกถึงเรื่อง "${recentMem.summary.slice(0, 42)}" อยู่เลย` : ''}"`;
  } else {
    emotion = 'neutral';
    trustDelta = 1;
    friendshipDelta = 2;
    coreLine = `"เข้าใจแล้ว ในมุมของฉัน (${enriched.role}) สิ่งสำคัญตอนนี้คือ ${enriched.goals?.shortTerm || 'เดินหน้าตามแผนให้รัดกุม'} ถ้าคุณมีแผนอะไร บอกกันได้เสมอ"`;
    memoryCreated = `สนทนาส่วนตัวกับผู้เล่นเรื่อง "${text.slice(0, 46)}"`;
  }

  // Apply voiceTone flair subtly
  let styledLine = coreLine;
  if (voiceTone === 'kuudere' && !isOfferHelpOrWarm) {
    styledLine = coreLine.replace('"', '"...');
  } else if (voiceTone === 'ojousama') {
    styledLine = coreLine.replace('ฉัน', 'ดิฉัน').replace('คุณ', 'ท่าน');
  }

  return {
    replyText: `${actionLine}\n${styledLine}`,
    emotion,
    trustDelta,
    respectDelta,
    friendshipDelta,
    suspicionDelta,
    memoryCreated: memoryCreated || undefined,
  };
}

export function applyCharacterModeInteraction(
  session: SessionState,
  characterId: string,
  playerText: string,
  reply: CharacterModeReplyResult,
): SessionState {
  const clock = session.worldClock || createInitialWorldClock(session.world);
  const worldTime = formatWorldClockThai(clock);
  const timestamp = new Date().toISOString();
  const prevThread = session.characterChats?.[characterId] || [];

  const playerMsg: CharacterChatMessage = {
    id: `cchat-p-${Date.now()}-${prevThread.length + 1}`,
    characterId,
    sender: 'player',
    text: playerText,
    emotion: session.protagonistEmotion || 'neutral',
    worldTime,
    timestamp,
  };

  const npcMsg: CharacterChatMessage = {
    id: `cchat-n-${Date.now()}-${prevThread.length + 2}`,
    characterId,
    sender: 'npc',
    text: reply.replyText,
    emotion: reply.emotion,
    worldTime,
    timestamp,
    memoryCreated: reply.memoryCreated,
  };

  const nextCast = session.cast.map((member) => {
    if (member.id !== characterId) return member;
    let updated = applyRelationshipDimensionDeltas(member, {
      trust: reply.trustDelta,
      respect: reply.respectDelta,
      friendship: reply.friendshipDelta,
      suspicion: reply.suspicionDelta,
    });
    updated = {
      ...updated,
      currentEmotion: reply.emotion,
      mood:
        reply.emotion === 'angry'
          ? 'ขุ่นเคือง'
          : reply.emotion === 'blush'
            ? 'หวั่นไหว'
            : reply.emotion === 'warm'
              ? 'เป็นกันเอง'
              : updated.mood,
    };

    const memSummary =
      reply.memoryCreated ||
      `พูดคุยตัวต่อตัวใน Character Mode เรื่อง "${playerText.slice(0, 48)}"`;

    updated = recordCharacterMemory(updated, {
      summary: memSummary,
      involvedCharacters: [session.world.protagonist.name, member.name],
      location: session.location.split('—')[0].trim(),
      worldTime,
      turn: session.turn,
      importance: reply.memoryCreated ? 7 : 5,
      emotionalImpact: reply.trustDelta >= 3 ? 4 : reply.suspicionDelta >= 4 ? -4 : 1,
      category: 'social',
      permanent: Boolean(reply.memoryCreated && reply.trustDelta >= 2),
      witnessed: true,
      factStatus: 'established_fact',
    });

    updated = addCharacterKnowledgeFact(updated, {
      fact: `ผู้เล่นเคยสนทนาส่วนตัวกับ ${member.name}: "${playerText.slice(0, 60)}"`,
      factStatus: 'established_fact',
      source: 'สนทนาตัวต่อตัว (Character Mode)',
      turn: session.turn,
      worldTime,
    });
    return updated;
  });

  const targetChar = nextCast.find((c) => c.id === characterId);
  const sharedMemoryLine =
    reply.memoryCreated && targetChar
      ? `[Character Mode · ${targetChar.name}] ${reply.memoryCreated}`
      : undefined;

  return {
    ...session,
    lastPlayedAt: timestamp,
    cast: nextCast,
    memories: sharedMemoryLine
      ? Array.from(new Set([...session.memories, sharedMemoryLine]))
      : session.memories,
    characterChats: {
      ...(session.characterChats || {}),
      [characterId]: [...prevThread, playerMsg, npcMsg].slice(-40),
    },
  };
}

export type PrivateChatSpecialAction = 'gift_item' | 'probe_secret' | 'coordinate_favor';

export function performPrivateChatAction(
  session: SessionState,
  characterId: string,
  action: PrivateChatSpecialAction,
  itemName?: string,
): {
  ok: boolean;
  message: string;
  session: SessionState;
  discoveredClueTitle?: string;
} {
  const member = session.cast.find((c) => c.id === characterId);
  if (!member) {
    return { ok: false, message: 'ไม่พบตัวละครนี้', session };
  }

  const clock = session.worldClock || createInitialWorldClock(session.world);
  const worldTime = formatWorldClockThai(clock);
  const timestamp = new Date().toISOString();
  const prevThread = session.characterChats?.[characterId] || [];

  if (action === 'gift_item') {
    const giftPool = session.items.filter(Boolean);
    const chosenItem = itemName && giftPool.includes(itemName) ? itemName : giftPool[0];
    if (!chosenItem) {
      return {
        ok: false,
        message: 'ไม่มีไอเทมหรือของขวัญในกระเป๋า — ลองคราฟต์ของขวัญในแท็บตัวละครก่อน',
        session,
      };
    }

    const isLuxuryGift = /อัญมณี|ของขวัญ|แหวน|ดอกไม้|โอสถ|artifact|gift/i.test(chosenItem);
    const trustGain = isLuxuryGift ? 7 : 4;
    const romanticGain = isLuxuryGift ? 8 : 3;

    const nextItems = [...session.items];
    const rmIdx = nextItems.indexOf(chosenItem);
    if (rmIdx >= 0) nextItems.splice(rmIdx, 1);

    const playerMsg: CharacterChatMessage = {
      id: `cchat-gift-p-${Date.now()}`,
      characterId,
      sender: 'player',
      text: `*หยิบ "${chosenItem}" มอบให้ ${member.name} ด้วยรอยยิ้ม* "นี่สำหรับคุณ หวังว่าจะชอบนะ"`,
      emotion: 'warm',
      worldTime,
      timestamp,
    };
    const npcMsg: CharacterChatMessage = {
      id: `cchat-gift-n-${Date.now() + 1}`,
      characterId,
      sender: 'npc',
      text: `*${member.name} รับ "${chosenItem}" ไปถือไว้อย่างทะนุถนอม ดวงตาเปล่งประกาย* "ขอบคุณมากนะ... ฉันจะเก็บรักษาไว้อย่างดีเลย"`,
      emotion: isLuxuryGift ? 'blush' : 'warm',
      worldTime,
      timestamp,
      memoryCreated: `ได้รับของขวัญ "${chosenItem}" จากผู้เล่น`,
    };

    const nextCast = session.cast.map((c) => {
      if (c.id !== characterId) return c;
      const updated = applyRelationshipDimensionDeltas(c, {
        trust: trustGain,
        friendship: trustGain,
        romanticInterest: romanticGain,
        suspicion: -3,
      });
      return recordCharacterMemory(
        {
          ...updated,
          currentEmotion: isLuxuryGift ? 'blush' : 'warm',
          jealousy: Math.max(0, (updated.jealousy ?? 0) - 10),
        },
        {
          summary: `ได้รับของขวัญ "${chosenItem}" จาก ${session.world.protagonist.name}`,
          involvedCharacters: [session.world.protagonist.name, c.name],
          location: session.location.split('—')[0].trim(),
          worldTime,
          turn: session.turn,
          importance: 7,
          emotionalImpact: 5,
          category: 'emotional',
          permanent: isLuxuryGift,
          witnessed: true,
          factStatus: 'established_fact',
        },
      );
    });

    return {
      ok: true,
      message: `มอบ "${chosenItem}" ให้ ${member.name} แล้ว (+${trustGain} Trust · +${romanticGain} Romance)`,
      session: {
        ...session,
        lastPlayedAt: timestamp,
        items: nextItems,
        cast: nextCast,
        memories: [...session.memories, `มอบ "${chosenItem}" ให้ ${member.name}`],
        characterChats: {
          ...(session.characterChats || {}),
          [characterId]: [...prevThread, playerMsg, npcMsg].slice(-40),
        },
      },
    };
  }

  if (action === 'probe_secret') {
    const trustScore = member.relationshipDimensions?.trust ?? member.affinity;
    const isOpenEnough = trustScore >= 40 || session.rpg.stats.cha >= 13;
    const clueTitle = isOpenEnough
      ? `เบาะแสจากคำบอกเล่าของ ${member.name}`
      : `ท่าทีมีพิรุธของ ${member.name}`;
    const clueDetail = isOpenEnough
      ? member.secret
        ? `${member.name} ยอมเปิดเผยข้อมูลลับ: "${member.secret}"`
        : `${member.name} เผยเส้นทางติดต่อลับที่เชื่อมโยงกับคดีในเมือง`
      : `${member.name} เลี่ยงที่จะตอบเรื่องสำคัญ แต่เผลอหลุดชื่อกลุ่มอำนาจที่เกี่ยวข้อง`;

    const playerMsg: CharacterChatMessage = {
      id: `cchat-probe-p-${Date.now()}`,
      characterId,
      sender: 'player',
      text: `*ลดเสียงลงพลางสังเกตสีหน้าของ ${member.name}* "ช่วยเล่าเรื่องเบื้องหลังที่คุณรู้ให้ฟังหน่อยได้ไหม?"`,
      emotion: 'mystery',
      worldTime,
      timestamp,
    };
    const npcMsg: CharacterChatMessage = {
      id: `cchat-probe-n-${Date.now() + 1}`,
      characterId,
      sender: 'npc',
      text: isOpenEnough
        ? `*${member.name} ถอนหายใจเบาๆ ก่อนกระซิบ* "${clueDetail}"`
        : `*${member.name} ชะงักไปชั่วครู่* "เรื่องนั้น... พูดตรงนี้คงไม่เหมาะ แต่ระวังคนในเงามืดไว้ให้ดี"`,
      emotion: 'mystery',
      worldTime,
      timestamp,
      memoryCreated: clueTitle,
    };

    const nextCast = session.cast.map((c) => {
      if (c.id !== characterId) return c;
      const kp = c.knowledgeProfile;
      const known = new Set<NpcKnowledgeField>(kp?.knownFields || ['name', 'appearance', 'role']);
      if (isOpenEnough) known.add('secret');
      known.add('traits');
      return {
        ...applyRelationshipDimensionDeltas(c, {
          trust: isOpenEnough ? 2 : -1,
          suspicion: isOpenEnough ? -1 : 3,
        }),
        knowledgeProfile: kp
          ? {
              ...kp,
              knownFields: Array.from(known),
              revealedSecret: isOpenEnough ? c.secret || clueDetail : kp.revealedSecret,
              knowledgePercent: Math.min(100, (kp.knowledgePercent || 30) + 18),
            }
          : kp,
      };
    });

    const baseWithChat: SessionState = {
      ...session,
      cast: nextCast,
      characterChats: {
        ...(session.characterChats || {}),
        [characterId]: [...prevThread, playerMsg, npcMsg].slice(-40),
      },
    };

    const openCase = (session.investigationCases || []).find((c) => c.status === 'open');
    const existingClues = Array.isArray(session.investigationClues) ? session.investigationClues : [];
    const newClueId = `clue-chat-${Date.now()}`;
    const updatedClues = existingClues.some((cl) => cl.title === clueTitle)
      ? existingClues
      : [
          {
            id: newClueId,
            caseId: openCase?.id || 'case-shadow-ledger',
            title: clueTitle,
            detail: clueDetail,
            sourceSystem: 'private_chat' as const,
            sourceLabel: `สืบความลับจาก ${member.name}`,
            reliability: (isOpenEnough ? 'verified' : 'rumor') as 'verified' | 'rumor',
            discoveredAtTurn: session.turn,
            relatedNpcName: member.name,
            relatedFactionId: member.affiliationFactionId,
          },
          ...existingClues,
        ];

    return {
      ok: true,
      discoveredClueTitle: clueTitle,
      message: `สืบค้นเบาะแสจาก ${member.name} สำเร็จ! ส่ง "${clueTitle}" เข้าสู่บอร์ดสืบสวนแล้ว`,
      session: {
        ...baseWithChat,
        lastPlayedAt: timestamp,
        investigationClues: updatedClues,
      },
    };
  }

  // coordinate_favor: leverage trust for faction standing + reveal a fogged node on Map
  const factionId = member.affiliationFactionId;
  const nextPolitics = session.politics
    ? {
        ...session.politics,
        factions: session.politics.factions.map((f, idx) =>
          (factionId && f.id === factionId) || (!factionId && idx === 0)
            ? { ...f, playerStanding: Math.min(100, f.playerStanding + 5) }
            : f,
        ),
      }
    : session.politics;

  let revealedNodeName = '';
  const nextNodes = session.map.nodes.map((n) => {
    if (!revealedNodeName && (!n.explorationState || n.explorationState === 'fogged')) {
      revealedNodeName = n.name;
      return { ...n, explorationState: 'rumored' as const };
    }
    return n;
  });

  const playerMsg: CharacterChatMessage = {
    id: `cchat-favor-p-${Date.now()}`,
    characterId,
    sender: 'player',
    text: `"ช่วงนี้พอจะช่วยประสานเครือข่ายหรือชี้พิกัดสำคัญให้ฉันหน่อยได้ไหม?"`,
    emotion: 'smirk',
    worldTime,
    timestamp,
  };
  const npcMsg: CharacterChatMessage = {
    id: `cchat-favor-n-${Date.now() + 1}`,
    characterId,
    sender: 'npc',
    text: `*${member.name} พยักหน้ารับอย่างรู้ใจ* "ไม่มีปัญหา ฉันช่วยส่งข่าวหนุนชื่อเสียงให้แล้ว${
      revealedNodeName ? ` และมีพิกัดข่าวลือแถว "${revealedNodeName}" ด้วย` : ''
    }"`,
    emotion: 'warm',
    worldTime,
    timestamp,
    memoryCreated: revealedNodeName
      ? `ช่วยประสานเครือข่ายและเปิดข่าวลือพื้นที่ "${revealedNodeName}"`
      : 'ช่วยประสานเครือข่ายหนุนชื่อเสียงผู้เล่น',
  };

  const favorMemorySummary = revealedNodeName
    ? `ช่วยประสานเครือข่ายและชี้พิกัด "${revealedNodeName}" ให้ ${session.world.protagonist.name}`
    : `ช่วยประสานเครือข่ายหนุนชื่อเสียงให้ ${session.world.protagonist.name}`;

  const nextCast = session.cast.map((c) => {
    if (c.id !== characterId) return c;
    const updated = applyRelationshipDimensionDeltas(c, {
      trust: 2,
      respect: 2,
    });
    return recordCharacterMemory(
      {
        ...updated,
        currentEmotion: 'warm',
      },
      {
        summary: favorMemorySummary,
        involvedCharacters: [session.world.protagonist.name, c.name],
        location: session.location.split('—')[0].trim(),
        worldTime,
        turn: session.turn,
        importance: 6,
        emotionalImpact: 3,
        category: 'social',
        permanent: false,
        witnessed: true,
        factStatus: 'established_fact',
      },
    );
  });

  return {
    ok: true,
    message: `${member.name} ช่วยหนุนชื่อเสียงการเมือง (+5 Standing)${
      revealedNodeName ? ` และเปิดข่าวลือพื้นที่ "${revealedNodeName}" บนแผนที่` : ''
    }`,
    session: {
      ...session,
      lastPlayedAt: timestamp,
      cast: nextCast,
      politics: nextPolitics,
      map: {
        ...session.map,
        nodes: nextNodes,
      },
      memories: [...session.memories, `[Character Mode · ${member.name}] ${favorMemorySummary}`],
      characterChats: {
        ...(session.characterChats || {}),
        [characterId]: [...prevThread, playerMsg, npcMsg].slice(-40),
      },
    },
  };
}

export function rewindCharacterChatLastTurn(
  session: SessionState,
  characterId: string,
): { ok: boolean; lastPlayerText?: string; session: SessionState } {
  const thread = session.characterChats?.[characterId] || [];
  if (thread.length === 0) {
    return { ok: false, session };
  }
  let lastPlayerIdx = -1;
  for (let i = thread.length - 1; i >= 0; i -= 1) {
    if (thread[i].sender === 'player') {
      lastPlayerIdx = i;
      break;
    }
  }
  const cutIndex = lastPlayerIdx >= 0 ? lastPlayerIdx : Math.max(0, thread.length - 1);
  const lastPlayerText = lastPlayerIdx >= 0 ? thread[lastPlayerIdx].text : undefined;
  const trimmedThread = thread.slice(0, cutIndex);

  return {
    ok: true,
    lastPlayerText,
    session: {
      ...session,
      lastPlayedAt: new Date().toISOString(),
      characterChats: {
        ...(session.characterChats || {}),
        [characterId]: trimmedThread,
      },
    },
  };
}

export function clearCharacterChatThread(
  session: SessionState,
  characterId: string,
): SessionState {
  const nextChats = { ...(session.characterChats || {}) };
  nextChats[characterId] = [];
  return {
    ...session,
    lastPlayedAt: new Date().toISOString(),
    characterChats: nextChats,
  };
}

export function buildCharacterQuickStarters(
  character: CastMember,
  session: SessionState,
): string[] {
  const locShort = (session.location || 'ที่นี่').split('—')[0].trim();
  const goal = character.goals?.shortTerm?.trim();
  const aff = character.affinity ?? 35;
  const tone = character.voiceTone || 'neutral';

  const starters: string[] = [];
  const goalSnippet =
    goal && goal.length > 52 ? `${goal.slice(0, 50).trimEnd()}…` : goal;
  starters.push(
    goalSnippet
      ? `เรื่อง "${goalSnippet}" ตอนนี้คืบหน้าไปถึงไหนแล้ว?`
      : `ตอนนี้สถานการณ์แถว ${locShort} เป็นยังไงบ้าง?`,
  );
  starters.push(
    tone === 'tsundere'
      ? 'ไม่ต้องฝืนทำเก่งคนเดียวหรอก ฉันมาอยู่ข้างคุณแล้วนะ'
      : 'ฉันพร้อมช่วยสนับสนุนแผนของคุณนะ มีอะไรให้ช่วยไหม?',
  );
  if (aff >= 60 || (character.haremStatus && character.haremStatus !== 'none')) {
    starters.push('เวลาอยู่ด้วยกันสองคนแบบนี้... คุณรู้สึกยังไงกับฉันกันแน่?');
  } else {
    starters.push('มีข่าวลือหรือเรื่องน่าจับตาในเมืองตอนนี้ไหม?');
  }
  starters.push('มีเรื่องส่วนตัวหรือความลับอะไรที่ยังไม่เคยเล่าให้ใครฟังไหม?');

  return starters;
}
