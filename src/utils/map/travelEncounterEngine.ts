import type {
  MapNode,
  NodeExplorationState,
  PoliticsState,
  SessionState,
  TravelEncounterEvent,
  WorldClockState,
} from '../../types';
import { discoverInvestigationClue } from '../investigation/investigationEngine';

export function normalizeNodeExplorationState(
  node: MapNode,
  isCurrent = false,
): NodeExplorationState {
  if (node.explorationState) return node.explorationState;
  if (isCurrent) return node.isCleared ? 'mastered' : 'charted';
  if ((node.visitCount || 0) > 0) return node.isCleared ? 'mastered' : 'charted';
  if (node.type === 'hub' || node.type === 'sanctuary') return 'rumored';
  return 'fogged';
}

export function computeRouteHazardRating(
  targetNode: MapNode,
  clock?: WorldClockState,
  politics?: PoliticsState,
): { rating: number; label: string } {
  let score = (targetNode.dangerLevel || 1) * 1.5;
  if (clock?.weather === 'storm' || clock?.weather === 'fog') score += 1.5;
  if (clock?.timeOfDay === 'night') score += 1;
  if (targetNode.controllingFactionId && politics) {
    const fac = politics.factions.find((f) => f.id === targetNode.controllingFactionId);
    if (fac && fac.playerStanding < 0) score += 2;
    if (fac && fac.playerStanding >= 35) score -= 1.5;
  }
  if (targetNode.isCleared) score -= 2;
  const rating = Math.max(1, Math.min(10, Math.round(score)));
  const label = rating >= 7 ? 'อันตรายสูง' : rating >= 4 ? 'ต้องระวัง' : 'ค่อนข้างปลอดภัย';
  return { rating, label };
}

export function maybeCreateTravelEncounter(
  session: SessionState,
  targetNode: MapNode,
  targetSubLocationId?: string,
  options?: { force?: boolean },
): TravelEncounterEvent | null {
  const exploration = normalizeNodeExplorationState(
    targetNode,
    targetNode.id === session.map.currentNodeId,
  );
  const { rating } = computeRouteHazardRating(targetNode, session.worldClock, session.politics);
  const shouldTrigger =
    options?.force ||
    exploration === 'fogged' ||
    (targetNode.type !== 'sanctuary' && !targetNode.isCleared && rating >= 4);

  if (!shouldTrigger) return null;

  const isMerchantOrShrine = targetNode.type === 'hub' || targetNode.type === 'sanctuary';
  const kind: TravelEncounterEvent['kind'] =
    targetNode.type === 'danger'
      ? 'ambush'
      : targetNode.type === 'mystery'
        ? 'intel_courier'
        : isMerchantOrShrine && rating <= 4
          ? 'merchant'
          : 'checkpoint';

  const titleByKind: Record<TravelEncounterEvent['kind'], string> = {
    ambush: `การซุ่มโจมตีระหว่างทางสู่ ${targetNode.name}`,
    merchant: `ขบวนคาราวานลึกลับใกล้อาณาเขต ${targetNode.name}`,
    shrine: `แท่นบูชาโบราณกลางหมอก`,
    intel_courier: `ผู้ส่งสารลับบาดเจ็บกลางเส้นทางสู่ ${targetNode.name}`,
    checkpoint: `ด่านตรวจพิเศษก่อนเข้าสู่ ${targetNode.name}`,
  };

  const descByKind: Record<TravelEncounterEvent['kind'], string> = {
    ambush: `กลุ่มผู้คุ้มกันเถื่อนและนักรบปริศนาขวางทางเข้าพื้นที่ (Hazard ${rating}/10) คุณจะรับมืออย่างไรก่อนบุกเข้าไป?`,
    merchant: `พ่อค้าเร่ผู้รอบรู้เสนอขายข่าวกรองและสินค้าหายากก่อนคุณเดินทางเข้าเขต ${targetNode.name}`,
    shrine: `ร่องรอยจารึกโบราณเรืองแสงท่ามกลางหมอก อาจซ่อนเบาะแสสำคัญหรือกับดักเอาไว้`,
    intel_courier: `คุณพบสายข่าวกำลังถูกไล่ล่าบนเส้นทางสู่ ${targetNode.name} เขาอาจกุมข้อมูลสำคัญของคดีในโลกนี้`,
    checkpoint: `กองกำลังตรวจตราตั้งด่านตรวจค้นอย่างเข้มงวด ต้องใช้ไหวพริบ เจรจา หรือจ่ายค่าผ่านทาง`,
  };

  return {
    id: `trav-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title: titleByKind[kind],
    description: descByKind[kind],
    kind,
    targetNodeId: targetNode.id,
    targetNodeName: targetNode.name,
    targetSubLocationId,
    dangerLevel: rating,
    choices: [
      {
        id: 'choice-combat',
        label: kind === 'merchant' ? 'คุ้มกันคาราวานจากโจร (STR)' : 'ฝ่าด่านด้วยกำลัง (STR · Tactical)',
        style: 'combat',
        statCheck: 'str',
        riskNote: 'ใช้พลังปะทะแลก XP และเคลียร์พื้นที่',
      },
      {
        id: 'choice-negotiate',
        label: 'เจรจาขอข้อมูลและทางผ่าน (CHA)',
        style: 'negotiate',
        statCheck: 'cha',
        riskNote: 'สำเร็จได้ทั้งทางผ่านและเบาะแสคดี',
      },
      {
        id: 'choice-sneak',
        label: 'ลอบเร้นอ้อมผ่านหมอก (AGI)',
        style: 'sneak',
        statCheck: 'agi',
        riskNote: 'เลี่ยงการปะทะโดยตรง',
      },
      {
        id: 'choice-pay',
        label: 'จ่ายค่าผ่านทาง / ซื้อข่าว (-15 G)',
        style: 'pay',
        goldCost: 15,
        riskNote: 'ปลอดภัย 100% และได้ข่าวลือเบาะแส',
      },
    ],
  };
}

export function resolveTravelEncounter(
  session: SessionState,
  encounter: TravelEncounterEvent,
  choiceId: string,
  rollOverride?: number,
): {
  ok: boolean;
  message: string;
  session: SessionState;
  launchTactical?: boolean;
  discoveredClueTitle?: string;
} {
  const choice = encounter.choices.find((c) => c.id === choiceId) || encounter.choices[0];
  if (!choice) {
    return { ok: false, message: 'ไม่พบทางเลือกเหตุการณ์ระหว่างเดินทาง', session };
  }

  let nextGold = session.rpg.gold;
  let nextHp = session.rpg.hp;
  let nextXp = session.rpg.xp;
  let launchTactical = false;
  let outcomeMsg = '';
  let clueAddedSession = session;
  let discoveredClueTitle: string | undefined;

  if (choice.style === 'pay') {
    const cost = choice.goldCost || 15;
    if (nextGold < cost) {
      return {
        ok: false,
        message: `เงินไม่พอจ่ายค่าผ่านทาง (ต้องการ ${cost} G · มี ${nextGold} G)`,
        session,
      };
    }
    nextGold -= cost;
    outcomeMsg = `จ่าย ${cost} G ผ่านเส้นทางอย่างปลอดภัยและได้ข้อมูลพื้นที่ "${encounter.targetNodeName}"`;
    const clueRes = discoverInvestigationClue(session, {
      title: `ข้อมูลด่านข่าว: ${encounter.targetNodeName}`,
      detail: `บันทึกการเคลื่อนไหวลับที่ซื้อมาจากเส้นทางมุ่งหน้า ${encounter.targetNodeName}`,
      sourceSystem: 'map_scout',
      sourceLabel: `เหตุการณ์เดินทาง (${encounter.targetNodeName})`,
      reliability: 'corroborated',
    });
    if (clueRes.added) {
      clueAddedSession = clueRes.session;
      discoveredClueTitle = clueRes.clue?.title;
    }
  } else {
    const statKey = choice.statCheck || 'str';
    const statVal = session.rpg.stats[statKey] || 10;
    const mod = Math.floor((statVal - 10) / 2);
    const d20 =
      typeof rollOverride === 'number'
        ? Math.max(1, Math.min(20, Math.round(rollOverride)))
        : Math.floor(Math.random() * 20) + 1;
    const dc = 10 + Math.floor(encounter.dangerLevel / 2);
    const passed = d20 === 20 || d20 + mod >= dc;

    if (choice.style === 'combat') {
      launchTactical = !passed;
      if (passed) {
        nextXp += 24;
        nextGold += 18;
        outcomeMsg = `ฝ่าด่าน ${encounter.targetNodeName} สำเร็จ! (ทอย ${d20}+${mod} vs DC ${dc}) · +18G · +24XP`;
      } else {
        nextHp = Math.max(1, nextHp - 10);
        outcomeMsg = `ปะทะหนักระหว่างบุกสู่ ${encounter.targetNodeName} (-10 HP) — เปิดแผง Tactical Combat เพื่อปิดฉากศัตรูได้ทันที`;
      }
    } else if (choice.style === 'negotiate') {
      if (passed) {
        nextXp += 18;
        outcomeMsg = `เจรจาสำเร็จเหนือ ${encounter.title} (ทอย ${d20}+${mod} vs DC ${dc}) ได้เบาะแสลับเพิ่มเติม`;
        const clueRes = discoverInvestigationClue(session, {
          title: `คำให้การระหว่างเดินทาง: ${encounter.targetNodeName}`,
          detail: `สายข่าวเปิดเผยร่องรอยผู้เกี่ยวข้องกับเครือข่ายในพื้นที่ ${encounter.targetNodeName}`,
          sourceSystem: 'map_scout',
          sourceLabel: `การเจรจาระหว่างทาง`,
          reliability: 'corroborated',
        });
        if (clueRes.added) {
          clueAddedSession = clueRes.session;
          discoveredClueTitle = clueRes.clue?.title;
        }
      } else {
        nextGold = Math.max(0, nextGold - 8);
        outcomeMsg = `การเจรจาตึงเครียด ต้องเสียค่าชดเชยเล็กน้อย (-8G) ก่อนเข้าสู่พื้นที่`;
      }
    } else {
      // sneak
      if (passed) {
        nextXp += 15;
        outcomeMsg = `ลอบเร้นผ่านเส้นทางอันตรายสู่ ${encounter.targetNodeName} ไร้รอยขีดข่วน (+15XP)`;
      } else {
        nextHp = Math.max(1, nextHp - 8);
        outcomeMsg = `ถูกจับสังเกตขณะลอบเร้น ต้องรีบถอยเข้าจุดปลอดภัย (-8 HP)`;
      }
    }
  }

  // Clear Fog of War on target node & mark connected fogged nodes as rumored
  const updatedNodes = clueAddedSession.map.nodes.map((node) => {
    if (node.id === encounter.targetNodeId) {
      const nextState: NodeExplorationState =
        node.isCleared || (node.visitCount || 0) >= 2 ? 'mastered' : 'charted';
      return {
        ...node,
        explorationState: nextState,
        visitCount: (node.visitCount || 0) + 1,
        lastScoutedTurn: session.turn,
      };
    }
    const targetNode = clueAddedSession.map.nodes.find((n) => n.id === encounter.targetNodeId);
    if (targetNode && targetNode.connectedTo.includes(node.id) && normalizeNodeExplorationState(node) === 'fogged') {
      return {
        ...node,
        explorationState: 'rumored' as const,
      };
    }
    return node;
  });

  return {
    ok: true,
    launchTactical,
    discoveredClueTitle,
    message: outcomeMsg,
    session: {
      ...clueAddedSession,
      activeTravelEncounter: null,
      rpg: {
        ...clueAddedSession.rpg,
        hp: nextHp,
        gold: nextGold,
        xp: nextXp,
      },
      economy: clueAddedSession.economy
        ? { ...clueAddedSession.economy, wallet: nextGold }
        : clueAddedSession.economy,
      map: {
        ...clueAddedSession.map,
        currentNodeId: encounter.targetNodeId,
        currentSubLocationId: encounter.targetSubLocationId || clueAddedSession.map.currentSubLocationId,
        nodes: updatedNodes,
      },
      memories: [...clueAddedSession.memories, outcomeMsg],
    },
  };
}
