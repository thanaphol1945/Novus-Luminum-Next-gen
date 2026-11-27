import type {
  CastMember,
  CharacterMemoryEntry,
  FamilyEdge,
  FamilyNode,
  FamilyRelationType,
  FamilyTreeState,
  GenderOption,
  SessionState,
  StoryDomainEvent,
  TurnResult,
  WorldConfig,
} from '../../types';
import { getRelationshipTier } from '../storyEngine';
import { formatWorldClockThai } from '../worldClock/worldClock';

export type RelationshipBondActionType =
  | 'gift'
  | 'heart_to_heart'
  | 'spar'
  | 'swear_oath';

export interface PositionedFamilyNode extends FamilyNode {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RoutedFamilyEdge extends FamilyEdge {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  colorHex: string;
  dashed: boolean;
}

export interface FamilyTreeLayout {
  width: number;
  height: number;
  positionedNodes: PositionedFamilyNode[];
  routedEdges: RoutedFamilyEdge[];
  tierLabels: Array<{ tier: number; label: string; y: number }>;
}

export interface FamilyLineageBonuses {
  livingBonds: number;
  spouseCount: number;
  bloodOathCount: number;
  prestigeScore: number;
  chaBonus: number;
  tradeDiscountPercent: number;
  moraleBonus: number;
}

const RELATION_LABEL_TH: Record<FamilyRelationType, string> = {
  parent: 'บิดา/มารดา',
  child: 'ทายาท/บุตร',
  sibling: 'พี่น้องร่วมสายเลือด',
  spouse: 'คู่สมรส',
  partner: 'คู่ชีวิต / คู่หมั้น',
  ancestor: 'บรรพชน',
  adopted: 'ครอบครัวอุปถัมภ์',
  blood_oath: 'สาบานร่วมเป็นตาย',
};

export function getFamilyRelationLabelThai(type: FamilyRelationType): string {
  return RELATION_LABEL_TH[type] || type;
}

export function inferGenerationTierForRelation(
  relationType: FamilyRelationType,
  anchorTier = 0,
): number {
  switch (relationType) {
    case 'ancestor':
      return Math.max(-2, anchorTier - 2);
    case 'parent':
      return Math.max(-2, anchorTier - 1);
    case 'child':
      return Math.min(2, anchorTier + 1);
    case 'sibling':
    case 'spouse':
    case 'partner':
    case 'adopted':
    case 'blood_oath':
    default:
      return anchorTier;
  }
}

export function buildInitialFamilyTree(
  world: WorldConfig,
  cast: CastMember[] = [],
  turn = 1,
): FamilyTreeState {
  const pro = world.protagonist;
  const clanName =
    extractClanName(pro?.name, world.protagonistBackground, world.title) ||
    `ตระกูล ${pro?.name || 'ผู้เริ่มต้น'}`;

  const nodes: FamilyNode[] = [
    {
      id: 'fam-protagonist',
      name: pro?.name || 'ตัวเอก',
      gender: pro?.gender || 'ไม่ระบุ',
      roleTitle: pro?.role || 'ผู้กำหนดชะตา',
      generationTier: 0,
      status: 'alive',
      isProtagonist: true,
      portraitUrl: pro?.portraitUrl,
      clanName,
      traits: (pro?.personalityProfile?.traits || []).slice(0, 3).map((t) => t.label),
      bondStrength: 100,
      notes: pro?.persona || 'จุดศูนย์กลางของสายสัมพันธ์และเครือข่ายตระกูล',
    },
  ];
  const edges: FamilyEdge[] = [];

  if (!world.isStorytellerBlank) {
    const primary = cast.find((c) => c.isPrimary) || cast[0];
    if (primary) {
      const relationType = inferCastFamilyRelation(primary, world);
      if (relationType) {
        const nodeId = `fam-cast-${primary.id}`;
        nodes.push({
          id: nodeId,
          name: primary.name,
          gender: primary.gender,
          roleTitle: primary.role,
          generationTier: inferGenerationTierForRelation(relationType, 0),
          status: 'alive',
          linkedCastId: primary.id,
          portraitUrl: primary.portraitUrl,
          clanName: primary.clanAffiliation || clanName,
          traits: (primary.personalityTraits || []).slice(0, 3),
          bondStrength: Math.max(40, primary.affinity || 50),
          notes: primary.opinionAboutPlayer || primary.mood,
        });
        edges.push({
          id: `fedge-init-${primary.id}`,
          fromId: 'fam-protagonist',
          toId: nodeId,
          relationType,
          label: getFamilyRelationLabelThai(relationType),
          formedAtTurn: turn,
        });
      }
    }
  }

  return computeLineageRank({
    clanName,
    lineageRank: 'สายเลือดตั้งต้น',
    nodes,
    edges,
  });
}

function extractClanName(
  proName?: string,
  background?: string,
  worldTitle?: string,
): string | undefined {
  const combined = `${proName || ''} ${background || ''}`;
  const houseMatch = combined.match(/(?:ตระกูล|ราชวงศ์|House|Clan)\s*([A-Za-zก-๙0-9_-]+)/i);
  if (houseMatch?.[1]) {
    return `ตระกูล ${houseMatch[1]}`;
  }
  const parts = (proName || '').trim().split(/\s+/);
  if (parts.length >= 2 && parts[parts.length - 1].length >= 2) {
    return `สายเลือด ${parts[parts.length - 1]}`;
  }
  if (worldTitle && worldTitle.includes('อาร์คาเดีย')) {
    return 'ตระกูลผู้พิทักษ์อาร์คาเดีย';
  }
  return undefined;
}

function inferCastFamilyRelation(
  member: CastMember,
  world: WorldConfig,
): FamilyRelationType | null {
  if (member.familyRelationToPlayer && member.familyRelationToPlayer !== 'none') {
    return member.familyRelationToPlayer;
  }
  const text = `${member.role} ${world.genre} ${world.scenarioTag || ''}`.toLowerCase();
  if (text.includes('คู่หมั้น') || text.includes('เจ้าสาว') || text.includes('ภรรยา') || text.includes('สามี')) {
    return 'partner';
  }
  if (text.includes('พี่สาว') || text.includes('น้องสาว') || text.includes('พี่ชาย') || text.includes('น้องชาย')) {
    return 'sibling';
  }
  if (text.includes('คู่หู') || text.includes('อัศวิน') || text.includes('ผู้พิทักษ์') || member.isPrimary) {
    return 'blood_oath';
  }
  return null;
}

export function computeLineageRank(tree: FamilyTreeState): FamilyTreeState {
  const living = tree.nodes.filter((n) => !n.isProtagonist && n.status === 'alive').length;
  const rank =
    living >= 6
      ? 'ตระกูลมหาอำนาจ'
      : living >= 4
        ? 'สายเลือดเกียรติยศ'
        : living >= 2
          ? 'ภาคีเครือญาติมั่นคง'
          : 'สายเลือดตั้งต้น';
  return {
    ...tree,
    lineageRank: rank,
  };
}

export function getFamilyLineageBonuses(tree?: FamilyTreeState): FamilyLineageBonuses {
  if (!tree) {
    return {
      livingBonds: 0,
      spouseCount: 0,
      bloodOathCount: 0,
      prestigeScore: 10,
      chaBonus: 0,
      tradeDiscountPercent: 0,
      moraleBonus: 0,
    };
  }
  const livingNodes = tree.nodes.filter((n) => !n.isProtagonist && n.status === 'alive');
  const spouseCount = tree.edges.filter(
    (e) => e.relationType === 'spouse' || e.relationType === 'partner',
  ).length;
  const bloodOathCount = tree.edges.filter((e) => e.relationType === 'blood_oath').length;
  const avgBond =
    livingNodes.length > 0
      ? livingNodes.reduce((acc, n) => acc + (n.bondStrength || 50), 0) / livingNodes.length
      : 0;
  const prestigeScore = Math.min(
    100,
    Math.round(15 + livingNodes.length * 10 + spouseCount * 8 + bloodOathCount * 6 + avgBond * 0.25),
  );
  return {
    livingBonds: livingNodes.length,
    spouseCount,
    bloodOathCount,
    prestigeScore,
    chaBonus: Math.min(10, Math.floor(livingNodes.length * 1.2 + spouseCount * 1.5)),
    tradeDiscountPercent: Math.min(18, livingNodes.length * 2 + spouseCount * 3),
    moraleBonus: Math.min(25, livingNodes.length * 3 + bloodOathCount * 4),
  };
}

export function addFamilyMember(
  tree: FamilyTreeState,
  input: {
    name: string;
    gender?: GenderOption;
    roleTitle?: string;
    relationType: FamilyRelationType;
    anchorNodeId?: string;
    generationTier?: number;
    status?: 'alive' | 'missing' | 'deceased';
    linkedCastId?: string;
    portraitUrl?: string;
    clanName?: string;
    traits?: string[];
    bondStrength?: number;
    notes?: string;
  },
  turn = 1,
): FamilyTreeState {
  const cleanName = input.name.trim();
  if (!cleanName) return tree;

  const anchor =
    tree.nodes.find((n) => n.id === input.anchorNodeId) ||
    tree.nodes.find((n) => n.isProtagonist) ||
    tree.nodes[0];

  const existing = tree.nodes.find(
    (n) =>
      n.name.toLowerCase() === cleanName.toLowerCase() ||
      (input.linkedCastId && n.linkedCastId === input.linkedCastId),
  );

  if (existing) {
    const updatedNodes = tree.nodes.map((n) =>
      n.id === existing.id
        ? {
            ...n,
            roleTitle: input.roleTitle || n.roleTitle,
            status: input.status || n.status,
            portraitUrl: input.portraitUrl || n.portraitUrl,
            notes: input.notes || n.notes,
            bondStrength:
              typeof input.bondStrength === 'number'
                ? Math.max(0, Math.min(100, input.bondStrength))
                : n.bondStrength,
          }
        : n,
    );
    if (anchor && anchor.id !== existing.id) {
      const hasEdge = tree.edges.some(
        (e) =>
          (e.fromId === anchor.id && e.toId === existing.id) ||
          (e.fromId === existing.id && e.toId === anchor.id),
      );
      if (!hasEdge) {
        return computeLineageRank({
          ...tree,
          nodes: updatedNodes,
          edges: [
            ...tree.edges,
            {
              id: `fedge-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              fromId: anchor.id,
              toId: existing.id,
              relationType: input.relationType,
              label: getFamilyRelationLabelThai(input.relationType),
              formedAtTurn: turn,
            },
          ],
        });
      }
    }
    return computeLineageRank({ ...tree, nodes: updatedNodes });
  }

  const nodeId = `fam-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const tier =
    typeof input.generationTier === 'number'
      ? Math.max(-2, Math.min(2, input.generationTier))
      : inferGenerationTierForRelation(input.relationType, anchor?.generationTier ?? 0);

  const newNode: FamilyNode = {
    id: nodeId,
    name: cleanName,
    gender: input.gender || 'ไม่ระบุ',
    roleTitle: input.roleTitle?.trim() || getFamilyRelationLabelThai(input.relationType),
    generationTier: tier,
    status: input.status || 'alive',
    linkedCastId: input.linkedCastId,
    portraitUrl: input.portraitUrl,
    clanName: input.clanName || tree.clanName,
    traits: input.traits || [],
    bondStrength: Math.max(0, Math.min(100, input.bondStrength ?? 65)),
    notes: input.notes,
  };

  const nextEdges = [...tree.edges];
  if (anchor) {
    nextEdges.push({
      id: `fedge-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      fromId: anchor.id,
      toId: nodeId,
      relationType: input.relationType,
      label: getFamilyRelationLabelThai(input.relationType),
      formedAtTurn: turn,
    });
  }

  return computeLineageRank({
    ...tree,
    nodes: [...tree.nodes, newNode],
    edges: nextEdges,
  });
}

export function linkFamilyMembers(
  tree: FamilyTreeState,
  fromId: string,
  toId: string,
  relationType: FamilyRelationType,
  label?: string,
  turn = 1,
): FamilyTreeState {
  if (!fromId || !toId || fromId === toId) return tree;
  const fromExists = tree.nodes.some((n) => n.id === fromId);
  const toExists = tree.nodes.some((n) => n.id === toId);
  if (!fromExists || !toExists) return tree;

  const existingEdge = tree.edges.find(
    (e) =>
      (e.fromId === fromId && e.toId === toId) ||
      (e.fromId === toId && e.toId === fromId),
  );
  if (existingEdge) {
    return computeLineageRank({
      ...tree,
      edges: tree.edges.map((e) =>
        e.id === existingEdge.id
          ? {
              ...e,
              relationType,
              label: label?.trim() || getFamilyRelationLabelThai(relationType),
            }
          : e,
      ),
    });
  }

  return computeLineageRank({
    ...tree,
    edges: [
      ...tree.edges,
      {
        id: `fedge-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        fromId,
        toId,
        relationType,
        label: label?.trim() || getFamilyRelationLabelThai(relationType),
        formedAtTurn: turn,
      },
    ],
  });
}

export function updateFamilyNode(
  tree: FamilyTreeState,
  nodeId: string,
  patch: Partial<Omit<FamilyNode, 'id'>>,
): FamilyTreeState {
  return computeLineageRank({
    ...tree,
    nodes: tree.nodes.map((n) =>
      n.id === nodeId
        ? {
            ...n,
            ...patch,
            generationTier:
              typeof patch.generationTier === 'number'
                ? Math.max(-2, Math.min(2, patch.generationTier))
                : n.generationTier,
            bondStrength:
              typeof patch.bondStrength === 'number'
                ? Math.max(0, Math.min(100, patch.bondStrength))
                : n.bondStrength,
          }
        : n,
    ),
  });
}

export function removeFamilyNodeOrEdge(
  tree: FamilyTreeState,
  target: { nodeId?: string; edgeId?: string },
): FamilyTreeState {
  if (target.edgeId) {
    return computeLineageRank({
      ...tree,
      edges: tree.edges.filter((e) => e.id !== target.edgeId),
    });
  }
  if (target.nodeId) {
    const node = tree.nodes.find((n) => n.id === target.nodeId);
    if (!node || node.isProtagonist) return tree;
    return computeLineageRank({
      ...tree,
      nodes: tree.nodes.filter((n) => n.id !== target.nodeId),
      edges: tree.edges.filter(
        (e) => e.fromId !== target.nodeId && e.toId !== target.nodeId,
      ),
    });
  }
  return tree;
}

export function applyAiFamilyUpdates(
  tree: FamilyTreeState,
  familyUpdates: TurnResult['familyUpdates'],
  cast: CastMember[],
  turn: number,
): FamilyTreeState {
  if (!Array.isArray(familyUpdates) || familyUpdates.length === 0) return tree;
  let next = tree;
  for (const upd of familyUpdates) {
    if (!upd?.name?.trim()) continue;
    const matchedCast = cast.find(
      (c) => c.name.toLowerCase() === upd.name.trim().toLowerCase(),
    );
    const anchor = upd.targetName
      ? next.nodes.find((n) => n.name.toLowerCase() === upd.targetName!.toLowerCase())
      : next.nodes.find((n) => n.isProtagonist);
    next = addFamilyMember(
      next,
      {
        name: upd.name.trim(),
        gender: upd.gender || matchedCast?.gender || 'ไม่ระบุ',
        roleTitle: upd.roleTitle || matchedCast?.role,
        relationType: upd.relationType || 'blood_oath',
        anchorNodeId: anchor?.id,
        generationTier: upd.generationTier,
        status: upd.status || 'alive',
        linkedCastId: matchedCast?.id,
        portraitUrl: matchedCast?.portraitUrl,
        clanName: upd.clanName || next.clanName,
        notes: upd.notes,
        bondStrength: matchedCast?.affinity ?? 65,
      },
      turn,
    );
  }
  return next;
}

const EDGE_COLORS: Record<FamilyRelationType, { colorHex: string; dashed: boolean }> = {
  parent: { colorHex: '#38bdf8', dashed: false },
  child: { colorHex: '#34d399', dashed: false },
  ancestor: { colorHex: '#818cf8', dashed: true },
  sibling: { colorHex: '#60a5fa', dashed: false },
  spouse: { colorHex: '#fb7185', dashed: false },
  partner: { colorHex: '#f472b6', dashed: false },
  adopted: { colorHex: '#fbbf24', dashed: true },
  blood_oath: { colorHex: '#a78bfa', dashed: true },
};

const TIER_TITLES: Record<number, string> = {
  [-2]: 'รุ่นบรรพชน',
  [-1]: 'รุ่นบิดา-มารดา / ผู้อาวุโส',
  0: 'รุ่นปัจจุบัน / คู่ครอง & พี่น้อง',
  1: 'รุ่นทายาท / ศิษย์เอก',
  2: 'รุ่นลูกหลานสืบสาย',
};

export function computeGenerationLayout(tree: FamilyTreeState): FamilyTreeLayout {
  const nodeWidth = 188;
  const nodeHeight = 84;
  const gapX = 64;
  const tierSpacingY = 152;
  const padX = 48;
  const padY = 58;

  const tiers = Array.from(new Set(tree.nodes.map((n) => n.generationTier))).sort(
    (a, b) => a - b,
  );
  if (tiers.length === 0) tiers.push(0);

  const grouped = new Map<number, FamilyNode[]>();
  tiers.forEach((tier) => grouped.set(tier, []));
  tree.nodes.forEach((n) => {
    const arr = grouped.get(n.generationTier) || [];
    arr.push(n);
    grouped.set(n.generationTier, arr);
  });

  // Sort tier 0 so protagonist sits near the middle
  const tier0 = grouped.get(0);
  if (tier0 && tier0.length > 1) {
    const pro = tier0.find((n) => n.isProtagonist);
    const others = tier0.filter((n) => !n.isProtagonist);
    if (pro) {
      const mid = Math.floor(others.length / 2);
      others.splice(mid, 0, pro);
      grouped.set(0, others);
    }
  }

  const maxPerRow = Math.max(1, ...Array.from(grouped.values()).map((arr) => arr.length));
  const width = Math.max(680, padX * 2 + maxPerRow * nodeWidth + (maxPerRow - 1) * gapX);
  const height = Math.max(360, padY * 2 + tiers.length * nodeHeight + (tiers.length - 1) * (tierSpacingY - nodeHeight));

  const positionedNodes: PositionedFamilyNode[] = [];
  const tierLabels: Array<{ tier: number; label: string; y: number }> = [];

  tiers.forEach((tier, rowIdx) => {
    const rowNodes = grouped.get(tier) || [];
    const rowWidth = rowNodes.length * nodeWidth + Math.max(0, rowNodes.length - 1) * gapX;
    const startX = (width - rowWidth) / 2;
    const y = padY + rowIdx * tierSpacingY;
    tierLabels.push({
      tier,
      label: TIER_TITLES[tier] || `รุ่นที่ ${tier >= 0 ? `+${tier}` : tier}`,
      y,
    });
    rowNodes.forEach((node, colIdx) => {
      positionedNodes.push({
        ...node,
        x: Math.round(startX + colIdx * (nodeWidth + gapX)),
        y: Math.round(y),
        width: nodeWidth,
        height: nodeHeight,
      });
    });
  });

  const byId = new Map(positionedNodes.map((n) => [n.id, n]));
  const routedEdges: RoutedFamilyEdge[] = tree.edges
    .map((edge) => {
      const a = byId.get(edge.fromId);
      const b = byId.get(edge.toId);
      if (!a || !b) return null;
      const meta = EDGE_COLORS[edge.relationType] || { colorHex: '#94a3b8', dashed: false };
      return {
        ...edge,
        fromX: Math.round(a.x + a.width / 2),
        fromY: Math.round(a.y + a.height / 2),
        toX: Math.round(b.x + b.width / 2),
        toY: Math.round(b.y + b.height / 2),
        colorHex: meta.colorHex,
        dashed: meta.dashed,
      };
    })
    .filter((e): e is RoutedFamilyEdge => Boolean(e));

  return {
    width,
    height,
    positionedNodes,
    routedEdges,
    tierLabels,
  };
}

export function applyRelationshipBondAction(
  session: SessionState,
  castId: string,
  action: RelationshipBondActionType,
  note?: string,
): {
  session: SessionState;
  events: StoryDomainEvent[];
  outcomeMessage: string;
} {
  const member = session.cast.find((c) => c.id === castId);
  if (!member) {
    return {
      session,
      events: [],
      outcomeMessage: 'ไม่พบตัวละครเป้าหมาย',
    };
  }

  const goldCost = action === 'gift' ? 50 : 0;
  if (goldCost > 0 && session.rpg.gold < goldCost) {
    return {
      session,
      events: [],
      outcomeMessage: `เหรียญไม่พอสำหรับมอบของขวัญ (ต้องการ ${goldCost})`,
    };
  }

  const deltas: Record<
    RelationshipBondActionType,
    {
      affinity: number;
      trust: number;
      respect: number;
      friendship: number;
      romantic: number;
      loyalty: number;
      suspicion: number;
      label: string;
      familyRel?: FamilyRelationType;
    }
  > = {
    gift: {
      affinity: 6,
      trust: 4,
      respect: 3,
      friendship: 6,
      romantic: 4,
      loyalty: 3,
      suspicion: -4,
      label: 'มอบของขวัญสร้างไมตรี',
    },
    heart_to_heart: {
      affinity: 5,
      trust: 8,
      respect: 4,
      friendship: 7,
      romantic: 6,
      loyalty: 5,
      suspicion: -6,
      label: 'เปิดใจสนทนาเชิงลึก',
    },
    spar: {
      affinity: 4,
      trust: 3,
      respect: 9,
      friendship: 4,
      romantic: 1,
      loyalty: 4,
      suspicion: -2,
      label: 'ฝึกซ้อมประลองเคียงบ่าเคียงไหล่',
    },
    swear_oath: {
      affinity: 10,
      trust: 12,
      respect: 10,
      friendship: 8,
      romantic: member.affinity >= 65 ? 8 : 2,
      loyalty: 14,
      suspicion: -10,
      label: 'ทำสัตย์สาบานสายสัมพันธ์',
      familyRel: member.affinity >= 75 ? 'partner' : 'blood_oath',
    },
  };

  const cfg = deltas[action];
  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  const prevAffinity = member.affinity;
  const nextAffinity = clamp(prevAffinity + cfg.affinity);
  const baseDims = member.relationshipDimensions || {
    trust: clamp(prevAffinity),
    respect: clamp(prevAffinity - 5),
    fear: 10,
    friendship: clamp(prevAffinity),
    romanticInterest: 15,
    loyalty: clamp(prevAffinity - 5),
    suspicion: 15,
    rivalry: 10,
  };

  const nextDims = {
    ...baseDims,
    trust: clamp(baseDims.trust + cfg.trust),
    respect: clamp(baseDims.respect + cfg.respect),
    friendship: clamp(baseDims.friendship + cfg.friendship),
    romanticInterest: clamp(baseDims.romanticInterest + cfg.romantic),
    loyalty: clamp(baseDims.loyalty + cfg.loyalty),
    suspicion: clamp(baseDims.suspicion + cfg.suspicion),
  };

  const nextTier = getRelationshipTier(nextAffinity, member.currentEmotion || 'neutral');
  const worldTimeLabel = session.worldClock
    ? formatWorldClockThai(session.worldClock)
    : `เทิร์น ${session.turn}`;
  const reasonLabel = note?.trim() || cfg.label;

  const memoryEntry: CharacterMemoryEntry = {
    id: `cmem-bond-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    summary: `${session.world.protagonist.name} ${reasonLabel}กับ ${member.name}`,
    involvedCharacters: [session.world.protagonist.name, member.name],
    location: session.location.split('—')[0].trim(),
    worldTime: worldTimeLabel,
    turn: session.turn,
    importance: action === 'swear_oath' ? 9 : 6,
    emotionalImpact: cfg.affinity,
    category: 'emotional',
    permanent: action === 'swear_oath',
    witnessed: true,
    factStatus: 'established_fact',
  };

  const nextCast = session.cast.map((c) => {
    if (c.id !== castId) return c;
    return {
      ...c,
      affinity: nextAffinity,
      relationshipTier: nextTier,
      relationshipDimensions: nextDims,
      familyRelationToPlayer: cfg.familyRel || c.familyRelationToPlayer,
      trustNotes: [`เทิร์น ${session.turn}: ${reasonLabel}`, ...(c.trustNotes || [])].slice(0, 8),
      characterMemories: [...(c.characterMemories || []), memoryEntry].slice(-20),
    };
  });

  let nextFamilyTree =
    session.familyTree || buildInitialFamilyTree(session.world, nextCast, session.turn);

  if (cfg.familyRel) {
    nextFamilyTree = addFamilyMember(
      nextFamilyTree,
      {
        name: member.name,
        gender: member.gender,
        roleTitle: member.role,
        relationType: cfg.familyRel,
        linkedCastId: member.id,
        portraitUrl: member.portraitUrl,
        traits: (member.personalityTraits || []).slice(0, 3),
        bondStrength: nextAffinity,
        notes: reasonLabel,
      },
      session.turn,
    );
  } else {
    // Sync bondStrength if member already sits in the family tree
    nextFamilyTree = {
      ...nextFamilyTree,
      nodes: nextFamilyTree.nodes.map((n) =>
        n.linkedCastId === member.id || n.name === member.name
          ? { ...n, bondStrength: nextAffinity }
          : n,
      ),
    };
  }

  const nextGold = Math.max(0, session.rpg.gold - goldCost);
  const nextSession: SessionState = {
    ...session,
    cast: nextCast,
    familyTree: nextFamilyTree,
    rpg: {
      ...session.rpg,
      gold: nextGold,
    },
    economy: session.economy
      ? {
          ...session.economy,
          wallet: nextGold,
          ledgerLogs:
            goldCost > 0
              ? [
                  {
                    id: `eco-gift-${Date.now()}`,
                    turn: session.turn,
                    type: 'trade' as const,
                    label: `มอบของขวัญให้ ${member.name}`,
                    amountDelta: -goldCost,
                    balanceAfter: nextGold,
                  },
                  ...(session.economy.ledgerLogs || []),
                ].slice(0, 30)
              : session.economy.ledgerLogs,
        }
      : session.economy,
    affinityHistory: [
      {
        id: `aff-act-${Date.now()}`,
        turn: session.turn,
        arcNumber: session.arcNumber,
        episodeNumber: session.episodeNumber,
        characterId: member.id,
        characterName: member.name,
        delta: nextAffinity - prevAffinity,
        previousAffinity: prevAffinity,
        newAffinity: nextAffinity,
        tier: nextTier,
        description: reasonLabel,
      },
      ...(session.affinityHistory || []),
    ].slice(0, 80),
  };

  const events: StoryDomainEvent[] = [
    {
      id: `evt-rel-${Date.now()}`,
      type: cfg.familyRel ? 'family_bond_added' : 'relationship_changed',
      sourceSystem: cfg.familyRel ? 'family' : 'relationships',
      turn: session.turn,
      summary: `${member.name} (${reasonLabel}): ความสัมพันธ์ ${prevAffinity}% → ${nextAffinity}%`,
      payload: {
        castId: member.id,
        characterName: member.name,
        delta: nextAffinity - prevAffinity,
        newAffinity: nextAffinity,
        factionId: member.affiliationFactionId,
        relationType: cfg.familyRel,
      },
    },
  ];

  return {
    session: nextSession,
    events,
    outcomeMessage: `${reasonLabel}สำเร็จ — ${member.name} (${nextAffinity}%)`,
  };
}
