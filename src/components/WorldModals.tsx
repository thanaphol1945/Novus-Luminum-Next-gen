import React, { useState } from 'react';
import { RefreshCw, Sparkles, X, Compass, Users, Landmark, Plus, Trash2, Flame, Globe2, Heart, Crown } from 'lucide-react';
import { GENDER_OPTIONS } from '../data/presets';
import { aiRequestManager, requestAiWorldBuilder } from '../services/api';
import { resolveNormalizedFreeMode } from '../services/ai/requestManager';
import {
  ADULT_AXIS_OPTIONS,
  DEFAULT_ADULT_PROFILE,
  WORLD_SCALE_OPTIONS,
  normalizeAdultProfile,
} from '../utils/adultContent';
import { buildCrossPowerSummary, synthesizeGenreCohesion } from '../utils/genrePowerEncyclopedia';
import { normalizeHaremConfig } from '../utils/haremEngine';
import { SOVEREIGN_STARTING_PRESETS } from '../utils/sovereign/sovereignEngine';
import { resolveSceneBackdrop } from '../utils/storyEngine';
import {
  VOICE_TONE_OPTIONS,
  getPortraitsForGender,
  inferDefaultVoiceTone,
  isPortraitCompatibleWithGender,
  normalizeVoiceToneId,
  resolveCharacterAnimePortrait,
} from '../utils/voiceTone';
import { STARTER_RACE_CATALOG } from '../utils/dynamicRpgEngine';
import { CustomPowerSpecsEditor, syncPowerSpecsWithSelection } from './CustomPowerSpecsEditor';
import type {
  AdultContentProfile,
  AppSettings,
  CustomFactionConfig,
  CustomPowerSpec,
  CustomWorldLocationConfig,
  CustomWorldQuestConfig,
  GenderOption,
  HaremTone,
  SovereignStartingPreset,
  VoiceToneId,
  WorldConfig,
  WorldScale,
} from '../types';

interface CreatorModalProps {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onCreated: (world: WorldConfig, skipDynamicCall: boolean) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const WorldCreatorModal: React.FC<CreatorModalProps> = ({
  open,
  settings,
  onClose,
  onCreated,
  onToast,
}) => {
  const [aiWorldPrompt, setAiWorldPrompt] = useState('');
  const [isBuilding, setIsBuilding] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [hasCompanion, setHasCompanion] = useState(false);

  const [proName, setProName] = useState('');
  const [proRole, setProRole] = useState('');
  const [proGender, setProGender] = useState<GenderOption>('ชาย');
  const [proPortraitUrl, setProPortraitUrl] = useState<string>(() => getPortraitsForGender('ชาย')[0]?.url || '');
  const [proRaceId, setProRaceId] = useState<string>('race-human');
  const [proAppearance, setProAppearance] = useState('');
  const [proVoiceTone, setProVoiceTone] = useState<VoiceToneId | 'auto'>('auto');

  const [compName, setCompName] = useState('');
  const [compGender, setCompGender] = useState<GenderOption>('หญิง');
  const [compPortraitUrl, setCompPortraitUrl] = useState<string>(() => getPortraitsForGender('หญิง')[0]?.url || '');
  const [compRole, setCompRole] = useState('');
  const [compAppearance, setCompAppearance] = useState('');
  const [compPersona, setCompPersona] = useState('');
  const [compVoiceTone, setCompVoiceTone] = useState<VoiceToneId | 'auto'>('auto');

  const [worldTitle, setWorldTitle] = useState('');
  const [genreTags, setGenreTags] = useState<string[]>(['Isekai', 'Dark Fantasy', 'Fantasy', 'Medieval']);
  const [genre, setGenre] = useState('Isekai • Dark Fantasy • Fantasy • Medieval');
  const [worldRules, setWorldRules] = useState('');
  const [worldBoundaries, setWorldBoundaries] = useState('');
  const [worldScale, setWorldScale] = useState<WorldScale>('kingdom');
  const [sovereignPreset, setSovereignPreset] = useState<SovereignStartingPreset>('wanderer');
  const [outerWorldConcept, setOuterWorldConcept] = useState('');
  const [universePrompt, setUniversePrompt] = useState('');
  const [powerTags, setPowerTags] = useState<string[]>([]);
  const [powerSpecs, setPowerSpecs] = useState<CustomPowerSpec[]>([]);
  const [unboundCreativity, setUnboundCreativity] = useState(true);
  const [adultProfile, setAdultProfile] = useState<AdultContentProfile>({ ...DEFAULT_ADULT_PROFILE });
  const [haremEnabled, setHaremEnabled] = useState(false);
  const [haremTone, setHaremTone] = useState<HaremTone>('romantic');
  const [powerSystem, setPowerSystem] = useState('');
  const [location, setLocation] = useState('ลานกว้างใต้แสงจันทร์');
  const [objective, setObjective] = useState('');
  const [opening, setOpening] = useState('');
  const [scenarioTag, setScenarioTag] = useState('');
  const [initSuggestions, setInitSuggestions] = useState<string[]>([]);
  const [initItems, setInitItems] = useState<string[]>([]);
  const [startingLocationPool, setStartingLocationPool] = useState<string[]>([]);
  const [openingHookPool, setOpeningHookPool] = useState<string[]>([]);
  const [aiReady, setAiReady] = useState(false);

  const [showWorldSystems, setShowWorldSystems] = useState(false);
  const [economicSystem, setEconomicSystem] = useState('');
  const [lawSystem, setLawSystem] = useState('');
  const [socialSystem, setSocialSystem] = useState('');
  const [religionAndCulture, setReligionAndCulture] = useState('');
  const [customFactions, setCustomFactions] = useState<CustomFactionConfig[]>([]);
  const [customLocations, setCustomLocations] = useState<CustomWorldLocationConfig[]>([]);
  const [customQuests, setCustomQuests] = useState<CustomWorldQuestConfig[]>([]);
  const [newFactionName, setNewFactionName] = useState('');
  const [newFactionIdeology, setNewFactionIdeology] = useState('');
  const [newLocName, setNewLocName] = useState('');
  const [newLocType, setNewLocType] = useState<CustomWorldLocationConfig['type']>('hub');
  const [newQuestTitle, setNewQuestTitle] = useState('');

  if (!open) return null;

  const resetForm = () => {
    setAiWorldPrompt('');
    setWorldTitle('');
    setGenreTags(['Isekai', 'Dark Fantasy', 'Fantasy', 'Medieval']);
    setGenre('Isekai • Dark Fantasy • Fantasy • Medieval');
    setWorldRules('');
    setWorldBoundaries('');
    setWorldScale('kingdom');
    setSovereignPreset('wanderer');
    setOuterWorldConcept('');
    setUniversePrompt('');
    setPowerTags([]);
    setPowerSpecs([]);
    setUnboundCreativity(true);
    setAdultProfile({ ...DEFAULT_ADULT_PROFILE });
    setHaremEnabled(false);
    setHaremTone('romantic');
    setPowerSystem('');
    setProName('');
    setProRole('');
    setProGender('ชาย');
    setProPortraitUrl(getPortraitsForGender('ชาย')[0]?.url || '');
    setProRaceId('race-human');
    setProAppearance('');
    setProVoiceTone('auto');
    setCompName('');
    setCompGender('หญิง');
    setCompPortraitUrl(getPortraitsForGender('หญิง')[0]?.url || '');
    setCompRole('');
    setCompAppearance('');
    setCompPersona('');
    setCompVoiceTone('auto');
    setLocation('ลานกว้างใต้แสงจันทร์');
    setObjective('');
    setOpening('');
    setScenarioTag('');
    setInitSuggestions([]);
    setInitItems([]);
    setStartingLocationPool([]);
    setOpeningHookPool([]);
    setAiReady(false);
    setShowAdvanced(false);
    setShowWorldSystems(false);
    setEconomicSystem('');
    setLawSystem('');
    setSocialSystem('');
    setReligionAndCulture('');
    setCustomFactions([]);
    setCustomLocations([]);
    setCustomQuests([]);
  };

  const buildDraft = async (): Promise<WorldConfig | null> => {
    const cleanProName = proName.trim();
    if (!cleanProName) {
      onToast('กรุณากรอกชื่อตัวเอกของคุณก่อนครับ', 'error');
      return null;
    }

    setIsBuilding(true);
    try {
      const chosenRace =
        STARTER_RACE_CATALOG.find((r) => r.id === proRaceId)?.name || 'Human (มนุษย์)';
      const effectiveAdultProfile =
        settings.contentFilter === 'sfw'
          ? { ...DEFAULT_ADULT_PROFILE, enabled: false }
          : adultProfile;
      const effectiveHaremConfig = normalizeHaremConfig(
        {
          enabled: haremEnabled,
          progressionMode: hasCompanion ? 'organic_duo' : 'organic_solo',
          castPreference: proGender === 'ชาย' ? 'male_pro_multi_heroine' : 'open_custom',
          tone: settings.contentFilter === 'sfw' && haremTone === 'adult' ? 'romantic' : haremTone,
        },
        haremEnabled,
      );
      const genreText = genreTags.length > 0 ? genreTags.join(' • ') : genre;
      const derivedPowerTags = Array.from(
        new Set([
          ...powerTags,
          ...powerSpecs.map((s) => s.encyclopediaId || s.name).filter(Boolean),
        ]),
      );
      const localParams = {
        promptText: aiWorldPrompt.trim() || `${genreText} ที่มีปริศนาและการตัดสินใจเข้มข้น`,
        proName: cleanProName,
        proGender,
        proPortraitUrl: isPortraitCompatibleWithGender(proPortraitUrl, proGender)
          ? proPortraitUrl
          : undefined,
        proRaceId,
        proRaceName: chosenRace,
        proVoiceTone: proVoiceTone === 'auto' ? undefined : proVoiceTone,
        hasCompanion,
        compName: compName.trim(),
        compGender,
        compPortraitUrl: isPortraitCompatibleWithGender(compPortraitUrl, compGender)
          ? compPortraitUrl
          : undefined,
        compVoiceTone: compVoiceTone === 'auto' ? undefined : compVoiceTone,
        boundaries: worldBoundaries.trim(),
        worldScale,
        outerWorldConcept: outerWorldConcept.trim(),
        powerTags: derivedPowerTags,
        powerSpecs,
        toneTags: genreTags,
        sovereignPreset,
        universePrompt: universePrompt.trim(),
        unboundCreativity,
        adultProfile: effectiveAdultProfile,
        haremConfig: effectiveHaremConfig,
      };
      const exec = await aiRequestManager.execute<WorldConfig>({
        mode: resolveNormalizedFreeMode(settings),
        remoteCall: () =>
          requestAiWorldBuilder({
            ...localParams,
            proVoiceTone,
            compVoiceTone,
            settings,
          }),
      });
      const built = exec.data;

      setWorldTitle(built.title || '');
      setGenre(built.genre || 'Anime Roleplay');
      setWorldRules(built.worldRules || '');
      setWorldBoundaries(built.worldBoundaries || worldBoundaries.trim() || built.worldRules || '');
      if (built.worldScale) setWorldScale(built.worldScale);
      if (built.outerWorldConcept) setOuterWorldConcept(built.outerWorldConcept);
      if (built.universePrompt) setUniversePrompt(built.universePrompt);
      if (Array.isArray(built.powerTags) && built.powerTags.length > 0) setPowerTags(built.powerTags);
      if (Array.isArray(built.startingLocationPool)) setStartingLocationPool(built.startingLocationPool);
      if (Array.isArray(built.openingHookPool)) setOpeningHookPool(built.openingHookPool);
      setPowerSystem(built.powerSystem || '');
      setLocation(built.location || 'ลานกว้างกลางเมือง');
      setObjective(built.initialObjective || '');
      setProAppearance(built.protagonist?.appearance || '');
      if (built.protagonist?.voiceTone && proVoiceTone === 'auto') {
        setProVoiceTone(normalizeVoiceToneId(built.protagonist.voiceTone));
      }

      if (hasCompanion && built.companion) {
        setCompName(built.companion.name || '');
        setCompGender(built.companion.gender || compGender);
        setCompRole(built.companion.role || '');
        setCompAppearance(built.companion.appearance || '');
        setCompPersona(built.companion.personality || '');
        if (built.companion.voiceTone && compVoiceTone === 'auto') {
          setCompVoiceTone(normalizeVoiceToneId(built.companion.voiceTone));
        }
      }

      setOpening(built.openingNarration || '');
      setScenarioTag(built.scenarioTag || 'บทเริ่มต้นแห่งโชคชะตา');
      setInitSuggestions(
        Array.isArray(built.initialSuggestions)
          ? built.initialSuggestions
              .map((s) => (typeof s === 'string' ? s : s.text))
              .filter(Boolean)
          : [],
      );
      setInitItems(
        Array.isArray(built.initialItems) && built.initialItems.length > 0
          ? built.initialItems
          : ['ของติดตัวประจำกาย'],
      );
      setAiReady(true);
      return built;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถสร้างโลกด้วย AI ได้';
      onToast(msg, 'error');
      return null;
    } finally {
      setIsBuilding(false);
    }
  };

  const handlePreviewBuild = async () => {
    const built = await buildDraft();
    if (built) {
      onToast('ออกแบบโลกและตัวละครเรียบร้อยแล้ว กดเข้าเล่นหรือปรับแก้เพิ่มเติมได้ทันที', 'success');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBuilding) return;

    if (!proName.trim()) {
      onToast('กรุณากรอกชื่อตัวเอกของคุณก่อนครับ', 'error');
      return;
    }

    let built: WorldConfig | null = null;
    if (!aiReady || !worldTitle.trim()) {
      built = await buildDraft();
      if (!built) return;
    }

    const finalTitle = (built?.title || worldTitle).trim() || 'โลกอนิเมะใหม่';
    const finalGenre =
      (built?.genre || (genreTags.length > 0 ? genreTags.join(' • ') : genre)).trim() ||
      'Anime Roleplay';
    const finalRules =
      (built?.worldRules || worldRules).trim() || 'ดำเนินเรื่องตามการตัดสินใจของผู้เล่นอย่างอิสระ';
    const finalBoundaries = (built?.worldBoundaries || worldBoundaries || finalRules).trim();
    const resolvedPowerTags = Array.from(
      new Set([
        ...(built?.powerTags && built.powerTags.length > 0 ? built.powerTags : powerTags),
        ...powerSpecs.map((s) => s.encyclopediaId || s.name).filter(Boolean),
      ]),
    );
    const crossSummary = buildCrossPowerSummary(resolvedPowerTags);
    const finalPower =
      (built?.powerSystem || powerSystem).trim() ||
      (powerSpecs.length > 0
        ? powerSpecs.map((s) => s.name).filter(Boolean).join(' + ')
        : resolvedPowerTags.length > 0
          ? `${crossSummary.synergyLabel}: ${crossSummary.synergyConcept}`
          : 'พัฒนาตามการกระทำของผู้เล่น');
    const finalLoc = (built?.location || location).trim() || 'ลานกว้างใต้แสงจันทร์';
    const finalItems =
      built?.initialItems?.length ? built.initialItems : initItems.length ? initItems : ['ของติดตัวประจำกาย'];
    const finalOpening = (built?.openingNarration || opening).trim();
    const finalSuggestions =
      built?.initialSuggestions?.length ? built.initialSuggestions : initSuggestions;

    const resolvedProTone: VoiceToneId =
      proVoiceTone !== 'auto'
        ? proVoiceTone
        : normalizeVoiceToneId(
            built?.protagonist?.voiceTone ||
              inferDefaultVoiceTone({
                gender: proGender,
                role: built?.protagonist?.role,
                personality: built?.protagonist?.persona,
              }),
          );

    const resolvedCompTone: VoiceToneId =
      compVoiceTone !== 'auto'
        ? compVoiceTone
        : normalizeVoiceToneId(
            built?.companion?.voiceTone ||
              inferDefaultVoiceTone({
                gender: compGender,
                role: compRole,
                personality: compPersona,
              }),
          );

    const resolvedProName = proName.trim();
    const resolvedProAppearance = (built?.protagonist?.appearance || proAppearance).trim();
    const resolvedCompName = (built?.companion?.name || compName).trim() || 'คู่บทบาทนิรนาม';
    const resolvedCompGender = compGender || (built?.companion?.gender as GenderOption) || 'หญิง';
    const resolvedCompRole = (built?.companion?.role || compRole).trim() || 'คู่บทบาทหลัก';
    const resolvedCompAppearance = (built?.companion?.appearance || compAppearance).trim();

    const compData = hasCompanion
      ? {
          name: resolvedCompName,
          gender: resolvedCompGender,
          role: resolvedCompRole,
          appearance: resolvedCompAppearance,
          personality:
            (built?.companion?.personality || compPersona).trim() || 'มีเอกลักษณ์และน่าค้นหา',
          initialMood: built?.companion?.initialMood || 'สนใจ',
          voiceTone: resolvedCompTone,
          portraitUrl: resolveCharacterAnimePortrait({
            name: resolvedCompName,
            gender: resolvedCompGender,
            role: resolvedCompRole,
            appearance: resolvedCompAppearance,
            genre: finalGenre,
            explicitUrl: isPortraitCompatibleWithGender(compPortraitUrl, resolvedCompGender)
              ? compPortraitUrl
              : built?.companion?.portraitUrl,
          }),
        }
      : null;

    const resolvedRole =
      proRole.trim() || built?.protagonist?.role || 'ผู้เริ่มต้นเส้นทางอิสระ (พัฒนาตามการกระทำ)';

    const effectiveAdult =
      settings.contentFilter === 'sfw'
        ? { ...DEFAULT_ADULT_PROFILE, enabled: false }
        : normalizeAdultProfile(built?.adultProfile || adultProfile, adultProfile.enabled);

    const finalHaremConfig = normalizeHaremConfig(
      built?.haremConfig || {
        enabled: haremEnabled,
        progressionMode: hasCompanion ? 'organic_duo' : 'organic_solo',
        castPreference: proGender === 'ชาย' ? 'male_pro_multi_heroine' : 'open_custom',
        tone: settings.contentFilter === 'sfw' && haremTone === 'adult' ? 'romantic' : haremTone,
      },
      haremEnabled,
    );

    const finalWorldScale = built?.worldScale || worldScale;
    const finalGenreCohesion = synthesizeGenreCohesion(
      genreTags,
      powerSpecs.length > 0 ? powerSpecs : resolvedPowerTags,
      finalWorldScale,
    );

    const newWorld: WorldConfig = {
      id: `custom-${Date.now()}`,
      title: finalTitle,
      badge: hasCompanion ? 'CUSTOM WORLD' : 'SOLO SANDBOX',
      synopsis: (built?.synopsis || aiWorldPrompt).trim() || finalRules,
      tropeCategory: built?.tropeCategory || 'custom',
      coverKey:
        built?.coverKey ||
        resolveSceneBackdrop(undefined, undefined, `${aiWorldPrompt} ${finalGenre} ${finalLoc}`).key,
      isCustom: true,
      isSandbox: false,
      hasCompanion,
      isMature: effectiveAdult.enabled,
      adultProfile: effectiveAdult,
      haremConfig: finalHaremConfig,
      worldScale: finalWorldScale,
      sovereignPreset,
      outerWorldConcept: (built?.outerWorldConcept || outerWorldConcept).trim() || undefined,
      universePrompt: (built?.universePrompt || universePrompt).trim() || undefined,
      powerTags: resolvedPowerTags,
      powerSpecs: powerSpecs.length > 0 ? powerSpecs : built?.powerSpecs,
      genreCohesion: finalGenreCohesion,
      unboundCreativity,
      startingLocationPool:
        built?.startingLocationPool && built.startingLocationPool.length > 0
          ? built.startingLocationPool
          : startingLocationPool.length > 0
            ? startingLocationPool
            : undefined,
      openingHookPool:
        built?.openingHookPool && built.openingHookPool.length > 0
          ? built.openingHookPool
          : openingHookPool.length > 0
            ? openingHookPool
            : undefined,
      accentHex: effectiveAdult.enabled ? '#e11d48' : '#7c5cff',
      genre: finalGenre,
      toneTags: genreTags,
      worldRules: finalRules,
      worldBoundaries: finalBoundaries,
      powerSystem: finalPower,
      location: finalLoc,
      initialObjective:
        (built?.initialObjective || objective).trim() ||
        (customQuests[0]?.title ? customQuests[0].title : 'ใช้ชีวิตและเลือกเส้นทางของคุณในโลกนี้อย่างอิสระ'),
      initialItems: finalItems,
      scenarioTag: built?.scenarioTag || scenarioTag || 'ฉากเปิดเฉพาะรอบนี้',
      economicSystem: economicSystem.trim() || undefined,
      lawSystem: lawSystem.trim() || undefined,
      socialSystem: socialSystem.trim() || undefined,
      religionAndCulture: religionAndCulture.trim() || undefined,
      customFactions: customFactions.length > 0 ? customFactions : undefined,
      customLocations: customLocations.length > 0 ? customLocations : undefined,
      customQuests: customQuests.length > 0 ? customQuests : undefined,
      protagonist: {
        name: resolvedProName,
        gender: proGender,
        raceId: proRaceId,
        raceName:
          STARTER_RACE_CATALOG.find((r) => r.id === proRaceId)?.name || 'Human (มนุษย์)',
        role: resolvedRole,
        appearance: resolvedProAppearance,
        persona: 'รอการก่อตัวจากการตัดสินใจของคุณในเรื่อง',
        voiceTone: resolvedProTone,
        portraitUrl: resolveCharacterAnimePortrait({
          name: resolvedProName,
          gender: proGender,
          role: resolvedRole,
          appearance: resolvedProAppearance,
          genre: finalGenre,
          explicitUrl: isPortraitCompatibleWithGender(proPortraitUrl, proGender)
            ? proPortraitUrl
            : built?.protagonist?.portraitUrl,
        }),
      },
      companion: compData,
      openingNarration: finalOpening,
      initialSuggestions: finalSuggestions,
    };

    resetForm();
    onClose();
    onCreated(newWorld, Boolean(finalOpening));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[var(--nl-surface)] border border-white/12 rounded-2xl max-w-2xl w-full p-6 shadow-2xl my-auto max-h-[92vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#38bdf8]" />
              <span>สร้างโลก & ตัวละครด้วย AI</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              กำหนดเพียงชื่อ เพศ และไอเดียโลก — ระบบจะออกแบบรายละเอียดและสุ่มฉากเปิดใหม่ทุกครั้งที่เริ่มเล่น
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Step 1: Protagonist */}
          <div className="space-y-3 pb-4 border-b border-white/8">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#38bdf8]">1. ตัวตนของตัวเอก</span>
              <span className="text-xs text-slate-500">รูปลักษณ์และสายพลังจะถูกสร้างให้เข้ากับโลก</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">ชื่อตัวเอก *</label>
                <input
                  type="text"
                  required
                  value={proName}
                  onChange={(e) => setProName(e.target.value)}
                  placeholder="เช่น เร็น, ยูกิ, อารอน..."
                  className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[var(--nl-accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">เพศตัวเอก *</label>
                <div className="grid grid-cols-3 gap-2">
                  {GENDER_OPTIONS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        setProGender(g);
                        if (!isPortraitCompatibleWithGender(proPortraitUrl, g)) {
                          setProPortraitUrl(getPortraitsForGender(g)[0]?.url || '');
                        }
                      }}
                      className={`py-2.5 rounded-xl text-xs font-medium border transition-colors ${
                        proGender === g
                          ? 'bg-[var(--nl-accent)] text-white border-[var(--nl-accent)]'
                          : 'bg-[var(--nl-bg)] text-slate-300 border-white/12 hover:border-white/25'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs text-slate-300">
                  Portrait ตัวเอก (ล็อกตรงกับเพศ: {proGender})
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {getPortraitsForGender(proGender).slice(0, 7).map((item) => {
                    const active = proPortraitUrl === item.url;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={item.label}
                        onClick={() => setProPortraitUrl(item.url)}
                        className={`w-11 h-11 rounded-xl overflow-hidden border transition-all shrink-0 ${
                          active
                            ? 'border-[var(--nl-secondary)] ring-2 ring-[var(--nl-secondary)]/40'
                            : 'border-white/15 opacity-80 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={item.url}
                          alt={item.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-300 mb-1.5">
                  อาชีพ / บทบาทเริ่มต้น (จะเป็นอะไรก็ได้ ไม่จำเป็นต้องเป็นผู้กล้า)
                </label>
                <input
                  type="text"
                  value={proRole}
                  onChange={(e) => setProRole(e.target.value)}
                  placeholder="เช่น พ่อค้าเร่, บัณฑิต, ช่างตีเหล็ก, ขุนนางตกอับ, ชาวบ้านธรรมดา..."
                  className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-[var(--nl-accent)] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-300 mb-1.5">
                  เผ่าพันธุ์ตัวเอก (Race) · เผ่าพันธุ์อื่นๆ จะปลดล็อกเพิ่มระหว่างเล่น
                </label>
                <select
                  value={proRaceId}
                  onChange={(e) => setProRaceId(e.target.value)}
                  aria-label="เผ่าพันธุ์ตัวเอก"
                  className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3.5 py-2.5 text-xs text-white"
                >
                  {STARTER_RACE_CATALOG.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} — {r.racialBonuses}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  นิสัยและบุคลิกของตัวเอกจะไม่ถูกกำหนดตายตัว แต่จะค่อยๆ ก่อตัวขึ้นตามการตัดสินใจของคุณในเรื่อง
                </p>
              </div>
            </div>
          </div>

          {/* Step 2: Companion */}
          <div className="space-y-3 pb-4 border-b border-white/8">
            <div className="text-xs font-medium text-rose-300">2. คู่บทบาทเริ่มต้น (เลือกได้)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setHasCompanion(false)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  !hasCompanion
                    ? 'bg-[#38bdf8]/12 border-[#38bdf8]/60 text-white'
                    : 'bg-[var(--nl-bg)] border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-[#38bdf8]" />
                  <span>ฉายเดี่ยว (Solo Journey)</span>
                </div>
                <div className="text-xs opacity-75 mt-1">เริ่มเรื่องคนเดียว ค่อยพบตัวละครใหม่ตามเนื้อเรื่อง</div>
              </button>
              <button
                type="button"
                onClick={() => setHasCompanion(true)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  hasCompanion
                    ? 'bg-rose-500/15 border-rose-400/60 text-white'
                    : 'bg-[var(--nl-bg)] border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-rose-300" />
                  <span>มีคู่บทบาทเริ่มต้น</span>
                </div>
                <div className="text-xs opacity-75 mt-1">สร้างคู่หูเริ่มต้น (กำหนดชื่อและเพศเพิ่มได้)</div>
              </button>
            </div>

            {hasCompanion && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">ชื่อคู่บทบาท (เว้นว่างให้ AI ตั้งให้)</label>
                  <input
                    type="text"
                    value={compName}
                    onChange={(e) => setCompName(e.target.value)}
                    placeholder="เว้นว่าง = ให้ AI คิดชื่อให้"
                    className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-rose-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">เพศคู่บทบาท</label>
                  <div className="grid grid-cols-3 gap-2">
                    {GENDER_OPTIONS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => {
                          setCompGender(g);
                          if (!isPortraitCompatibleWithGender(compPortraitUrl, g)) {
                            setCompPortraitUrl(getPortraitsForGender(g)[0]?.url || '');
                          }
                        }}
                        className={`py-2.5 rounded-xl text-xs font-medium border transition-colors ${
                          compGender === g
                            ? 'bg-rose-500 text-white border-rose-500'
                            : 'bg-[var(--nl-bg)] text-slate-300 border-white/12 hover:border-white/25'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs text-slate-300">
                    Portrait คู่บทบาท (ล็อกตรงกับเพศ: {compGender})
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {getPortraitsForGender(compGender).slice(0, 7).map((item) => {
                      const active = compPortraitUrl === item.url;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          title={item.label}
                          onClick={() => setCompPortraitUrl(item.url)}
                          className={`w-11 h-11 rounded-xl overflow-hidden border transition-all shrink-0 ${
                            active
                              ? 'border-rose-400 ring-2 ring-rose-400/40'
                              : 'border-white/15 opacity-80 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={item.url}
                            alt={item.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-300 mb-1.5">
                    โทนเสียงพูดคู่บทบาท (Voice Tone)
                  </label>
                  <select
                    value={compVoiceTone}
                    onChange={(e) => setCompVoiceTone(e.target.value as VoiceToneId | 'auto')}
                    aria-label="โทนเสียงคู่บทบาท"
                    className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3.5 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  >
                    <option value="auto">อัตโนมัติ (ให้ AI เลือกให้เข้ากับนิสัย)</option>
                    {VOICE_TONE_OPTIONS.map((tone) => (
                      <option key={tone.id} value={tone.id}>
                        {tone.label} — {tone.description}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Step 3: World Concept */}
          <div className="space-y-3">
            <div className="text-xs font-medium text-violet-300">
              3. ไอเดียโลก สเกลจักรวาล ระบบพลัง และความอิสระ
            </div>
            <textarea
              rows={3}
              value={aiWorldPrompt}
              onChange={(e) => {
                setAiWorldPrompt(e.target.value);
                setAiReady(false);
              }}
              placeholder="บอกไอเดียโลกที่อยากเล่น เช่น 'โลกแฟนตาซีที่ดวงอาทิตย์ดับไป 100 ปี เมืองทั้งหมดอยู่บนรถไฟยักษ์ที่วิ่งฝ่าหิมะและอสูรเงา'..."
              className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#38bdf8] focus:outline-none"
            />

            <CustomPowerSpecsEditor
              selectedGenres={genreTags}
              selectedPowers={powerTags}
              powerSpecs={powerSpecs}
              worldScale={worldScale}
              disabled={isBuilding}
              defaultCollapsedEncyclopedia
              onToggleGenre={(genreId) => {
                setGenreTags((prev) => {
                  const next = prev.includes(genreId)
                    ? prev.filter((g) => g !== genreId)
                    : [...prev, genreId];
                  if (next.length > 0) setGenre(next.join(' • '));
                  return next;
                });
                setAiReady(false);
              }}
              onTogglePower={(powerId) => {
                setPowerTags((prev) => {
                  const nextPowers = prev.includes(powerId)
                    ? prev.filter((t) => t !== powerId)
                    : [...prev, powerId];
                  setPowerSpecs((curr) => syncPowerSpecsWithSelection(curr, nextPowers));
                  return nextPowers;
                });
                setAiReady(false);
              }}
              onSetGenres={(genres) => {
                setGenreTags(genres);
                if (genres.length > 0) setGenre(genres.join(' • '));
                setAiReady(false);
              }}
              onSetPowers={(powers) => {
                setPowerTags(powers);
                setPowerSpecs((curr) => syncPowerSpecsWithSelection(curr, powers));
                setAiReady(false);
              }}
              onChangePowerSpecs={(nextSpecs) => {
                setPowerSpecs(nextSpecs);
                setPowerTags(
                  Array.from(
                    new Set(nextSpecs.map((s) => s.encyclopediaId || s.name).filter(Boolean)),
                  ),
                );
                setAiReady(false);
              }}
            />

            {/* World Scale, Sovereign Starting Posture & Outer-World */}
            <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-3">
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-sky-300 flex items-center gap-1.5">
                  <Globe2 className="w-3.5 h-3.5" />
                  <span>ขนาดจักรวาลของโลกนี้ (World Scale)</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {WORLD_SCALE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.description}
                      onClick={() => {
                        setWorldScale(opt.id);
                        setAiReady(false);
                      }}
                      className={`px-2 py-1.5 rounded-lg text-[11px] border transition-colors ${
                        worldScale === opt.id
                          ? 'bg-sky-500/20 border-sky-400 text-sky-100 font-medium'
                          : 'bg-[var(--nl-surface)] border-white/10 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-white/8">
                <div className="text-xs font-medium text-amber-200 flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-amber-300" />
                  <span>สถานะอำนาจ &amp; ฐานอาณาจักรตั้งต้น (Sovereign Starting Posture)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {SOVEREIGN_STARTING_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.description}
                      onClick={() => {
                        setSovereignPreset(preset.id);
                        setAiReady(false);
                      }}
                      className={`p-2 rounded-lg border text-left transition-colors ${
                        sovereignPreset === preset.id
                          ? 'bg-amber-500/20 border-amber-400 text-white'
                          : 'bg-[var(--nl-surface)] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="text-[11px] font-semibold">{preset.shortLabel}</div>
                      <div className="text-[10px] text-slate-400">{preset.sovereignRank}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  สิ่งที่อยู่นอกโลก / นอกจักรวาล (ระบุหรือเว้นให้ AI ออกแบบ)
                </label>
                <input
                  type="text"
                  value={outerWorldConcept}
                  onChange={(e) => {
                    setOuterWorldConcept(e.target.value);
                    setAiReady(false);
                  }}
                  placeholder="เช่น ดาวรกร้างนอกวงโคจร, เทพภายนอก, อาณาจักรต่างมิติเหนือรอยแยก..."
                  className="w-full rounded-xl bg-[var(--nl-surface)] border border-white/12 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            {/* Organic Multi-Heroine Harem Config */}
            <div className="rounded-xl bg-[var(--nl-bg)] border border-pink-400/25 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-pink-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={haremEnabled}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setHaremEnabled(checked);
                      if (checked && proGender !== 'ชาย' && !proName.trim()) {
                        setProGender('ชาย');
                      }
                      setAiReady(false);
                    }}
                    className="w-4 h-4 accent-pink-500"
                  />
                  <Heart className="w-3.5 h-3.5 text-pink-400" />
                  <span>เปิดระบบฮาเร็ม (เริ่มฉายเดี่ยว/คู่เดียว แล้วค่อยสะสมคู่บทบาทหญิงระหว่างเรื่อง)</span>
                </label>
                {haremEnabled && (
                  <select
                    value={haremTone}
                    onChange={(e) => setHaremTone(e.target.value as HaremTone)}
                    aria-label="โทนฮาเร็ม"
                    className="rounded-lg bg-[var(--nl-surface)] border border-pink-400/35 px-2.5 py-1 text-[11px] text-pink-100"
                  >
                    <option value="romantic">โทน: โรแมนติกอนิเมะ</option>
                    <option value="dramatic">โทน: ดราม่า & หึงหวง</option>
                    {settings.contentFilter !== 'sfw' && (
                      <option value="adult">โทน: ผู้ใหญ่ 18+ เร่าร้อน</option>
                    )}
                  </select>
                )}
              </div>
              {haremEnabled && (
                <p className="text-[11px] text-slate-400">
                  แนะนำเริ่มแบบฉายเดี่ยวหรือคู่เดียวแล้วค่อยพบนางเอกหลากบุคลิก (ซึนเดเระ คูลเดเระ พี่สาว คุณหนู ฯลฯ) ระหว่างเล่น — ปรับเพศตัวเอกได้อิสระ
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--nl-bg)] border border-violet-400/25 cursor-pointer">
                <div>
                  <div className="text-xs font-medium text-violet-200">
                    เปิดเสรีไร้กรอบ (Unbound Creativity)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    อนุญาตให้โลกขยายสเกล พลัง และปมเหตุการณ์เกินขอบเขตเดิมได้ตามจินตนาการ
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={unboundCreativity}
                  onChange={(e) => setUnboundCreativity(e.target.checked)}
                  className="w-4 h-4 accent-[#a855f7]"
                />
              </label>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  แนวทางเสริม / สิ่งที่อยากให้ยึดถือ (ไม่บังคับ)
                </label>
                <input
                  type="text"
                  value={worldBoundaries}
                  onChange={(e) => setWorldBoundaries(e.target.value)}
                  placeholder="เช่น คุมโทนดาร์กแฟนตาซีหม่นลึก หรือผสมอาวุธสมัยใหม่ได้..."
                  className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#38bdf8] focus:outline-none"
                />
              </div>
            </div>

            {settings.contentFilter !== 'sfw' && (
              <div className="rounded-xl bg-[var(--nl-bg)] border border-rose-500/30 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-rose-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={adultProfile.enabled}
                      onChange={(e) =>
                        setAdultProfile((prev) => ({ ...prev, enabled: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#e11d48]"
                    />
                    <Flame className="w-3.5 h-3.5 text-rose-400" />
                    <span>ตั้งค่าโลกนี้เป็น Adult Mode 18+ (Seinen / Dark Fantasy)</span>
                  </label>
                  {adultProfile.enabled && (
                    <select
                      value={adultProfile.intensity}
                      onChange={(e) =>
                        setAdultProfile((prev) => ({
                          ...prev,
                          intensity: e.target.value as AdultContentProfile['intensity'],
                        }))
                      }
                      aria-label="ความเข้มข้น 18+"
                      className="rounded-lg bg-[var(--nl-surface)] border border-rose-400/35 px-2 py-1 text-[11px] text-rose-100"
                    >
                      <option value="balanced">สมดุลผู้ใหญ่</option>
                      <option value="intense">เข้มข้น 18+</option>
                      <option value="extreme">ดิบสูงสุด (Extreme)</option>
                    </select>
                  )}
                </div>

                {adultProfile.enabled && (
                  <div className="flex flex-wrap gap-1.5">
                    {ADULT_AXIS_OPTIONS.map((axis) => {
                      const active = adultProfile[axis.key];
                      return (
                        <button
                          key={axis.key}
                          type="button"
                          title={axis.description}
                          onClick={() =>
                            setAdultProfile((prev) => ({
                              ...prev,
                              [axis.key]: !prev[axis.key],
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                            active
                              ? 'bg-rose-500/20 border-rose-400 text-rose-100 font-medium'
                              : 'bg-[var(--nl-surface)] border-white/10 text-slate-400'
                          }`}
                        >
                          {active ? '✓ ' : ''}
                          {axis.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowWorldSystems((v) => !v)}
              className="w-full py-2 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/12 text-xs font-medium text-slate-200 inline-flex items-center justify-between transition-colors"
            >
              <span className="inline-flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5 text-amber-300" />
                <span>ออกแบบระบบโลก อารยธรรม ฝ่ายอำนาจ & สถานที่เอง (World Systems)</span>
              </span>
              <span className="text-[11px] text-slate-400">
                {showWorldSystems ? 'ซ่อน' : 'เปิดกำหนดเอง'}
              </span>
            </button>

            {showWorldSystems && (
              <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={economicSystem}
                    onChange={(e) => setEconomicSystem(e.target.value)}
                    placeholder="ระบบเศรษฐกิจ (เช่น สมาคมค้าเสรี, กึ่งผูกขาด)"
                    className="rounded-lg bg-[var(--nl-surface)] border border-white/10 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={lawSystem}
                    onChange={(e) => setLawSystem(e.target.value)}
                    placeholder="ระบบกฎหมาย (เช่น ศาลสภาสูง, กฎอัยการศึก)"
                    className="rounded-lg bg-[var(--nl-surface)] border border-white/10 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={socialSystem}
                    onChange={(e) => setSocialSystem(e.target.value)}
                    placeholder="โครงสร้างสังคม (เช่น ระบบกิลด์และชนชั้น)"
                    className="rounded-lg bg-[var(--nl-surface)] border border-white/10 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={religionAndCulture}
                    onChange={(e) => setReligionAndCulture(e.target.value)}
                    placeholder="ศาสนา/วัฒนธรรม (เช่น ศรัทธาแห่งดวงดาว)"
                    className="rounded-lg bg-[var(--nl-surface)] border border-white/10 px-3 py-2 text-xs text-white"
                  />
                </div>

                {/* Custom Factions */}
                <div className="space-y-1.5 pt-2 border-t border-white/8">
                  <div className="text-[11px] font-medium text-slate-300">
                    ฝ่ายอำนาจ / องค์กรในโลก ({customFactions.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <input
                      type="text"
                      value={newFactionName}
                      onChange={(e) => setNewFactionName(e.target.value)}
                      placeholder="ชื่อฝ่าย (เช่น สภาหอการค้า)"
                      className="flex-1 min-w-[140px] rounded-lg bg-[var(--nl-surface)] border border-white/10 px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={newFactionIdeology}
                      onChange={(e) => setNewFactionIdeology(e.target.value)}
                      placeholder="อุดมการณ์"
                      className="flex-1 min-w-[120px] rounded-lg bg-[var(--nl-surface)] border border-white/10 px-2.5 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newFactionName.trim()) return;
                        setCustomFactions((prev) => [
                          ...prev,
                          {
                            id: `cfac-${Date.now()}`,
                            name: newFactionName.trim(),
                            ideology: newFactionIdeology.trim() || 'ผลประโยชน์และการอยู่รอด',
                            leaderName: `ผู้นำแห่ง ${newFactionName.trim()}`,
                            territory: 'เขตปกครองหลัก',
                          },
                        ]);
                        setNewFactionName('');
                        setNewFactionIdeology('');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-[var(--nl-accent)] px-2.5 py-1.5 text-xs text-white"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      เพิ่มฝ่าย
                    </button>
                  </div>
                  {customFactions.map((fac) => (
                    <div
                      key={fac.id}
                      className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1 text-[11px] text-slate-200"
                    >
                      <span>
                        {fac.name} · {fac.ideology}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomFactions((prev) => prev.filter((f) => f.id !== fac.id))
                        }
                        className="text-slate-400 hover:text-rose-400"
                        aria-label={`ลบฝ่าย ${fac.name}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Custom Locations */}
                <div className="space-y-1.5 pt-2 border-t border-white/8">
                  <div className="text-[11px] font-medium text-slate-300">
                    สถานที่สำคัญเพิ่มเติม ({customLocations.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <input
                      type="text"
                      value={newLocName}
                      onChange={(e) => setNewLocName(e.target.value)}
                      placeholder="ชื่อสถานที่ (เช่น ท่าเรือตะวันตก)"
                      className="flex-1 min-w-[140px] rounded-lg bg-[var(--nl-surface)] border border-white/10 px-2.5 py-1.5 text-xs text-white"
                    />
                    <select
                      value={newLocType}
                      onChange={(e) =>
                        setNewLocType(e.target.value as CustomWorldLocationConfig['type'])
                      }
                      aria-label="ประเภทสถานที่"
                      className="rounded-lg bg-[var(--nl-surface)] border border-white/10 px-2 py-1.5 text-xs text-white"
                    >
                      <option value="hub">เมือง/ศูนย์กลาง</option>
                      <option value="sanctuary">เขตปลอดภัย</option>
                      <option value="mystery">พื้นที่ลึกลับ</option>
                      <option value="danger">เขตอันตราย</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        if (!newLocName.trim()) return;
                        setCustomLocations((prev) => [
                          ...prev,
                          {
                            name: newLocName.trim(),
                            type: newLocType,
                            description: `สถานที่ที่ผู้สร้างกำหนดไว้ในโลก`,
                          },
                        ]);
                        setNewLocName('');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-[var(--nl-accent)] px-2.5 py-1.5 text-xs text-white"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      เพิ่มสถานที่
                    </button>
                  </div>
                  {customLocations.map((loc, idx) => (
                    <div
                      key={`${loc.name}-${idx}`}
                      className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1 text-[11px] text-slate-200"
                    >
                      <span>
                        {loc.name} ({loc.type})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomLocations((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-slate-400 hover:text-rose-400"
                        aria-label={`ลบสถานที่ ${loc.name}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Custom Quests */}
                <div className="space-y-1.5 pt-2 border-t border-white/8">
                  <div className="text-[11px] font-medium text-slate-300">
                    เควสตั้งต้นที่ออกแบบเอง ({customQuests.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <input
                      type="text"
                      value={newQuestTitle}
                      onChange={(e) => setNewQuestTitle(e.target.value)}
                      placeholder="ชื่อเควส (เช่น ส่งสินค้าลับข้ามชายแดน)"
                      className="flex-1 min-w-[160px] rounded-lg bg-[var(--nl-surface)] border border-white/10 px-2.5 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newQuestTitle.trim()) return;
                        setCustomQuests((prev) => [
                          ...prev,
                          {
                            title: newQuestTitle.trim(),
                            description: `เควสตั้งต้นของผู้สร้างโลก`,
                            category: 'personal',
                          },
                        ]);
                        setNewQuestTitle('');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-[var(--nl-accent)] px-2.5 py-1.5 text-xs text-white"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      เพิ่มเควส
                    </button>
                  </div>
                  {customQuests.map((q, idx) => (
                    <div
                      key={`${q.title}-${idx}`}
                      className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1 text-[11px] text-slate-200"
                    >
                      <span>{q.title}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomQuests((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-slate-400 hover:text-rose-400"
                        aria-label={`ลบเควส ${q.title}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={isBuilding}
              onClick={handlePreviewBuild}
              className="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-[#38bdf8]/40 text-[#38bdf8] text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${isBuilding ? 'animate-spin' : ''}`} />
              <span>{isBuilding ? 'กำลังออกแบบโลกและตัวละคร...' : 'สร้างพรีวิวโลก & ตัวละครก่อน'}</span>
            </button>
          </div>

          {aiReady && (
            <div className="rounded-xl bg-[var(--nl-bg)] border border-emerald-500/35 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-emerald-300">ออกแบบโลกเรียบร้อยแล้ว</span>
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="text-xs text-[#38bdf8] hover:underline"
                >
                  {showAdvanced ? 'ซ่อนช่องแก้ไขละเอียด' : 'แก้ไขรายละเอียดเอง'}
                </button>
              </div>
              <div className="text-sm font-semibold text-white">
                {worldTitle} <span className="text-xs font-normal text-slate-400">· {genre}</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{worldRules}</p>
              <div className="text-xs text-slate-400 space-y-1 pt-2 border-t border-white/10">
                <div>
                  <span className="text-[#38bdf8]">รูปลักษณ์ตัวเอก:</span> {proAppearance || 'ตามเนื้อเรื่อง'}
                </div>
                <div>
                  <span className="text-amber-300">ระบบพลัง:</span> {powerSystem || 'พัฒนาตามการกระทำ'}
                </div>
                {hasCompanion && (
                  <div>
                    <span className="text-rose-300">คู่บทบาท:</span> {compName} ({compGender}) · {compRole}
                  </div>
                )}
              </div>
            </div>
          )}

          {showAdvanced && (
            <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-2.5">
              <div className="text-xs text-slate-400">ปรับแก้รายละเอียดเพิ่มเติม</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={worldTitle}
                  onChange={(e) => setWorldTitle(e.target.value)}
                  placeholder="ชื่อโลก"
                  className="rounded-lg bg-[var(--nl-surface)] border border-white/10 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  placeholder="แนวเรื่อง"
                  className="rounded-lg bg-[var(--nl-surface)] border border-white/10 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={powerSystem}
                  onChange={(e) => setPowerSystem(e.target.value)}
                  placeholder="ระบบพลัง"
                  className="rounded-lg bg-[var(--nl-surface)] border border-white/10 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={proAppearance}
                  onChange={(e) => setProAppearance(e.target.value)}
                  placeholder="รูปลักษณ์ตัวเอก"
                  className="rounded-lg bg-[var(--nl-surface)] border border-white/10 px-3 py-2 text-xs text-white"
                />
                <select
                  value={proVoiceTone}
                  onChange={(e) => setProVoiceTone(e.target.value as VoiceToneId | 'auto')}
                  aria-label="โทนเสียงตัวเอก"
                  className="sm:col-span-2 rounded-lg bg-[var(--nl-surface)] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  <option value="auto">โทนเสียงตัวเอก: อัตโนมัติ (ให้ AI ออกแบบ)</option>
                  {VOICE_TONE_OPTIONS.map((tone) => (
                    <option key={tone.id} value={tone.id}>
                      โทนเสียงตัวเอก: {tone.label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={worldRules}
                onChange={(e) => setWorldRules(e.target.value)}
                placeholder="กฎของโลก"
                className="w-full rounded-lg bg-[var(--nl-surface)] border border-white/10 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="สถานที่เปิดฉาก"
                className="w-full rounded-lg bg-[var(--nl-surface)] border border-white/10 px-3 py-2 text-xs text-white"
              />
              {hasCompanion && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={compRole}
                    onChange={(e) => setCompRole(e.target.value)}
                    placeholder="บทบาทคู่บทบาท"
                    className="rounded-lg bg-[var(--nl-surface)] border border-white/10 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={compAppearance}
                    onChange={(e) => setCompAppearance(e.target.value)}
                    placeholder="รูปลักษณ์คู่บทบาท"
                    className="rounded-lg bg-[var(--nl-surface)] border border-white/10 px-3 py-2 text-xs text-white"
                  />
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="text-xs text-slate-400 hover:text-slate-200"
            >
              {showAdvanced ? 'ซ่อนตัวเลือกขั้นสูง' : 'ปรับแก้รายละเอียดเอง'}
            </button>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-sm text-slate-300"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isBuilding}
                className="px-5 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-sm font-semibold text-white disabled:opacity-50 transition-colors"
              >
                {isBuilding ? 'กำลังสร้างโลก...' : aiReady ? 'เข้าเล่นโลกนี้' : 'สร้างและเข้าเล่นทันที'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

interface WorldCustomizerModalProps {
  draft: (WorldConfig & { itemsText: string; hasCompanion: boolean }) | null;
  sfwFiltered?: boolean;
  onChange: React.Dispatch<
    React.SetStateAction<(WorldConfig & { itemsText: string; hasCompanion: boolean }) | null>
  >;
  saveAsCopy: boolean;
  onToggleSaveAsCopy: (val: boolean) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const WorldCustomizerModal: React.FC<WorldCustomizerModalProps> = ({
  draft,
  sfwFiltered = false,
  onChange,
  saveAsCopy,
  onToggleSaveAsCopy,
  onClose,
  onSubmit,
}) => {
  if (!draft) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[var(--nl-surface)] border border-white/12 rounded-2xl max-w-2xl w-full p-6 shadow-2xl my-auto max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-white">
              ปรับแต่งก่อนเริ่มรอบใหม่: {draft.title}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              ทุกครั้งที่กดเริ่มเล่น ระบบจะสุ่มสถานการณ์และบทสนทนาเปิดฉากใหม่ภายใต้ขอบเขตโลกนี้
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">ชื่อตัวเอก</label>
              <input
                type="text"
                required
                value={draft.protagonist.name}
                onChange={(e) =>
                  onChange((p) =>
                    p ? { ...p, protagonist: { ...p.protagonist, name: e.target.value } } : p,
                  )
                }
                placeholder="ชื่อตัวเอก"
                className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">เพศตัวเอก</label>
              <div className="grid grid-cols-3 gap-2">
                {GENDER_OPTIONS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() =>
                      onChange((p) => {
                        if (!p) return p;
                        const nextUrl = isPortraitCompatibleWithGender(p.protagonist.portraitUrl, g)
                          ? p.protagonist.portraitUrl
                          : resolveCharacterAnimePortrait({
                              name: p.protagonist.name,
                              gender: g,
                              role: p.protagonist.role,
                              appearance: p.protagonist.appearance,
                              genre: p.genre,
                            });
                        return {
                          ...p,
                          protagonist: { ...p.protagonist, gender: g, portraitUrl: nextUrl },
                        };
                      })
                    }
                    className={`py-2.5 rounded-xl text-xs font-medium border ${
                      (draft.protagonist.gender || 'ชาย') === g
                        ? 'bg-[var(--nl-accent)] text-white border-[var(--nl-accent)]'
                        : 'bg-[var(--nl-bg)] text-slate-300 border-white/12'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs text-slate-300">
                Portrait ตัวเอก (ล็อกตรงกับเพศ: {draft.protagonist.gender || 'ชาย'})
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {getPortraitsForGender(draft.protagonist.gender || 'ชาย').slice(0, 7).map((item) => {
                  const active = draft.protagonist.portraitUrl === item.url;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={item.label}
                      onClick={() =>
                        onChange((p) =>
                          p
                            ? {
                                ...p,
                                protagonist: { ...p.protagonist, portraitUrl: item.url },
                              }
                            : p,
                        )
                      }
                      className={`w-11 h-11 rounded-xl overflow-hidden border transition-all shrink-0 ${
                        active
                          ? 'border-[var(--nl-secondary)] ring-2 ring-[var(--nl-secondary)]/40'
                          : 'border-white/15 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={item.url}
                        alt={item.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">เผ่าพันธุ์ตัวเอก (Race)</label>
              <select
                value={draft.protagonist.raceId || 'race-human'}
                onChange={(e) => {
                  const chosen = STARTER_RACE_CATALOG.find((r) => r.id === e.target.value);
                  onChange((p) =>
                    p
                      ? {
                          ...p,
                          protagonist: {
                            ...p.protagonist,
                            raceId: e.target.value,
                            raceName: chosen?.name || 'Human (มนุษย์)',
                          },
                        }
                      : p,
                  );
                }}
                aria-label="เผ่าพันธุ์ตัวเอก"
                className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3.5 py-2 text-xs text-white"
              >
                {STARTER_RACE_CATALOG.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">โทนเสียงตัวเอก (Voice Tone)</label>
              <select
                value={draft.protagonist.voiceTone || 'neutral'}
                onChange={(e) =>
                  onChange((p) =>
                    p
                      ? {
                          ...p,
                          protagonist: {
                            ...p.protagonist,
                            voiceTone: e.target.value as VoiceToneId,
                          },
                        }
                      : p,
                  )
                }
                aria-label="ปรับแต่งโทนเสียงตัวเอก"
                className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3.5 py-2 text-xs text-white"
              >
                {VOICE_TONE_OPTIONS.map((tone) => (
                  <option key={tone.id} value={tone.id}>
                    {tone.label} — {tone.description}
                  </option>
                ))}
              </select>
            </div>
            <p className="sm:col-span-2 text-[11px] text-slate-400">
              ลักษณะนิสัยของตัวเอกจะค่อยๆ บันทึกและพัฒนาแบบ Dynamic จากสิ่งที่คุณตัดสินใจทำในแชท
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={draft.title}
              onChange={(e) => onChange((p) => (p ? { ...p, title: e.target.value } : p))}
              className="rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3.5 py-2.5 text-sm text-white"
              placeholder="ชื่อโลก"
            />
            <input
              type="text"
              value={draft.location}
              onChange={(e) => onChange((p) => (p ? { ...p, location: e.target.value } : p))}
              className="rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3.5 py-2.5 text-sm text-white"
              placeholder="สถานที่หลักอ้างอิง"
            />
          </div>

          <textarea
            rows={2}
            value={draft.worldBoundaries || ''}
            onChange={(e) => onChange((p) => (p ? { ...p, worldBoundaries: e.target.value } : p))}
            className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3.5 py-2.5 text-sm text-white"
            placeholder="ขอบเขตและกฎเหล็กของโลกนี้"
          />

          <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-sky-300 mb-1">สเกลของโลก (World Scale)</label>
                <select
                  value={draft.worldScale || 'kingdom'}
                  onChange={(e) =>
                    onChange((p) =>
                      p ? { ...p, worldScale: e.target.value as WorldScale } : p,
                    )
                  }
                  aria-label="สเกลของโลก"
                  className="w-full rounded-lg bg-[var(--nl-surface)] border border-white/12 px-3 py-2 text-xs text-white"
                >
                  {WORLD_SCALE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.shortLabel} — {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-sky-300 mb-1">
                  สิ่งที่อยู่นอกโลก / นอกจักรวาล
                </label>
                <input
                  type="text"
                  value={draft.outerWorldConcept || ''}
                  onChange={(e) =>
                    onChange((p) => (p ? { ...p, outerWorldConcept: e.target.value } : p))
                  }
                  placeholder="ระบุสิ่งลี้ลับนอกโลก หรือเว้นว่าง..."
                  className="w-full rounded-lg bg-[var(--nl-surface)] border border-white/12 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <textarea
              rows={2}
              value={draft.universePrompt || ''}
              onChange={(e) =>
                onChange((p) => (p ? { ...p, universePrompt: e.target.value } : p))
              }
              placeholder="Universe Lore Prompt เฉพาะตัวของโลกนี้..."
              className="w-full rounded-lg bg-[var(--nl-surface)] border border-white/12 px-3 py-2 text-xs text-white"
            />

            <label className="flex items-center justify-between text-xs text-violet-200 cursor-pointer pt-1">
              <span>เปิดเสรีไร้กรอบ (Unbound Creativity)</span>
              <input
                type="checkbox"
                checked={draft.unboundCreativity !== false}
                onChange={(e) =>
                  onChange((p) => (p ? { ...p, unboundCreativity: e.target.checked } : p))
                }
                className="w-4 h-4 accent-[#a855f7]"
              />
            </label>

            {!sfwFiltered && (
              <div className="pt-2 border-t border-white/10 space-y-2">
                <label className="flex items-center justify-between text-xs text-rose-200 cursor-pointer">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Flame className="w-3.5 h-3.5 text-rose-400" />
                    <span>เปิดโหมดผู้ใหญ่ 18+ (Dark Fantasy / ล่อแหลม / ความรุนแรง)</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.adultProfile?.enabled ?? draft.isMature)}
                    onChange={(e) =>
                      onChange((p) => {
                        if (!p) return p;
                        const nextProfile = normalizeAdultProfile(p.adultProfile, e.target.checked);
                        nextProfile.enabled = e.target.checked;
                        return { ...p, isMature: e.target.checked, adultProfile: nextProfile };
                      })
                    }
                    className="w-4 h-4 accent-[#e11d48]"
                  />
                </label>

                {(draft.adultProfile?.enabled ?? draft.isMature) && (
                  <div className="flex flex-wrap gap-1.5">
                    {ADULT_AXIS_OPTIONS.map((axis) => {
                      const prof = normalizeAdultProfile(draft.adultProfile, true);
                      const active = prof[axis.key];
                      return (
                        <button
                          key={axis.key}
                          type="button"
                          onClick={() =>
                            onChange((p) => {
                              if (!p) return p;
                              const nextProf = normalizeAdultProfile(p.adultProfile, true);
                              nextProf[axis.key] = !nextProf[axis.key];
                              return { ...p, isMature: true, adultProfile: nextProf };
                            })
                          }
                          className={`px-2 py-1 rounded-lg text-[11px] border ${
                            active
                              ? 'bg-rose-500/20 border-rose-400 text-rose-100'
                              : 'bg-[var(--nl-surface)] border-white/10 text-slate-400'
                          }`}
                        >
                          {active ? '✓ ' : ''}
                          {axis.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

            <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-2">
              <div className="text-xs font-medium text-amber-200 flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-amber-300" />
                <span>สถานะอำนาจ &amp; ฐานเศรษฐกิจตั้งต้น (Sovereign Starting Posture)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {SOVEREIGN_STARTING_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.description}
                    onClick={() =>
                      onChange((p) => (p ? { ...p, sovereignPreset: preset.id } : p))
                    }
                    className={`p-2 rounded-lg border text-left transition-colors ${
                      (draft.sovereignPreset || 'wanderer') === preset.id
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-[var(--nl-surface)] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-[11px] font-semibold">{preset.shortLabel}</div>
                    <div className="text-[10px] text-slate-400">{preset.sovereignRank}</div>
                  </button>
                ))}
              </div>
            </div>

            <CustomPowerSpecsEditor
              selectedGenres={draft.toneTags || []}
              selectedPowers={draft.powerTags || []}
              powerSpecs={draft.powerSpecs || []}
              worldScale={draft.worldScale || 'kingdom'}
              defaultCollapsedEncyclopedia
              onToggleGenre={(genreId) =>
                onChange((p) => {
                  if (!p) return p;
                  const current = p.toneTags || [];
                  const next = current.includes(genreId)
                    ? current.filter((t) => t !== genreId)
                    : [...current, genreId];
                  const specs = p.powerSpecs || [];
                  return {
                    ...p,
                    toneTags: next,
                    genre: next.length ? next.join(' • ') : p.genre,
                    genreCohesion: synthesizeGenreCohesion(
                      next,
                      specs.length ? specs : p.powerTags || [],
                      p.worldScale || 'kingdom',
                    ),
                  };
                })
              }
              onTogglePower={(powerId) =>
                onChange((p) => {
                  if (!p) return p;
                  const current = p.powerTags || [];
                  const next = current.includes(powerId)
                    ? current.filter((t) => t !== powerId)
                    : [...current, powerId];
                  const nextSpecs = syncPowerSpecsWithSelection(p.powerSpecs || [], next);
                  const sum = buildCrossPowerSummary(next);
                  return {
                    ...p,
                    powerTags: next,
                    powerSpecs: nextSpecs,
                    powerSystem:
                      next.length > 0 ? `${sum.synergyLabel}: ${sum.synergyConcept}` : p.powerSystem,
                    genreCohesion: synthesizeGenreCohesion(
                      p.toneTags || [],
                      nextSpecs.length ? nextSpecs : next,
                      p.worldScale || 'kingdom',
                    ),
                  };
                })
              }
              onSetGenres={(genres) =>
                onChange((p) => {
                  if (!p) return p;
                  const specs = p.powerSpecs || [];
                  return {
                    ...p,
                    toneTags: genres,
                    genre: genres.length ? genres.join(' • ') : p.genre,
                    genreCohesion: synthesizeGenreCohesion(
                      genres,
                      specs.length ? specs : p.powerTags || [],
                      p.worldScale || 'kingdom',
                    ),
                  };
                })
              }
              onSetPowers={(powers) =>
                onChange((p) => {
                  if (!p) return p;
                  const nextSpecs = syncPowerSpecsWithSelection(p.powerSpecs || [], powers);
                  const sum = buildCrossPowerSummary(powers);
                  return {
                    ...p,
                    powerTags: powers,
                    powerSpecs: nextSpecs,
                    powerSystem:
                      powers.length > 0 ? `${sum.synergyLabel}: ${sum.synergyConcept}` : p.powerSystem,
                    genreCohesion: synthesizeGenreCohesion(
                      p.toneTags || [],
                      nextSpecs.length ? nextSpecs : powers,
                      p.worldScale || 'kingdom',
                    ),
                  };
                })
              }
              onChangePowerSpecs={(nextSpecs) =>
                onChange((p) => {
                  if (!p) return p;
                  const derivedTags = Array.from(
                    new Set(nextSpecs.map((s) => s.encyclopediaId || s.name).filter(Boolean)),
                  );
                  return {
                    ...p,
                    powerSpecs: nextSpecs,
                    powerTags: derivedTags,
                    powerSystem:
                      nextSpecs.length > 0
                        ? nextSpecs.map((s) => s.name).filter(Boolean).join(' + ')
                        : p.powerSystem,
                    genreCohesion: synthesizeGenreCohesion(
                      p.toneTags || [],
                      nextSpecs,
                      p.worldScale || 'kingdom',
                    ),
                  };
                })
              }
            />

            <div className="rounded-xl bg-[var(--nl-bg)] border border-pink-400/25 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-pink-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.haremConfig?.enabled)}
                    onChange={(e) =>
                      onChange((p) => {
                        if (!p) return p;
                        const nextCfg = normalizeHaremConfig(
                          {
                            ...p.haremConfig,
                            enabled: e.target.checked,
                            progressionMode: p.hasCompanion ? 'organic_duo' : 'organic_solo',
                          },
                          e.target.checked,
                        );
                        return { ...p, haremConfig: nextCfg };
                      })
                    }
                    className="w-4 h-4 accent-pink-500"
                  />
                  <Heart className="w-3.5 h-3.5 text-pink-400" />
                  <span>เปิดระบบฮาเร็ม (สะสมคู่บทบาทระหว่างเรื่อง)</span>
                </label>
                {draft.haremConfig?.enabled && (
                  <select
                    value={draft.haremConfig.tone}
                    onChange={(e) =>
                      onChange((p) => {
                        if (!p) return p;
                        return {
                          ...p,
                          haremConfig: normalizeHaremConfig(
                            { ...p.haremConfig, enabled: true, tone: e.target.value as HaremTone },
                            true,
                          ),
                        };
                      })
                    }
                    aria-label="โทนความสัมพันธ์ฮาเร็ม"
                    className="rounded-lg bg-[var(--nl-surface)] border border-pink-400/35 px-2.5 py-1 text-[11px] text-pink-100"
                  >
                    <option value="romantic">โทน: โรแมนติกอนิเมะ</option>
                    <option value="dramatic">โทน: ดราม่า & หึงหวง</option>
                    {!sfwFiltered && <option value="adult">โทน: ผู้ใหญ่ 18+ เร่าร้อน</option>}
                  </select>
                )}
              </div>
            </div>

          <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-3">
            <label className="flex items-center justify-between text-xs text-[#38bdf8] cursor-pointer">
              <span className="font-medium">มีคู่บทบาทเริ่มต้น (ปิดเพื่อเล่นแบบฉายเดี่ยว Solo)</span>
              <input
                type="checkbox"
                checked={draft.hasCompanion}
                onChange={(e) =>
                  onChange((p) => (p ? { ...p, hasCompanion: e.target.checked } : p))
                }
                className="w-4 h-4 accent-[var(--nl-accent)]"
              />
            </label>

            {draft.hasCompanion && draft.companion && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
                <input
                  type="text"
                  value={draft.companion.name}
                  onChange={(e) =>
                    onChange((p) =>
                      p && p.companion
                        ? { ...p, companion: { ...p.companion, name: e.target.value } }
                        : p,
                    )
                  }
                  placeholder="ชื่อคู่บทบาท"
                  className="rounded-xl bg-[var(--nl-surface)] border border-white/12 px-3.5 py-2 text-sm text-white"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  {GENDER_OPTIONS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() =>
                        onChange((p) => {
                          if (!p || !p.companion) return p;
                          const nextUrl = isPortraitCompatibleWithGender(p.companion.portraitUrl, g)
                            ? p.companion.portraitUrl
                            : resolveCharacterAnimePortrait({
                                name: p.companion.name,
                                gender: g,
                                role: p.companion.role,
                                appearance: p.companion.appearance,
                                genre: p.genre,
                              });
                          return {
                            ...p,
                            companion: { ...p.companion, gender: g, portraitUrl: nextUrl },
                          };
                        })
                      }
                      className={`py-2 rounded-xl text-xs font-medium border ${
                        (draft.companion?.gender || 'หญิง') === g
                          ? 'bg-rose-500 text-white border-rose-500'
                          : 'bg-[var(--nl-surface)] text-slate-300 border-white/12'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <div className="text-[11px] text-slate-300">
                    Portrait คู่บทบาท (ล็อกตรงกับเพศ: {draft.companion.gender || 'หญิง'})
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {getPortraitsForGender(draft.companion.gender || 'หญิง').slice(0, 7).map((item) => {
                      const active = draft.companion?.portraitUrl === item.url;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          title={item.label}
                          onClick={() =>
                            onChange((p) =>
                              p && p.companion
                                ? { ...p, companion: { ...p.companion, portraitUrl: item.url } }
                                : p,
                            )
                          }
                          className={`w-10 h-10 rounded-xl overflow-hidden border transition-all shrink-0 ${
                            active
                              ? 'border-rose-400 ring-2 ring-rose-400/40'
                              : 'border-white/15 opacity-80 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={item.url}
                            alt={item.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <select
                  value={draft.companion.voiceTone || 'neutral'}
                  onChange={(e) =>
                    onChange((p) =>
                      p && p.companion
                        ? {
                            ...p,
                            companion: {
                              ...p.companion,
                              voiceTone: e.target.value as VoiceToneId,
                            },
                          }
                        : p,
                    )
                  }
                  aria-label="ปรับแต่งโทนเสียงคู่บทบาท"
                  className="sm:col-span-2 rounded-xl bg-[var(--nl-surface)] border border-white/12 px-3.5 py-2 text-xs text-white"
                >
                  {VOICE_TONE_OPTIONS.map((tone) => (
                    <option key={tone.id} value={tone.id}>
                      โทนเสียงคู่บทบาท: {tone.label} — {tone.description}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-white/10">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={saveAsCopy}
                onChange={(e) => onToggleSaveAsCopy(e.target.checked)}
                className="w-4 h-4 accent-[var(--nl-accent)]"
              />
              <span>บันทึกเก็บไว้ในคลังโลก</span>
            </label>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-sm font-semibold text-white transition-colors"
            >
              สุ่มฉากเปิดใหม่ & เข้าเล่น
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
