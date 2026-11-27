import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS } from '../../data/presets';
import { createInitialSession } from '../../utils/storyEngine';
import {
  createFullBackupPayload,
  recoverCorruptedSaveJson,
  validateImportedBackup,
  validateStoryCardJson,
} from './storageManager';

test('createFullBackupPayload strips any accidental API keys and round-trips through validateImportedBackup', () => {
  const session = createInitialSession(PRESET_WORLDS[0]);
  const backup = createFullBackupPayload({
    activeSession: session,
    saves: [{ id: 'save-1', label: 'สล็อตหลัก', savedAt: 'วันนี้', session }],
    playHistory: [],
    customWorlds: [PRESET_WORLDS[0]],
    favoriteWorldIds: [PRESET_WORLDS[0].id],
    settings: { freeAiMode: 'offline', GEMINI_API_KEY: 'AIzaShouldBeStripped123456' } as never,
  });

  const serialized = JSON.stringify(backup);
  assert.doesNotMatch(serialized, /AIzaShouldBeStripped/);

  const restored = validateImportedBackup(JSON.parse(serialized));
  assert.equal(restored.ok, true);
  assert.equal(restored.backup?.saves.length, 1);
  assert.equal(restored.backup?.activeSession?.world.id, PRESET_WORLDS[0].id);
});

test('validateStoryCardJson rejects malformed cards and normalizes valid cards', () => {
  const bad = validateStoryCardJson({ foo: 'bar' });
  assert.equal(bad.ok, false);

  const good = validateStoryCardJson({
    type: 'novus-luminum-story-card',
    version: 1,
    exportedAt: '2026-01-01',
    world: PRESET_WORLDS[0],
  });
  assert.equal(good.ok, true);
  assert.equal(good.world?.isCustom, true);
});

test('recoverCorruptedSaveJson rescues valid save entries from partially corrupted arrays', () => {
  const session = createInitialSession(PRESET_WORLDS[0]);
  const mixedJson = JSON.stringify([
    null,
    { corrupted: true },
    { id: 'slot-ok', label: 'กู้คืนสำเร็จ', savedAt: 'now', session },
  ]);

  const res = recoverCorruptedSaveJson(mixedJson);
  assert.equal(res.recovered.length, 1);
  assert.equal(res.droppedCount, 2);
  assert.equal(res.recovered[0].label, 'กู้คืนสำเร็จ');

  const broken = recoverCorruptedSaveJson('{not valid json');
  assert.equal(broken.recovered.length, 0);
  assert.equal(broken.droppedCount, 1);
});
