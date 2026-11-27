import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESET_WORLDS } from '../data/presets';
import type { CastMember, TurnResult } from '../types';
import {
  HEROINE_ARCHETYPE_CATALOG,
  applyHaremTurnUpdates,
  buildHaremDirectorBlock,
  buildInitialHaremState,
  computeHaremHarmony,
  computeHaremStatusForMember,
  switchSpotlightCharacterInSession,
} from './haremEngine';
import { createInitialSession } from './storyEngine';

test('Harem archetype catalog provides diverse heroine personalities and initial state respects config', () => {
  assert.ok(HEROINE_ARCHETYPE_CATALOG.length >= 10);
  const world = {
    ...PRESET_WORLDS[0],
    hasCompanion: false,
    companion: null,
    haremConfig: {
      enabled: true,
      progressionMode: 'organic_solo' as const,
      castPreference: 'male_pro_multi_heroine' as const,
      tone: 'romantic' as const,
    },
  };
  const session = createInitialSession(world);
  assert.equal(session.cast.length, 0);
  assert.equal(session.harem?.enabled, true);
  assert.equal(session.harem?.tone, 'romantic');

  const sfwAdultReset = buildInitialHaremState(
    {
      ...world,
      haremConfig: { ...world.haremConfig, tone: 'adult' },
    },
    true,
  );
  assert.equal(sfwAdultReset.tone, 'romantic');
});

test('Organic multi-heroine recruitment promotes status and calculates jealousy ripple on neglected heroine', () => {
  const world = {
    ...PRESET_WORLDS[0],
    haremConfig: {
      enabled: true,
      progressionMode: 'organic_duo' as const,
      castPreference: 'male_pro_multi_heroine' as const,
      tone: 'dramatic' as const,
    },
  };
  const session = createInitialSession(world);
  const heroineA: CastMember = {
    ...session.cast[0],
    id: 'heroine-a',
    name: 'อาริอา',
    gender: 'หญิง',
    isPrimary: true,
    affinity: 52,
    haremStatus: 'candidate',
    haremArchetype: 'tsundere',
    relationshipDimensions: {
      trust: 55,
      friendship: 50,
      respect: 50,
      loyalty: 50,
      romanticInterest: 38,
      fear: 0,
      suspicion: 0,
      rivalry: 0,
    },
  };
  const heroineB: CastMember = {
    ...heroineA,
    id: 'heroine-b',
    name: 'ลูนา',
    isPrimary: false,
    affinity: 62,
    haremStatus: 'member',
    haremArchetype: 'devoted_yandere',
    jealousy: 42,
    relationshipDimensions: {
      trust: 60,
      friendship: 55,
      respect: 55,
      loyalty: 65,
      romanticInterest: 55,
      fear: 0,
      suspicion: 0,
      rivalry: 0,
    },
  };

  const turnResult: TurnResult = {
    narration: 'ฉากใกล้ชิดกับอาริอา',
    emotion: 'blush',
    mood: 'เขินอาย',
    tension: 35,
    location: session.location,
    objective: session.objective,
    affinityDelta: 6,
    suggestedActions: [],
    engineLabel: 'TEST',
    npcRelationshipUpdates: [
      {
        characterName: 'อาริอา',
        affinityDelta: 6,
        romanticDelta: 10,
        haremJoin: true,
        note: 'อาริอาเปิดใจให้คุณ',
      },
    ],
    haremEvent: {
      title: 'สายตาที่เฝ้ามอง',
      summary: 'ลูนาแอบสังเกตความใกล้ชิดของคุณกับอาริอา',
      participants: ['อาริอา', 'ลูนา'],
      moodTag: 'หึงหวงอ่อนๆ',
    },
  };

  const res = applyHaremTurnUpdates({
    session: { ...session, cast: [heroineA, heroineB] },
    cast: [heroineA, heroineB],
    turnResult,
    nextTurn: 3,
  });

  const updatedA = res.cast.find((c) => c.id === 'heroine-a')!;
  const updatedB = res.cast.find((c) => c.id === 'heroine-b')!;
  assert.equal(updatedA.haremStatus, 'member');
  assert.ok((updatedB.jealousy || 0) > 42, 'Neglected yandere heroine jealousy should increase');
  assert.ok(res.harem?.recentJealousyNote?.includes('ลูนา'));
  assert.ok(res.memoriesAdded.some((m) => m.includes('[Harem Event]')));
  assert.ok(computeHaremHarmony(res.cast) > 0);
});

test('Spotlight switching updates activeSpotlightCastId and isPrimary flag', () => {
  const world = {
    ...PRESET_WORLDS[0],
    haremConfig: {
      enabled: true,
      progressionMode: 'organic_duo' as const,
      castPreference: 'male_pro_multi_heroine' as const,
      tone: 'romantic' as const,
    },
  };
  const session = createInitialSession(world);
  const castA = { ...session.cast[0], id: 'c1', name: 'คนแรก', isPrimary: true };
  const castB = { ...session.cast[0], id: 'c2', name: 'คนที่สอง', isPrimary: false };
  const withTwo = { ...session, cast: [castA, castB] };

  const switched = switchSpotlightCharacterInSession(withTwo, 'c2');
  assert.equal(switched.activeSpotlightCastId, 'c2');
  assert.equal(switched.cast.find((c) => c.id === 'c2')?.isPrimary, true);
  assert.equal(switched.cast.find((c) => c.id === 'c1')?.isPrimary, false);

  assert.equal(
    computeHaremStatusForMember(
      {
        ...castB,
        affinity: 92,
        haremStatus: 'devoted',
        relationshipDimensions: {
          trust: 90,
          friendship: 90,
          respect: 90,
          loyalty: 90,
          romanticInterest: 82,
          fear: 0,
          suspicion: 0,
          rivalry: 0,
        },
      },
      true,
    ),
    'soulbound',
  );

  const directorBlock = buildHaremDirectorBlock(switched);
  assert.match(directorBlock, /Organic Multi-Heroine Harem/);
});
