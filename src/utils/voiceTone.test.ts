import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARCHETYPE_ANIME_PORTRAITS,
  collectUsedPortraitUrls,
  computeTtsProsody,
  getPortraitCatalogGender,
  getPortraitsForGender,
  getVoiceToneProfile,
  inferDefaultVoiceTone,
  isPortraitCompatibleWithGender,
  isProceduralAnimePortrait,
  normalizeGenderOption,
  normalizeVoiceToneId,
  parseSpeechSegments,
  PRESET_ANIME_PORTRAITS,
  resolveCharacterAnimePortrait,
  resolveUniqueCharacterPortrait,
  synchronizeCharacterIdentity,
} from './voiceTone';
import type { CastMember } from '../types';

test('normalizeVoiceToneId and getVoiceToneProfile normalize aliases cleanly', () => {
  assert.equal(normalizeVoiceToneId('tsundere'), 'tsundere');
  assert.equal(normalizeVoiceToneId('ara-ara'), 'ara_ara');
  assert.equal(normalizeVoiceToneId('ซึนเดเระ'), 'tsundere');
  assert.equal(normalizeVoiceToneId('unknown-style'), 'neutral');
  assert.equal(getVoiceToneProfile('kuudere').shortLabel, 'Kuudere');
  assert.ok(getVoiceToneProfile('genki').aiDirective.includes('Genki'));
});

test('inferDefaultVoiceTone selects fitting anime archetype from character description', () => {
  assert.equal(
    inferDefaultVoiceTone({ role: 'รองประธานสภา', personality: 'ปากแข็ง ซ่อนความห่วงใย', gender: 'หญิง' }),
    'tsundere',
  );
  assert.equal(
    inferDefaultVoiceTone({ role: 'บุตรีดยุก', personality: 'หยิ่งทระนง พูดจาเชือดเฉือน', gender: 'หญิง' }),
    'ojousama',
  );
  assert.equal(
    inferDefaultVoiceTone({ role: 'มิโกะศาลเจ้า', personality: 'สงบเยือกเย็น พูดน้อย', gender: 'หญิง' }),
    'kuudere',
  );
  assert.equal(
    inferDefaultVoiceTone({ role: 'แฮกเกอร์', personality: 'กวนประสาท พูดเร็ว', gender: 'หญิง' }),
    'playful',
  );
});

test('computeTtsProsody modulates pitch and rate safely within Web Speech bounds', () => {
  const genkiShock = computeTtsProsody('genki', 'shock', 1.2);
  assert.ok(genkiShock.pitch > 1.2 && genkiShock.pitch <= 1.75);
  assert.ok(genkiShock.rate > 1.2 && genkiShock.rate <= 1.75);

  const stoicSad = computeTtsProsody('stoic', 'sad', 0.8);
  assert.ok(stoicSad.pitch < 0.82 && stoicSad.pitch >= 0.55);
  assert.ok(stoicSad.rate < 0.8 && stoicSad.rate >= 0.6);
  assert.ok(stoicSad.pauseMs > 250);
});

test('parseSpeechSegments splits narration and dialogue with speaker voiceTone attribution', () => {
  const cast: CastMember[] = [
    {
      id: 'c1',
      name: 'ไคร่า แวนการ์ด',
      gender: 'หญิง',
      role: 'ทหารรับจ้าง',
      appearance: '',
      mood: 'ตึงเครียด',
      affinity: 45,
      relationshipTier: 'เริ่มไว้ใจ',
      trustNotes: [],
      isPrimary: true,
      voiceTone: 'tsundere',
    },
    {
      id: 'c2',
      name: 'คาเอเดะ',
      gender: 'หญิง',
      role: 'มิโกะ',
      appearance: '',
      mood: 'สงบนิ่ง',
      affinity: 35,
      relationshipTier: 'ระแวดระวัง',
      trustNotes: [],
      voiceTone: 'kuudere',
    },
  ];

  const story =
    '*ไคร่าหันหน้าหนีเล็กน้อย* "ไม่ได้เป็นห่วงสักหน่อย!" *ส่วนคาเอเดะกระซิบเบาๆ* "ทางนี้ปลอดภัยค่ะ"';
  const segments = parseSpeechSegments(story, cast, 'stoic', 'เร็น');

  assert.equal(segments.length, 4);
  assert.equal(segments[0].type, 'narration');
  assert.equal(segments[0].voiceTone, 'neutral');
  assert.equal(segments[1].type, 'dialogue');
  assert.equal(segments[1].speakerName, 'ไคร่า แวนการ์ด');
  assert.equal(segments[1].voiceTone, 'tsundere');
  assert.equal(segments[2].type, 'narration');
  assert.equal(segments[3].type, 'dialogue');
  assert.equal(segments[3].speakerName, 'คาเอเดะ');
  assert.equal(segments[3].voiceTone, 'kuudere');
});

test('resolveCharacterAnimePortrait strictly enforces gender-locked portraits', () => {
  assert.equal(
    resolveCharacterAnimePortrait({ name: 'ไคร่า แวนการ์ด', gender: 'หญิง' }),
    PRESET_ANIME_PORTRAITS.kyra,
  );
  assert.equal(
    resolveCharacterAnimePortrait({ name: 'โซระ', gender: 'ชาย' }),
    PRESET_ANIME_PORTRAITS.sora,
  );
  const customFemale = resolveCharacterAnimePortrait({
    name: 'เอเลน่า',
    gender: 'หญิง',
    role: 'บุตรีดยุกแห่งราชสำนัก',
  });
  assert.ok(customFemale.endsWith('.jpg'));
  assert.ok(!customFemale.startsWith('data:image/svg+xml'));
  assert.equal(getPortraitCatalogGender(customFemale), 'หญิง');

  // Rejects mismatched male portrait URL when character gender is female
  const switchedToFemale = resolveCharacterAnimePortrait({
    name: 'อาเรีย',
    gender: 'หญิง',
    role: 'จอมเวท',
    explicitUrl: PRESET_ANIME_PORTRAITS.sora,
  });
  assert.equal(getPortraitCatalogGender(switchedToFemale), 'หญิง');

  // Prevents opposite-gender surname keyword leakage (e.g. โรเซนเบิร์ก on a male lord)
  const maleWithHouseSurname = resolveCharacterAnimePortrait({
    name: 'อาร์เธอร์ โรเซนเบิร์ก',
    gender: 'ชาย',
    role: 'องครักษ์เจ้าหญิง',
  });
  assert.equal(getPortraitCatalogGender(maleWithHouseSurname), 'ชาย');

  // Non-binary / unspecified defaults cleanly to mystic_n instead of a male/female hardcoded portrait
  const neutralPortrait = resolveCharacterAnimePortrait({
    name: 'ผู้พเนจรนิรนาม',
    gender: 'ไม่ระบุ',
    explicitUrl: PRESET_ANIME_PORTRAITS.sora,
  });
  assert.equal(neutralPortrait, ARCHETYPE_ANIME_PORTRAITS.mystic_n);

  // Ignores legacy unmarked procedural SVG explicitUrl
  const ignoredSvg = resolveCharacterAnimePortrait({
    name: 'ลูคัส',
    gender: 'ชาย',
    explicitUrl: 'data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E',
  });
  assert.equal(ignoredSvg, PRESET_ANIME_PORTRAITS.lucas);
});

test('getPortraitsForGender, isPortraitCompatibleWithGender, and synchronizeCharacterIdentity enforce coherence', () => {
  assert.equal(normalizeGenderOption('female'), 'หญิง');
  assert.equal(normalizeGenderOption('Male'), 'ชาย');
  assert.equal(normalizeGenderOption('non-binary'), 'ไม่ระบุ');

  const maleList = getPortraitsForGender('ชาย');
  const femaleList = getPortraitsForGender('หญิง');
  assert.ok(maleList.length >= 8);
  assert.ok(femaleList.length >= 8);
  assert.ok(maleList.every((item) => item.gender === 'ชาย'));
  assert.ok(femaleList.every((item) => item.gender === 'หญิง'));

  assert.equal(isPortraitCompatibleWithGender(PRESET_ANIME_PORTRAITS.sora, 'หญิง'), false);
  assert.equal(isPortraitCompatibleWithGender(PRESET_ANIME_PORTRAITS.elisia, 'หญิง'), true);

  const synced = synchronizeCharacterIdentity({
    name: 'เซเลน่า',
    gender: 'หญิง',
    role: 'ราชินีนักรบ',
    portraitUrl: PRESET_ANIME_PORTRAITS.lucas,
  });
  assert.equal(synced.gender, 'หญิง');
  assert.equal(getPortraitCatalogGender(synced.portraitUrl), 'หญิง');
});

test('resolveUniqueCharacterPortrait prevents duplicate portraits per story and overflows cleanly to unique procedural SVGs', () => {
  const used = collectUsedPortraitUrls({
    world: {
      protagonist: { portraitUrl: PRESET_ANIME_PORTRAITS.ren },
      companion: { portraitUrl: PRESET_ANIME_PORTRAITS.kyra },
    },
    cast: [],
  });

  const assignedFemaleUrls: string[] = [];
  let femaleExhaustedCount = 0;
  for (let i = 0; i < 12; i += 1) {
    const res = resolveUniqueCharacterPortrait({
      name: `เลดี้คนที่ ${i + 1}`,
      gender: 'หญิง',
      role: 'ขุนนางราชสำนัก',
      excludeUrls: used,
      seed: `f-${i}`,
    });
    assert.ok(!used.has(res.url), `Female URL #${i} should not duplicate existing story portraits`);
    assert.equal(isPortraitCompatibleWithGender(res.url, 'หญิง'), true);
    used.add(res.url);
    assignedFemaleUrls.push(res.url);
    if (res.exhaustedCatalog) {
      femaleExhaustedCount += 1;
      assert.equal(isProceduralAnimePortrait(res.url), true);
    }
  }
  assert.equal(new Set(assignedFemaleUrls).size, 12);
  assert.ok(femaleExhaustedCount >= 4, 'Exceeding female catalog must trigger unique procedural SVG overflow');

  const assignedMaleUrls: string[] = [];
  for (let i = 0; i < 12; i += 1) {
    const res = resolveUniqueCharacterPortrait({
      name: `ลอร์ดคนที่ ${i + 1}`,
      gender: 'ชาย',
      role: 'อัศวินหลวง',
      excludeUrls: used,
      seed: `m-${i}`,
    });
    assert.ok(!used.has(res.url), `Male URL #${i} should not duplicate existing story portraits`);
    assert.equal(isPortraitCompatibleWithGender(res.url, 'ชาย'), true);
    used.add(res.url);
    assignedMaleUrls.push(res.url);
  }
  assert.equal(new Set(assignedMaleUrls).size, 12);
});


