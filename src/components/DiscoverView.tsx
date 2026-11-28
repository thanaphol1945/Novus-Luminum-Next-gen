import React, { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Heart,
  Play,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import { SCENE_BACKDROPS, STORYTELLER_FANTASY_WORLD, TROPE_CATEGORIES } from '../data/presets';
import { validateStoryCardJson } from '../services/storage/storageManager';
import { getWorldScaleLabelThai } from '../utils/adultContent';
import { resolveSceneBackdrop } from '../utils/storyEngine';
import { resolveCharacterAnimePortrait } from '../utils/voiceTone';
import type { ContentFilterMode, StoryCardFile, TropeCategory, WorldConfig } from '../types';

interface DiscoverViewProps {
  worlds: WorldConfig[];
  activeWorldId: string;
  favoriteWorldIds: string[];
  worldPlayCounts: Record<string, number>;
  contentFilter: ContentFilterMode;
  achievementsCount: number;
  onToggleFavorite: (worldId: string) => void;
  onToggleContentFilter: () => void;
  onOpenAchievementsGallery: () => void;
  onPlayWorld: (world: WorldConfig) => void;
  onCustomizeWorld: (world: WorldConfig) => void;
  onDuplicateWorld?: (world: WorldConfig) => void;
  onDeleteWorld: (worldId: string) => void;
  onCreateNew: () => void;
  onImportStoryCard: (world: WorldConfig) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  worlds,
  activeWorldId,
  favoriteWorldIds,
  worldPlayCounts,
  contentFilter,
  achievementsCount,
  onToggleFavorite,
  onToggleContentFilter,
  onOpenAchievementsGallery,
  onPlayWorld,
  onCustomizeWorld,
  onDuplicateWorld,
  onDeleteWorld,
  onCreateNew,
  onImportStoryCard,
  onToast,
}) => {
  const [selectedTrope, setSelectedTrope] = useState<TropeCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const importInputRef = useRef<HTMLInputElement>(null);

  const favSet = useMemo(() => new Set(favoriteWorldIds), [favoriteWorldIds]);

  const filteredWorlds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return worlds.filter((w) => {
      if (contentFilter === 'sfw' && w.isMature) {
        return false;
      }

      const cat = w.tropeCategory || (w.isCustom ? 'custom' : 'isekai');
      const matchesTrope =
        selectedTrope === 'all'
          ? true
          : selectedTrope === 'favorites'
            ? favSet.has(w.id)
            : selectedTrope === 'custom'
              ? Boolean(w.isCustom)
              : cat === selectedTrope;

      if (!matchesTrope) return false;
      if (!q) return true;

      const haystack = `${w.title} ${w.genre} ${w.synopsis || ''} ${w.protagonist.name} ${w.companion?.name || ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [worlds, selectedTrope, searchQuery, favSet, contentFilter]);

  const handleExportStoryCard = (world: WorldConfig) => {
    const payload: StoryCardFile = {
      type: 'novus-luminum-story-card',
      version: 1,
      exportedAt: new Date().toISOString(),
      world,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `story-card-${world.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`ส่งออก Story Card "${world.title}" แล้ว`, 'success');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const validation = validateStoryCardJson(parsed);
        if (!validation.ok || !validation.world) {
          onToast(
            validation.error || 'ไฟล์ Story Card ไม่ถูกต้อง กรุณาเลือกไฟล์ .json ที่ส่งออกจากสตูดิโอ',
            'error',
          );
          return;
        }
        const worldData = validation.world;
        const imported: WorldConfig = {
          ...worldData,
          id: `card-${Date.now()}`,
          isCustom: true,
          badge: worldData.badge || 'IMPORTED CARD',
          tropeCategory: worldData.tropeCategory || 'custom',
          coverKey:
            worldData.coverKey && SCENE_BACKDROPS[worldData.coverKey]
              ? worldData.coverKey
              : resolveSceneBackdrop(undefined, worldData).key,
        };
        onImportStoryCard(imported);
      } catch {
        onToast('ไฟล์ Story Card ไม่ถูกต้อง กรุณาเลือกไฟล์ .json ที่ส่งออกจากสตูดิโอ', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-6xl w-full mx-auto px-4 lg:px-8 py-6 space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-['Outfit'] text-2xl sm:text-3xl font-bold text-white tracking-tight">
            ค้นพบเรื่องราวอนิเมะ
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            เลือกโลกเพื่อสวมบทบาทแบบ Open-End ไร้ขีดจำกัด ปลดล็อกความสำเร็จ Dynamic หรือนำเข้า Story Card เพื่อแบ่งปัน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAchievementsGallery}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 border border-amber-400/40 text-xs sm:text-sm font-medium text-amber-200 whitespace-nowrap shrink-0 transition-colors"
          >
            <Trophy className="w-4 h-4 text-amber-300" />
            <span className="font-mono tabular-nums">คลังความสำเร็จ ({achievementsCount})</span>
          </button>

          <button
            type="button"
            onClick={onToggleContentFilter}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
              contentFilter === 'sfw'
                ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                : 'bg-white/5 hover:bg-white/10 border-white/12 text-slate-300'
            }`}
            title="กรองระดับเนื้อหา"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{contentFilter === 'sfw' ? 'SFW เท่านั้น' : 'เนื้อหาทั้งหมด'}</span>
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/12 text-xs sm:text-sm font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>นำเข้า Story Card</span>
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>สร้างเรื่องใหม่</span>
          </button>
        </div>
      </div>

      {/* Trope Filter & Search Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-2 border-b border-white/10">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--nl-surface)] border border-white/10 overflow-x-auto">
          {TROPE_CATEGORIES.map((cat) => {
            const active = selectedTrope === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedTrope(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[var(--nl-accent)] text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                {cat.label}
                {cat.id === 'favorites' && favSet.size > 0 ? ` (${favSet.size})` : ''}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อเรื่อง แนวเรื่อง หรือตัวละคร..."
            className="w-full rounded-xl bg-[var(--nl-surface)] border border-white/12 pl-9 pr-3.5 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:border-[var(--nl-accent)] focus:outline-none"
          />
        </div>
      </div>

      {/* Flagship Storyteller Fantasy Card */}
      {(selectedTrope === 'all' || selectedTrope === 'custom') &&
        (!searchQuery.trim() ||
          `${STORYTELLER_FANTASY_WORLD.title} ${STORYTELLER_FANTASY_WORLD.synopsis} storyteller fantasy ไร้กรอบ อิสระ`
            .toLowerCase()
            .includes(searchQuery.trim().toLowerCase())) && (
          <section
            data-testid="storyteller-fantasy-hero"
            className="relative overflow-hidden rounded-2xl border border-violet-400/40 bg-gradient-to-br from-[#17122a] via-[var(--nl-surface)] to-[#1c1026] p-5 sm:p-6 shadow-xl"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-2.5 max-w-2xl">
                <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-violet-300">
                  <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                  <span>FLAGSHIP OPEN-CANVAS · UNBOUND CREATIVITY</span>
                </div>
                <h2 className="font-['Outfit'] text-xl sm:text-2xl font-bold text-white tracking-tight">
                  {STORYTELLER_FANTASY_WORLD.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  โหมดแฟล็กชิปอิสระสูงสุด — ผสมแนว Isekai · Dark Fantasy · Fantasy · Harem · Medieval ได้ลงตัว เลือก 5 เทมเพลตตั้งต้นที่แก้ไขได้เอง กำหนดพลัง 1 อย่างขึ้นไปพร้อมคำอธิบายแยกแต่ละพลัง ล็อกเพศตัวละครตรงกับ Portrait และเล่นธุรกิจ วิวาห์การเมือง หรือสร้างอาณาจักรได้อิสระ
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 font-mono">
                  <span>Hybrid Genesis + 5 Editable Templates</span>
                  <span>· Custom Multi-Power Specs</span>
                  <span>· Kingdom / Business / Political Marriage</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onPlayWorld(STORYTELLER_FANTASY_WORLD)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-violet-950/50 transition-all whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>เข้าเล่น Storyteller Fantasy</span>
                </button>
              </div>
            </div>
          </section>
        )}

      {/* Story Card Grid */}
      {filteredWorlds.length === 0 ? (
        <div className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-10 text-center space-y-3">
          <p className="text-sm text-slate-300">
            {selectedTrope === 'favorites'
              ? 'ยังไม่มีเรื่องที่กดหัวใจเก็บไว้ในรายการโปรด'
              : selectedTrope === 'custom'
                ? 'ยังไม่มี Story Card ที่สร้างเองหรือนำเข้าในหมวดนี้'
                : 'ไม่พบเรื่องราวที่ตรงกับคำค้นหา'}
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-semibold text-white"
          >
            <Plus className="w-4 h-4" />
            <span>สร้างโลกเรื่องแรกของคุณ</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredWorlds.map((world) => {
            const backdrop = resolveSceneBackdrop(world.coverKey, world, world.location);
            const isPlaying = world.id === activeWorldId;
            const isFav = favSet.has(world.id);
            const plays = worldPlayCounts[world.id] || 0;
            const proThumb = resolveCharacterAnimePortrait({
              name: world.protagonist.name,
              gender: world.protagonist.gender,
              role: world.protagonist.role,
              appearance: world.protagonist.appearance,
              genre: world.genre,
              explicitUrl: world.protagonist.portraitUrl,
            });
            const compThumb = world.companion
              ? resolveCharacterAnimePortrait({
                  name: world.companion.name,
                  gender: world.companion.gender,
                  role: world.companion.role,
                  appearance: world.companion.appearance,
                  mood: world.companion.initialMood,
                  genre: world.genre,
                  explicitUrl: world.companion.portraitUrl,
                })
              : null;

            const powerSpecCount = world.powerSpecs?.length || world.powerTags?.length || 0;
            const sovereignShort =
              world.sovereignPreset === 'noble_house'
                ? 'ขุนนางเจ้าแคว้น'
                : world.sovereignPreset === 'merchant_founder'
                  ? 'เจ้าสำนักพาณิชย์'
                  : world.sovereignPreset === 'secret_realm'
                    ? 'ผู้สร้างอาณาจักรลับ'
                    : null;

            return (
              <article
                key={world.id}
                className={`rounded-2xl bg-[var(--nl-surface)] border overflow-hidden flex flex-col transition-colors ${
                  isPlaying ? 'border-[var(--nl-accent)]/70' : 'border-white/10 hover:border-white/20'
                }`}
              >
                {/* 16:9 Scene Artwork Header */}
                <div className="relative aspect-video bg-[var(--nl-bg)] overflow-hidden">
                  <img
                    src={backdrop.imagePath}
                    alt={world.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[var(--nl-surface)] via-black/35 to-transparent" />
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(world.id)}
                    aria-label={isFav ? 'นำออกจากรายการโปรด' : 'บันทึกเป็นรายการโปรด'}
                    className={`absolute top-3 right-3 p-2 rounded-lg backdrop-blur-sm border transition-colors ${
                      isFav
                        ? 'bg-rose-500/85 border-rose-300/70 text-white'
                        : 'bg-black/55 border-white/15 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                  <div className="absolute bottom-3 left-4 right-4">
                    <div className="text-[11px] text-slate-300 truncate font-mono tabular-nums">
                      {world.badge || 'ANIME WORLD'}
                      {' · Open-End'}
                      {plays > 0 ? ` · เล่น ${plays} ครั้ง` : ''}
                      {isPlaying ? ' · กำลังเล่นอยู่' : ''}
                    </div>
                    <h2 className="text-base font-semibold text-white leading-snug line-clamp-1 mt-0.5">
                      {world.title}
                    </h2>
                  </div>
                </div>

                {/* Body */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <span className="truncate">{world.genre}</span>
                      {(world.isMature || world.adultProfile?.enabled) && (
                        <span className="text-[10px] font-mono font-semibold text-rose-400 shrink-0">
                          18+
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate font-mono tabular-nums">
                      สเกล: {getWorldScaleLabelThai(world.worldScale)}
                      {powerSpecCount > 0 ? ` · ${powerSpecCount} สายพลัง` : ''}
                      {sovereignShort ? ` · ${sovereignShort}` : ''}
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                      {world.synopsis || world.worldRules}
                    </p>
                    <div className="flex items-center gap-2.5 pt-1">
                      <div className="flex -space-x-2 shrink-0">
                        <img
                          src={proThumb}
                          alt={world.protagonist.name}
                          className="w-7 h-7 rounded-lg object-cover object-top border border-white/25 bg-[#0e1320]"
                        />
                        {compThumb && world.companion && (
                          <img
                            src={compThumb}
                            alt={world.companion.name}
                            className="w-7 h-7 rounded-lg object-cover object-top border border-rose-300/45 bg-[#0e1320]"
                          />
                        )}
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        ตัวเอก: <span className="text-slate-200">{world.protagonist.name}</span>
                        {world.companion ? (
                          <>
                            {' '}
                            · คู่บทบาท: <span className="text-slate-200">{world.companion.name}</span>
                          </>
                        ) : (
                          ' · ฉายเดี่ยว'
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Action Footer */}
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/8">
                    <button
                      type="button"
                      onClick={() => onPlayWorld(world)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>เริ่มเล่น</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onCustomizeWorld(world)}
                        title="ปรับแต่งก่อนเล่น"
                        aria-label={`ปรับแต่ง ${world.title}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                      </button>
                      {onDuplicateWorld && (
                        <button
                          type="button"
                          onClick={() => onDuplicateWorld(world)}
                          title="ทำสำเนาโลกนี้เก็บไว้แก้ไข"
                          aria-label={`ทำสำเนา ${world.title}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-white/5 transition-colors"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleExportStoryCard(world)}
                        title="ส่งออกเป็น Story Card (.json)"
                        aria-label={`ส่งออก ${world.title}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-[#38bdf8] hover:bg-white/5 transition-colors"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      {world.isCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteWorld(world.id)}
                          title="ลบ Story Card"
                          className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-white/5 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
