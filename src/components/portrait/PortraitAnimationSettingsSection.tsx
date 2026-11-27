import React, { useMemo, useRef, useState } from 'react';
import { Layers, Sparkles, Volume2 } from 'lucide-react';
import type { EmotionKey } from '../../types';
import { createShowcaseLayeredManifest } from '../../utils/portraitAnimation/manifestRegistry';
import type {
  PortraitAnimationQuality,
  PortraitAnimationSettings,
  PortraitProfileId,
} from '../../utils/portraitAnimation/types';
import { resolveCharacterAnimePortrait } from '../../utils/voiceTone';
import { LivingPortrait } from './LivingPortrait';

interface PortraitAnimationSettingsSectionProps {
  settings: PortraitAnimationSettings;
  onChange: (next: PortraitAnimationSettings) => void;
}

const PREVIEW_EMOTIONS: Array<{ key: EmotionKey; label: string }> = [
  { key: 'neutral', label: 'ปกติ' },
  { key: 'warm', label: 'ยิ้ม/ดีใจ' },
  { key: 'blush', label: 'เขินอาย' },
  { key: 'shock', label: 'ตกใจ' },
  { key: 'sad', label: 'เศร้า' },
  { key: 'angry', label: 'โกรธ' },
  { key: 'mystery', label: 'สงสัย' },
];

const PREVIEW_PROFILES: Array<{ id: PortraitProfileId; label: string }> = [
  { id: 'calm_reserved', label: 'Calm & Reserved' },
  { id: 'energetic', label: 'Energetic' },
  { id: 'shy', label: 'Shy' },
  { id: 'elegant', label: 'Elegant' },
  { id: 'sleepy', label: 'Sleepy' },
];

export const PortraitAnimationSettingsSection: React.FC<
  PortraitAnimationSettingsSectionProps
> = ({ settings, onChange }) => {
  const [previewMode, setPreviewMode] = useState<'layered' | 'basic'>('layered');
  const [previewEmotion, setPreviewEmotion] = useState<EmotionKey>('neutral');
  const [previewProfile, setPreviewProfile] = useState<PortraitProfileId>('elegant');
  const [previewSpeaking, setPreviewSpeaking] = useState(false);
  const [previewSleeping, setPreviewSleeping] = useState(false);
  const pointerRef = useRef({ x: 0, y: 0, active: false });

  const previewFlatSrc = useMemo(
    () =>
      resolveCharacterAnimePortrait({
        name: 'Elisia',
        gender: 'หญิง',
        role: 'นักเวทผู้เฝ้าหอคอย',
      }),
    [],
  );

  const previewManifest = useMemo(
    () =>
      createShowcaseLayeredManifest({
        characterId: `settings-preview-${previewProfile}`,
        accentHex: '#7c5cff',
        hairHex: '#cbd5e1',
        eyeHex: '#38bdf8',
      }),
    [previewProfile],
  );

  const updateField = <K extends keyof PortraitAnimationSettings>(
    key: K,
    value: PortraitAnimationSettings[K],
  ) => {
    onChange({
      ...settings,
      [key]: value,
    });
  };

  const toggleRows: Array<{
    key: keyof Omit<PortraitAnimationSettings, 'enabled' | 'quality'>;
    label: string;
  }> = [
    { key: 'eyeBlinking', label: 'กะพริบตาธรรมชาติ (Eye Blinking · Layered Rig)' },
    { key: 'hairPhysics', label: 'ฟิสิกส์เส้นผมแยกเลเยอร์ (Hair Physics · Layered Rig)' },
    { key: 'breathing', label: 'จังหวะหายใจและช่วงอก (Breathing)' },
    { key: 'headMovement', label: 'ขยับศีรษะและทรงตัว (Idle Head & Sway)' },
    { key: 'speakingAnimation', label: 'แอนิเมชันปากตอนพูด / พากย์เสียง (Speaking Sync)' },
    { key: 'expressionAnimations', label: 'สีหน้าและอารมณ์ตัวละคร (Expression Transitions)' },
    { key: 'reducedMotion', label: 'โหมดลดการเคลื่อนไหว (Reduced Motion)' },
  ];

  return (
    <div
      data-testid="portrait-animation-settings"
      className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3.5 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
            <Sparkles className="w-3.5 h-3.5 text-[var(--nl-secondary)]" />
            <span>ระบบแอนิเมชันภาพตัวละคร (Living 2D Portrait)</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            ภาพพื้นหลังเรียบใช้ Level 1 (หายใจ/ลอยตัวนุ่มนวลโดยไม่บิดภาพ) · ภาพแยกเลเยอร์ใช้ Level 2 เต็มรูปแบบ
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer shrink-0">
          <span>เปิดใช้งาน</span>
          <input
            type="checkbox"
            aria-label="เปิดใช้งานแอนิเมชันภาพตัวละคร"
            checked={settings.enabled}
            onChange={(e) => updateField('enabled', e.target.checked)}
            className="w-4 h-4 accent-[var(--nl-accent)]"
          />
        </label>
      </div>

      {/* Quality Selector */}
      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="คุณภาพแอนิเมชันตัวละคร">
        {(
          [
            { value: 'off', label: 'ปิด (Static)' },
            { value: 'low', label: 'ประหยัด' },
            { value: 'normal', label: 'มาตรฐาน' },
            { value: 'high', label: 'ละเอียดสูง' },
          ] as Array<{ value: PortraitAnimationQuality; label: string }>
        ).map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => updateField('quality', opt.value)}
            className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
              settings.quality === opt.value
                ? 'bg-[var(--nl-accent)] border-[var(--nl-accent)] text-white'
                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Granular Layer / Controller Toggles */}
      <div className="space-y-2 pt-1 border-t border-white/8">
        {toggleRows.map((row) => (
          <label
            key={row.key}
            className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer"
          >
            <span>{row.label}</span>
            <input
              type="checkbox"
              checked={settings[row.key]}
              onChange={(e) => updateField(row.key, e.target.checked)}
              className="w-4 h-4 accent-[var(--nl-accent)] shrink-0"
            />
          </label>
        ))}
      </div>

      {/* Live Interactive Preview Widget */}
      <div className="pt-2.5 border-t border-white/8 flex flex-col sm:flex-row gap-3 items-start">
        <div
          className="w-28 h-36 rounded-xl overflow-hidden border border-white/15 bg-[#090d16] shrink-0 mx-auto sm:mx-0"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            pointerRef.current.x = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
            pointerRef.current.y = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
            pointerRef.current.active = true;
          }}
          onPointerLeave={() => {
            pointerRef.current.active = false;
          }}
        >
          <LivingPortrait
            characterId={`preview-${previewProfile}`}
            imageSrc={previewFlatSrc}
            alt="ตัวอย่างแอนิเมชันตัวละคร"
            portraitManifest={previewMode === 'layered' ? previewManifest : null}
            profileId={previewProfile}
            emotionKey={previewEmotion}
            isSpeaking={previewSpeaking}
            isSleeping={previewSleeping}
            pointerRef={pointerRef}
            settings={settings}
          />
        </div>

        <div className="flex-1 min-w-0 space-y-2 w-full">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPreviewMode('layered')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer ${
                previewMode === 'layered'
                  ? 'bg-[var(--nl-accent)]/25 border-[var(--nl-accent)] text-white'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              <Layers className="w-3 h-3" />
              <span>Level 2: Layered Rig</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('basic')}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer ${
                previewMode === 'basic'
                  ? 'bg-[var(--nl-accent)]/25 border-[var(--nl-accent)] text-white'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              Level 1: ภาพเดี่ยว
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="ทดสอบอารมณ์ตัวละคร"
              value={previewEmotion}
              onChange={(e) => setPreviewEmotion(e.target.value as EmotionKey)}
              className="rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2 py-1 text-[11px] text-white"
            >
              {PREVIEW_EMOTIONS.map((em) => (
                <option key={em.key} value={em.key}>
                  สีหน้า: {em.label}
                </option>
              ))}
            </select>

            <select
              aria-label="ทดสอบโปรไฟล์บุคลิก"
              value={previewProfile}
              onChange={(e) => setPreviewProfile(e.target.value as PortraitProfileId)}
              className="rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2 py-1 text-[11px] text-white"
            >
              {PREVIEW_PROFILES.map((pr) => (
                <option key={pr.id} value={pr.id}>
                  บุคลิก: {pr.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPreviewSpeaking((s) => !s)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer ${
                previewSpeaking
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              <Volume2 className="w-3 h-3" />
              <span>{previewSpeaking ? 'หยุดพูด' : 'ทดสอบขยับปาก'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewSleeping((s) => !s)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer ${
                previewSleeping
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              {previewSleeping ? 'ตื่นแล้ว' : 'ทดสอบหลับตา'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
