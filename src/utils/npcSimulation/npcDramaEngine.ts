import type { CastMember, NpcDramaEvent, SessionState, TurnResult } from '../../types';
import { applyRelationshipDimensionDeltas } from './npcEngine';
import { recordWorldEvent } from '../worldEvents/worldEventsEngine';

export function evaluateAndQueueNpcDrama(
  session: SessionState,
  hint?: TurnResult['npcDramaTriggered'] | null,
): SessionState {
  const queue = Array.isArray(session.npcDramaQueue) ? [...session.npcDramaQueue] : [];
  const hasPending = queue.some((d) => !d.resolved);
  if (hasPending && !hint) return session;

  const cast = session.cast || [];
  if (cast.length === 0) return session;

  if (hint && hint.title) {
    const involved = cast.filter((c) =>
      hint.involvedNames?.some((n) => c.name.toLowerCase().includes(n.toLowerCase())),
    );
    const participants = involved.length > 0 ? involved : cast.slice(0, 2);
    const evt: NpcDramaEvent = {
      id: `drama-${session.turn}-${Date.now()}`,
      kind: hint.kind || 'rivalry',
      title: hint.title,
      summary: hint.summary,
      involvedCastIds: participants.map((p) => p.id),
      involvedNames: participants.map((p) => p.name),
      triggeredAtTurn: session.turn,
      resolved: false,
      choices: [
        {
          id: 'mediate',
          label: 'ไกล่เกลี่ยด้วยความจริงใจ (+Harmony, +Affinity)',
          affinityDelta: 5,
          harmonyDelta: 10,
          rivalryDelta: -10,
          outcomeText: `คุณช่วยคลี่คลายบรรยากาศให้ ${participants.map((p) => p.name).join(' และ ')} เข้าใจกันมากขึ้น`,
        },
        {
          id: 'side_with_lead',
          label: `ยืนข้าง ${participants[0]?.name} เต็มตัว (+Loyalty, ดราม่าเข้มข้น)`,
          affinityDelta: 8,
          harmonyDelta: -6,
          rivalryDelta: 8,
          outcomeText: `${participants[0]?.name} ซาบซึ้งในการสนับสนุนของคุณ ขณะที่แรงกดดันรอบข้างทวีคูณ`,
        },
      ],
    };
    return {
      ...session,
      npcDramaQueue: [evt, ...queue].slice(0, 12),
    };
  }

  // Deterministic triggers from existing relationship thresholds
  const jealousChar = cast.find((c) => (c.jealousy ?? 0) >= 55);
  if (jealousChar && !queue.some((d) => d.kind === 'jealousy' && d.involvedCastIds.includes(jealousChar.id) && !d.resolved)) {
    const rival = cast.find((c) => c.id !== jealousChar.id);
    const names = rival ? [jealousChar.name, rival.name] : [jealousChar.name];
    const evt: NpcDramaEvent = {
      id: `drama-jealous-${session.turn}-${jealousChar.id}`,
      kind: 'jealousy',
      title: `แรงหึงหวงปะทุ: ${jealousChar.name}`,
      summary: `${jealousChar.name} แสดงความไม่พอใจอย่างเปิดเผยต่อเวลาที่คุณมอบให้${rival ? ` ${rival.name}` : 'คนอื่น'}`,
      involvedCastIds: rival ? [jealousChar.id, rival.id] : [jealousChar.id],
      involvedNames: names,
      triggeredAtTurn: session.turn,
      resolved: false,
      choices: [
        {
          id: 'reassure',
          label: `ปลอบโยนและยืนยันความสำคัญของ ${jealousChar.name}`,
          affinityDelta: 6,
          harmonyDelta: 8,
          rivalryDelta: -8,
          outcomeText: `ท่าทีจริงใจของคุณทำให้ความหึงหวงของ ${jealousChar.name} สงบลง`,
        },
        {
          id: 'balance_group',
          label: 'ชวนทุกคนเปิดอกคุยกันตรงๆ เพื่อความสามัคคี',
          affinityDelta: 3,
          harmonyDelta: 14,
          rivalryDelta: -12,
          outcomeText: `ทุกคนยอมเปิดใจและวางข้อตกลงร่วมกันในกลุ่ม`,
        },
      ],
    };
    return { ...session, npcDramaQueue: [evt, ...queue].slice(0, 12) };
  }

  const romanticLead = cast.find(
    (c) => (c.relationshipDimensions?.romanticInterest ?? 0) >= 65 && c.affinity >= 70,
  );
  if (
    romanticLead &&
    !queue.some((d) => d.kind === 'romance_milestone' && d.involvedCastIds.includes(romanticLead.id))
  ) {
    const evt: NpcDramaEvent = {
      id: `drama-rom-${session.turn}-${romanticLead.id}`,
      kind: 'romance_milestone',
      title: `ช่วงเวลาสำคัญของหัวใจ: ${romanticLead.name}`,
      summary: `${romanticLead.name} ชวนคุณแยกตัวออกมาสนทนาตามลำพังใต้แสงดาว พร้อมความรู้สึกที่เกินกว่าคำว่าเพื่อนร่วมทาง`,
      involvedCastIds: [romanticLead.id],
      involvedNames: [romanticLead.name],
      triggeredAtTurn: session.turn,
      resolved: false,
      choices: [
        {
          id: 'accept_feelings',
          label: `ตอบรับความรู้สึกของ ${romanticLead.name} อย่างอบอุ่น`,
          affinityDelta: 9,
          harmonyDelta: 5,
          rivalryDelta: -5,
          outcomeText: `สายสัมพันธ์ระหว่างคุณกับ ${romanticLead.name} ก้าวข้ามขีดจำกัดสู่คนสำคัญอย่างเป็นทางการ`,
        },
        {
          id: 'pledge_oath',
          label: 'ให้คำมั่นสัญญาว่าจะผ่านวิกฤตนี้ไปด้วยกันก่อน',
          affinityDelta: 6,
          harmonyDelta: 8,
          rivalryDelta: -4,
          outcomeText: `${romanticLead.name} ยิ้มรับคำมั่นและยืนหยัดเคียงข้างคุณอย่างมั่นคง`,
        },
      ],
    };
    return { ...session, npcDramaQueue: [evt, ...queue].slice(0, 12) };
  }

  // Also check rivalry between two NPCs or rival stance
  const rivalPairLead = cast.find(
    (c) =>
      (c.relationshipDimensions?.rivalry ?? 0) >= 55 ||
      Object.values(c.npcRelationships || {}).some((r) => r.rivalry >= 55),
  );
  if (
    rivalPairLead &&
    !queue.some((d) => d.kind === 'rivalry' && d.involvedCastIds.includes(rivalPairLead.id))
  ) {
    const other = cast.find((c) => c.id !== rivalPairLead.id);
    const names = other ? [rivalPairLead.name, other.name] : [rivalPairLead.name];
    const evt: NpcDramaEvent = {
      id: `drama-rival-${session.turn}-${rivalPairLead.id}`,
      kind: 'rivalry',
      title: `ศึกชิงความโดดเด่น: ${names.join(' vs ')}`,
      summary: `${rivalPairLead.name} ท้าประลองไหวพริบและจุดยืนเพื่อพิสูจน์ว่าใครเหมาะสมจะนำภารกิจข้างหน้า`,
      involvedCastIds: other ? [rivalPairLead.id, other.id] : [rivalPairLead.id],
      involvedNames: names,
      triggeredAtTurn: session.turn,
      resolved: false,
      choices: [
        {
          id: 'friendly_duel',
          label: 'จัดประลองฝีมือแบบยุติธรรมเพื่อเสริมทีม (+Respect, +Loyalty)',
          affinityDelta: 5,
          harmonyDelta: 6,
          rivalryDelta: -10,
          outcomeText: `การประลองจบลงด้วยความเคารพซึ่งกันและกัน`,
        },
        {
          id: 'spark_competition',
          label: 'ใช้แรงแข่งขันผลักดันให้ต่างฝ่ายรีดศักยภาพสูงสุด',
          affinityDelta: 3,
          harmonyDelta: -2,
          rivalryDelta: 6,
          standingDelta: 4,
          outcomeText: `บรรยากาศการแข่งขันดุเดือดขึ้น แต่ช่วยยกระดับความพร้อมของทั้งทีม`,
        },
      ],
    };
    return { ...session, npcDramaQueue: [evt, ...queue].slice(0, 12) };
  }

  return session;
}

export function resolveNpcDramaChoice(
  session: SessionState,
  eventId: string,
  choiceId: string,
): { ok: boolean; message: string; session: SessionState } {
  const queue = [...(session.npcDramaQueue || [])];
  const evtIdx = queue.findIndex((d) => d.id === eventId);
  if (evtIdx === -1) {
    return { ok: false, message: 'ไม่พบเหตุการณ์ความสัมพันธ์นี้', session };
  }
  const evt = queue[evtIdx];
  if (evt.resolved) {
    return { ok: false, message: 'เหตุการณ์นี้ถูกตัดสินไปแล้ว', session };
  }
  const choice = evt.choices.find((c) => c.id === choiceId) || evt.choices[0];
  if (!choice) {
    return { ok: false, message: 'ไม่พบทางเลือก', session };
  }

  const nextCast: CastMember[] = session.cast.map((member) => {
    if (!evt.involvedCastIds.includes(member.id)) return member;
    const updated = applyRelationshipDimensionDeltas(
      member,
      {
        trust: choice.affinityDelta,
        friendship: choice.affinityDelta,
        romanticInterest: evt.kind === 'romance_milestone' ? choice.affinityDelta : 0,
        rivalry: choice.rivalryDelta,
      },
      choice.outcomeText,
    );
    return {
      ...updated,
      jealousy:
        evt.kind === 'jealousy'
          ? Math.max(0, (updated.jealousy ?? 0) - 25)
          : updated.jealousy,
      trustNotes: [...(updated.trustNotes || []), choice.outcomeText].slice(-8),
    };
  });

  const nextHarem = session.harem
    ? {
        ...session.harem,
        harmony: Math.max(0, Math.min(100, (session.harem.harmony ?? 75) + choice.harmonyDelta)),
        recentJealousyNote: choice.outcomeText,
      }
    : session.harem;

  queue[evtIdx] = {
    ...evt,
    resolved: true,
    resolutionNote: choice.outcomeText,
  };

  const nextLedger = recordWorldEvent(session.worldEventLedger || [], {
    id: `wevt-drama-${Date.now()}`,
    title: `เหตุการณ์ความสัมพันธ์: ${evt.title}`,
    summary: choice.outcomeText,
    category: 'personal_npc',
    severity: 'moderate',
    turn: session.turn,
    worldTime: `จังหวะ ${session.turn}`,
    location: session.location.split('—')[0].trim(),
    involvedFactions: [],
    involvedCharacters: evt.involvedNames,
    consequences: [
      `ความสัมพันธ์ ${choice.affinityDelta >= 0 ? `+${choice.affinityDelta}` : choice.affinityDelta}%`,
      `Harmony ${choice.harmonyDelta >= 0 ? `+${choice.harmonyDelta}` : choice.harmonyDelta}%`,
    ],
    isRumor: false,
    resolved: true,
  });

  const nextPolitics =
    typeof choice.standingDelta === 'number' && session.politics
      ? {
          ...session.politics,
          factions: session.politics.factions.map((f, i) =>
            i === 0
              ? { ...f, playerStanding: Math.min(100, f.playerStanding + choice.standingDelta!) }
              : f,
          ),
        }
      : session.politics;

  return {
    ok: true,
    message: choice.outcomeText,
    session: {
      ...session,
      cast: nextCast,
      harem: nextHarem,
      npcDramaQueue: queue,
      worldEventLedger: nextLedger,
      politics: nextPolitics,
      memories: [...session.memories, choice.outcomeText],
    },
  };
}
