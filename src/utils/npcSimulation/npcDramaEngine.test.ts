import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS } from '../../data/presets';
import { createInitialSession } from '../storyEngine';
import { evaluateAndQueueNpcDrama, resolveNpcDramaChoice } from './npcDramaEngine';

test('evaluateAndQueueNpcDrama triggers jealousy/romance drama and resolveNpcDramaChoice updates cast & harmony', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  const withHighJealousy = {
    ...base,
    cast: base.cast.map((c, idx) => (idx === 0 ? { ...c, jealousy: 70 } : c)),
  };

  const queued = evaluateAndQueueNpcDrama(withHighJealousy);
  assert.equal(queued.npcDramaQueue?.length, 1);
  const evt = queued.npcDramaQueue![0];
  assert.equal(evt.kind, 'jealousy');
  assert.equal(evt.resolved, false);

  const resolved = resolveNpcDramaChoice(queued, evt.id, evt.choices[0].id);
  assert.equal(resolved.ok, true);
  assert.equal(resolved.session.npcDramaQueue?.[0].resolved, true);
  assert.ok((resolved.session.cast[0].jealousy ?? 100) < 70);
  assert.ok((resolved.session.worldEventLedger || []).some((e) => e.title.includes('เหตุการณ์ความสัมพันธ์')));
});
