import React, { useMemo, useRef, useState } from 'react';
import {
  GitBranch,
  Link2,
  Minus,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  UserPlus,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CastMember,
  FamilyNode,
  FamilyRelationType,
  FamilyTreeState,
  GenderOption,
} from '../../types';
import {
  computeGenerationLayout,
  getFamilyLineageBonuses,
  getFamilyRelationLabelThai,
} from '../../utils/relationships/familyTreeEngine';
import { resolveCharacterAnimePortrait } from '../../utils/voiceTone';

interface FamilyTreeCanvasProps {
  tree: FamilyTreeState;
  cast: CastMember[];
  portraitImages: Record<string, string>;
  onAddMember: (input: {
    name: string;
    gender: GenderOption;
    roleTitle: string;
    relationType: FamilyRelationType;
    anchorNodeId: string;
    linkedCastId?: string;
    notes?: string;
  }) => void;
  onLinkMembers: (
    fromId: string,
    toId: string,
    relationType: FamilyRelationType,
    label?: string,
  ) => void;
  onUpdateNode: (nodeId: string, patch: Partial<Omit<FamilyNode, 'id'>>) => void;
  onRemoveNode: (nodeId: string) => void;
  onRemoveEdge: (edgeId: string) => void;
  onRenameClan?: (clanName: string) => void;
}

const RELATION_OPTIONS: Array<{ value: FamilyRelationType; label: string }> = [
  { value: 'spouse', label: 'คู่สมรส (Spouse)' },
  { value: 'partner', label: 'คู่ชีวิต / คู่หมั้น (Partner)' },
  { value: 'parent', label: 'บิดา / มารดา (Parent)' },
  { value: 'child', label: 'ทายาท / บุตร (Child)' },
  { value: 'sibling', label: 'พี่น้อง (Sibling)' },
  { value: 'ancestor', label: 'บรรพชน (Ancestor)' },
  { value: 'adopted', label: 'ครอบครัวอุปถัมภ์ (Adopted)' },
  { value: 'blood_oath', label: 'สาบานร่วมเป็นตาย (Blood Oath)' },
];

export const FamilyTreeCanvas: React.FC<FamilyTreeCanvasProps> = ({
  tree,
  cast,
  portraitImages,
  onAddMember,
  onLinkMembers,
  onUpdateNode,
  onRemoveNode,
  onRemoveEdge,
  onRenameClan,
}) => {
  const layout = useMemo(() => computeGenerationLayout(tree), [tree]);
  const bonuses = useMemo(() => getFamilyLineageBonuses(tree), [tree]);

  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    tree.nodes[0]?.id || 'fam-protagonist',
  );
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // Add Member form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGender, setNewGender] = useState<GenderOption>('หญิง');
  const [newRoleTitle, setNewRoleTitle] = useState('');
  const [newRelationType, setNewRelationType] = useState<FamilyRelationType>('partner');
  const [newAnchorId, setNewAnchorId] = useState<string>('fam-protagonist');
  const [linkedCastId, setLinkedCastId] = useState<string>('');
  const [newNotes, setNewNotes] = useState('');

  // Link Existing Nodes form state
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkFromId, setLinkFromId] = useState<string>(tree.nodes[0]?.id || 'fam-protagonist');
  const [linkToId, setLinkToId] = useState<string>(tree.nodes[1]?.id || '');
  const [linkRelationType, setLinkRelationType] = useState<FamilyRelationType>('blood_oath');

  const [editingClan, setEditingClan] = useState(false);
  const [clanInput, setClanInput] = useState(tree.clanName);

  const selectedNode =
    tree.nodes.find((n) => n.id === selectedNodeId) || tree.nodes[0] || null;
  const connectedEdges = selectedNode
    ? tree.edges.filter((e) => e.fromId === selectedNode.id || e.toId === selectedNode.id)
    : [];

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input, select')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const resolveNodePortrait = (node: FamilyNode) => {
    if (node.isProtagonist && portraitImages['protagonist']) {
      return portraitImages['protagonist'];
    }
    if (node.linkedCastId && portraitImages[node.linkedCastId]) {
      return portraitImages[node.linkedCastId];
    }
    if (node.portraitUrl) return node.portraitUrl;
    return resolveCharacterAnimePortrait({
      name: node.name,
      gender: node.gender,
      role: node.roleTitle,
    });
  };

  const handleCreateMember = (e: React.FormEvent) => {
    e.preventDefault();
    const matchedCast = cast.find((c) => c.id === linkedCastId);
    const finalName = (matchedCast?.name || newName).trim();
    if (!finalName) return;
    onAddMember({
      name: finalName,
      gender: matchedCast?.gender || newGender,
      roleTitle: newRoleTitle.trim() || matchedCast?.role || getFamilyRelationLabelThai(newRelationType),
      relationType: newRelationType,
      anchorNodeId: newAnchorId || 'fam-protagonist',
      linkedCastId: matchedCast?.id,
      notes: newNotes.trim() || undefined,
    });
    setNewName('');
    setNewRoleTitle('');
    setLinkedCastId('');
    setNewNotes('');
    setShowAddForm(false);
  };

  const handleCreateLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkFromId || !linkToId || linkFromId === linkToId) return;
    onLinkMembers(linkFromId, linkToId, linkRelationType);
    setShowLinkForm(false);
  };

  return (
    <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-4 sm:p-5 space-y-4">
      {/* Header & Lineage Bonuses */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <GitBranch className="w-4 h-4 text-[var(--nl-secondary)] shrink-0" />
            {editingClan && onRenameClan ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (clanInput.trim()) onRenameClan(clanInput.trim());
                  setEditingClan(false);
                }}
                className="inline-flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={clanInput}
                  onChange={(e) => setClanInput(e.target.value)}
                  className="rounded-lg bg-[var(--nl-bg)] border border-white/20 px-2 py-0.5 text-xs text-white"
                />
                <button
                  type="submit"
                  className="px-2 py-0.5 rounded-lg bg-[var(--nl-accent)] text-[11px] text-white"
                >
                  บันทึก
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setClanInput(tree.clanName);
                  setEditingClan(true);
                }}
                title="คลิกเพื่อเปลี่ยนชื่อตระกูล"
                className="text-sm sm:text-base font-semibold text-white hover:text-[var(--nl-secondary)] text-left transition-colors"
              >
                ผังครอบครัว · {tree.clanName}
              </button>
            )}
            <span className="text-xs font-mono text-amber-300">
              · {tree.lineageRank}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
            <span>สมาชิก {tree.nodes.length} คน</span>
            <span aria-hidden="true">·</span>
            <span>เกียรติยศตระกูล {bonuses.prestigeScore}</span>
            <span aria-hidden="true">·</span>
            <span className="text-sky-300">CHA +{bonuses.chaBonus}</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-300">ส่วนลดค้าขาย {bonuses.tradeDiscountPercent}%</span>
            <span aria-hidden="true">·</span>
            <span className="text-violet-300">ขวัญกำลังใจ +{bonuses.moraleBonus}%</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowAddForm((v) => !v);
              setShowLinkForm(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>เพิ่มสายสัมพันธ์</span>
          </button>
          <button
            type="button"
            disabled={tree.nodes.length < 2}
            onClick={() => {
              setShowLinkForm((v) => !v);
              setShowAddForm(false);
              if (tree.nodes.length >= 2) {
                setLinkFromId(tree.nodes[0].id);
                setLinkToId(tree.nodes[1].id);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/12 text-xs font-medium text-slate-200 disabled:opacity-40 whitespace-nowrap shrink-0 transition-colors"
          >
            <Link2 className="w-3.5 h-3.5 text-[var(--nl-secondary)]" />
            <span>เชื่อมโยงในผัง</span>
          </button>
        </div>
      </div>

      {/* Add Member Drawer */}
      {showAddForm && (
        <form
          onSubmit={handleCreateMember}
          className="rounded-xl bg-[var(--nl-bg)] border border-[var(--nl-accent)]/40 p-3.5 space-y-3"
        >
          <div className="text-xs font-semibold text-white">เพิ่มสมาชิกเข้าสู่ผังครอบครัว</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {cast.length > 0 && (
              <select
                value={linkedCastId}
                onChange={(e) => {
                  const id = e.target.value;
                  setLinkedCastId(id);
                  const found = cast.find((c) => c.id === id);
                  if (found) {
                    setNewName(found.name);
                    setNewGender(found.gender);
                    setNewRoleTitle(found.role);
                  }
                }}
                className="rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="">-- หรือเลือกจากตัวละครที่พบ --</option>
                {cast.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.role})
                  </option>
                ))}
              </select>
            )}
            <input
              type="text"
              required={!linkedCastId}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="ชื่อสมาชิก (เช่น อาร์เทมิส)"
              className="rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={newRoleTitle}
              onChange={(e) => setNewRoleTitle(e.target.value)}
              placeholder="บทบาท/ตำแหน่ง (เช่น ดัชเชส, พี่ชาย)"
              className="rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
            />
            <select
              value={newRelationType}
              onChange={(e) => setNewRelationType(e.target.value as FamilyRelationType)}
              className="rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
            >
              {RELATION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <select
              value={newAnchorId}
              onChange={(e) => setNewAnchorId(e.target.value)}
              className="rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
            >
              {tree.nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  เชื่อมกับ: {n.name}
                </option>
              ))}
            </select>
            <select
              value={newGender}
              onChange={(e) => setNewGender(e.target.value as GenderOption)}
              className="rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
            >
              <option value="หญิง">หญิง</option>
              <option value="ชาย">ชาย</option>
              <option value="ไม่ระบุ">ไม่ระบุ</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="บันทึกเพิ่มเติม (เช่น คำสาบาน, ประวัติสายเลือด)..."
              className="flex-1 min-w-[200px] rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white"
            >
              ยืนยันเพิ่มสมาชิก
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300"
            >
              ยกเลิก
            </button>
          </div>
        </form>
      )}

      {/* Link Nodes Form */}
      {showLinkForm && tree.nodes.length >= 2 && (
        <form
          onSubmit={handleCreateLink}
          className="rounded-xl bg-[var(--nl-bg)] border border-sky-400/35 p-3.5 flex flex-wrap items-center gap-2.5"
        >
          <select
            value={linkFromId}
            onChange={(e) => setLinkFromId(e.target.value)}
            className="rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
          >
            {tree.nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
          <span className="text-xs text-slate-400">เชื่อมเป็น</span>
          <select
            value={linkRelationType}
            onChange={(e) => setLinkRelationType(e.target.value as FamilyRelationType)}
            className="rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
          >
            {RELATION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <span className="text-xs text-slate-400">กับ</span>
          <select
            value={linkToId}
            onChange={(e) => setLinkToId(e.target.value)}
            className="rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2.5 py-1.5 text-xs text-white"
          >
            {tree.nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={linkFromId === linkToId}
            className="px-3 py-1.5 rounded-lg bg-[var(--nl-accent)] text-xs font-medium text-white disabled:opacity-40"
          >
            เชื่อมสายสัมพันธ์
          </button>
          <button
            type="button"
            onClick={() => setShowLinkForm(false)}
            className="px-3 py-1.5 rounded-lg bg-white/5 text-xs text-slate-300"
          >
            ปิด
          </button>
        </form>
      )}

      {/* Main Split: Interactive Pan/Zoom Graph + Selected Node Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 relative rounded-xl bg-[var(--nl-bg)] border border-white/10 overflow-hidden">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-white/10 bg-[var(--nl-surface)]/80">
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-sky-400 inline-block" /> สายเลือด
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-rose-400 inline-block" /> คู่ครอง
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t border-dashed border-violet-400 inline-block" /> สาบานร่วมเป็นตาย
              </span>
              <span className="hidden sm:inline text-slate-500">· ลากเพื่อเลื่อนมุมมอง</span>
            </div>

            <div className="flex items-center gap-1 font-mono tabular-nums text-[11px]">
              <button
                type="button"
                aria-label="ซูมออก"
                onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
                className="p-1 rounded bg-white/5 hover:bg-white/10 text-slate-300"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 text-slate-300 min-w-[44px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="ซูมเข้า"
                onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
                className="p-1 rounded bg-white/5 hover:bg-white/10 text-slate-300"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="รีเซ็ตมุมมองผังครอบครัว"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className="p-1 rounded bg-white/5 hover:bg-white/10 text-slate-300"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            data-testid="family-tree-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="relative h-[380px] sm:h-[430px] overflow-auto cursor-grab active:cursor-grabbing select-none"
          >
            <div
              style={{
                width: layout.width,
                height: layout.height,
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'top left',
              }}
              className="relative transition-transform duration-75"
            >
              {/* Tier Guide Lines */}
              {layout.tierLabels.map((tierRow) => (
                <div
                  key={tierRow.tier}
                  style={{ top: tierRow.y - 22 }}
                  className="absolute left-4 right-4 border-t border-white/5 pointer-events-none"
                >
                  <span className="text-[10px] font-mono text-slate-500 bg-[var(--nl-bg)] pr-2 -mt-2 inline-block">
                    {tierRow.label}
                  </span>
                </div>
              ))}

              {/* SVG Edges Layer */}
              <svg
                width={layout.width}
                height={layout.height}
                className="absolute inset-0 pointer-events-none"
              >
                {layout.routedEdges.map((edge) => {
                  const isSameTier = Math.abs(edge.fromY - edge.toY) < 12;
                  const topAnchorY = edge.fromY - 42;
                  const midY = Math.round((edge.fromY + edge.toY) / 2);
                  const d = isSameTier
                    ? `M ${edge.fromX} ${topAnchorY} Q ${(edge.fromX + edge.toX) / 2} ${topAnchorY - 34} ${edge.toX} ${topAnchorY}`
                    : `M ${edge.fromX} ${edge.fromY} C ${edge.fromX} ${midY}, ${edge.toX} ${midY}, ${edge.toX} ${edge.toY}`;
                  const labelX = Math.round((edge.fromX + edge.toX) / 2);
                  const labelY = isSameTier ? topAnchorY - 22 : midY - 4;
                  return (
                    <g key={edge.id}>
                      <path
                        d={d}
                        fill="none"
                        stroke={edge.colorHex}
                        strokeWidth={2}
                        strokeDasharray={edge.dashed ? '6 4' : undefined}
                        strokeOpacity={0.85}
                      />
                      <text
                        x={labelX}
                        y={labelY}
                        textAnchor="middle"
                        paintOrder="stroke"
                        stroke="#090b10"
                        strokeWidth={5}
                        strokeLinejoin="round"
                        className="fill-slate-200 text-[10px] font-medium"
                      >
                        {edge.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* HTML Interactive Nodes */}
              {layout.positionedNodes.map((node) => {
                const isSelected = selectedNode?.id === node.id;
                const portraitSrc = resolveNodePortrait(node);
                return (
                  <button
                    key={node.id}
                    type="button"
                    data-testid={`family-node-${node.id}`}
                    onClick={() => setSelectedNodeId(node.id)}
                    style={{
                      left: node.x,
                      top: node.y,
                      width: node.width,
                      height: node.height,
                    }}
                    className={`absolute rounded-xl border p-2.5 flex items-center gap-2.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-[var(--nl-surface)] border-[var(--nl-accent)] shadow-lg'
                        : node.isProtagonist
                          ? 'bg-[var(--nl-surface)]/95 border-amber-400/50 hover:border-amber-300'
                          : 'bg-[var(--nl-surface)]/90 border-white/12 hover:border-white/30'
                    }`}
                  >
                    <img
                      src={portraitSrc}
                      alt={node.name}
                      className="w-11 h-11 rounded-lg object-cover border border-white/15 shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-white truncate">
                          {node.name}
                        </span>
                        {node.isProtagonist && (
                          <Shield className="w-3 h-3 text-amber-300 shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{node.roleTitle}</div>
                      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                        <span
                          className={
                            node.status === 'deceased'
                              ? 'text-slate-500'
                              : node.status === 'missing'
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                          }
                        >
                          {node.status === 'deceased'
                            ? 'ล่วงลับ'
                            : node.status === 'missing'
                              ? 'สาบสูญ'
                              : 'ยังมีชีวิต'}
                        </span>
                        <span className="text-rose-300">{node.bondStrength}%</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Selected Node Inspector */}
        <div className="xl:col-span-4 rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 flex flex-col justify-between space-y-4">
          {selectedNode ? (
            <>
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <img
                    src={resolveNodePortrait(selectedNode)}
                    alt={selectedNode.name}
                    className="w-14 h-14 rounded-xl object-cover border border-white/15 shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-sm font-semibold text-white truncate">
                      {selectedNode.name}
                    </div>
                    <div className="text-xs text-[var(--nl-secondary)] truncate">
                      {selectedNode.roleTitle} · {selectedNode.gender}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                      สายสัมพันธ์ {selectedNode.bondStrength}% · รุ่น{' '}
                      {selectedNode.generationTier >= 0
                        ? `+${selectedNode.generationTier}`
                        : selectedNode.generationTier}
                    </div>
                  </div>
                </div>

                {selectedNode.notes && (
                  <p className="text-xs text-slate-300 leading-relaxed border-t border-white/8 pt-2.5">
                    {selectedNode.notes}
                  </p>
                )}

                {!selectedNode.isProtagonist && (
                  <div className="space-y-2 border-t border-white/8 pt-2.5">
                    <div className="text-[11px] font-medium text-slate-400">
                      สถานะและระดับความแน่นแฟ้น
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'alive', label: 'ยังมีชีวิต' },
                          { id: 'missing', label: 'สาบสูญ' },
                          { id: 'deceased', label: 'ล่วงลับ' },
                        ] as const
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => onUpdateNode(selectedNode.id, { status: st.id })}
                          className={`py-1 rounded-lg text-[11px] border transition-colors ${
                            selectedNode.status === st.id
                              ? 'bg-[var(--nl-accent)] border-[var(--nl-accent)] text-white font-medium'
                              : 'bg-[var(--nl-surface)] border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-slate-400">ปรับความแน่นแฟ้น</span>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateNode(selectedNode.id, {
                              bondStrength: Math.max(0, selectedNode.bondStrength - 5),
                            })
                          }
                          className="p-1 rounded bg-white/5 hover:bg-white/10 text-slate-300"
                          aria-label="ลดความแน่นแฟ้น"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-mono tabular-nums text-white px-1.5">
                          {selectedNode.bondStrength}%
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateNode(selectedNode.id, {
                              bondStrength: Math.min(100, selectedNode.bondStrength + 5),
                            })
                          }
                          className="p-1 rounded bg-white/5 hover:bg-white/10 text-slate-300"
                          aria-label="เพิ่มความแน่นแฟ้น"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Connected Edges List */}
                <div className="space-y-1.5 border-t border-white/8 pt-2.5">
                  <div className="text-[11px] font-medium text-slate-400">
                    เส้นสายสัมพันธ์ที่เชื่อมอยู่ ({connectedEdges.length})
                  </div>
                  {connectedEdges.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      ยังไม่มีเส้นความสัมพันธ์เพิ่มเติม — กด "เพิ่มสายสัมพันธ์" เพื่อเริ่มต้นผังตระกูล
                    </p>
                  ) : (
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {connectedEdges.map((edge) => {
                        const otherId =
                          edge.fromId === selectedNode.id ? edge.toId : edge.fromId;
                        const other = tree.nodes.find((n) => n.id === otherId);
                        return (
                          <div
                            key={edge.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-[var(--nl-surface)] border border-white/8 px-2.5 py-1.5 text-[11px]"
                          >
                            <span className="text-slate-200 truncate">
                              {edge.label} · {other?.name || 'ไม่ระบุ'}
                            </span>
                            <button
                              type="button"
                              onClick={() => onRemoveEdge(edge.id)}
                              className="text-slate-500 hover:text-rose-400 shrink-0"
                              title="ลบเส้นความสัมพันธ์นี้"
                              aria-label="ลบเส้นความสัมพันธ์"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {!selectedNode.isProtagonist && (
                <button
                  type="button"
                  onClick={() => {
                    onRemoveNode(selectedNode.id);
                    setSelectedNodeId('fam-protagonist');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 w-full py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/30 text-xs text-rose-300 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>นำออกจากผังครอบครัว</span>
                </button>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-400">เลือกสมาชิกในผังครอบครัวเพื่อดูรายละเอียด</p>
          )}
        </div>
      </div>
    </section>
  );
};
