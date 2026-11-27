import type {
  CastMember,
  CharacterChatMessage,
  EmotionKey,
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
