import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS } from '../../data/presets';
import { createInitialSession } from '../storyEngine';
import {
  computeRouteHazardRating,
  maybeCreateTravelEncounter,
  normalizeNodeExplorationState,
  resolveTravelEncounter,
} from './travelEncounterEngine';

test('Fog of War normalization, route hazard rating, and encounter resolution clear fog and reveal clues', () => {
  const base = createInitialSession(PRESET_WORLDS[0]);
  const targetNode = base.map.nodes[1]; // mystery/danger node
  assert.ok(targetNode);
  assert.equal(normalizeNodeExplorationState(base.map.nodes[0], true), 'charted');
  assert.equal(normalizeNodeExplorationState(targetNode, false), 'fogged');

  const hazard = computeRouteHazardRating(targetNode, base.worldClock, base.politics);
  assert.ok(hazard.rating >= 1 && hazard.rating <= 10);

  const encounter = maybeCreateTravelEncounter(base, targetNode);
  assert.ok(encounter);
  assert.equal(encounter.targetNodeId, targetNode.id);

  // Negotiate with natural 20 roll to guarantee pass & clue discovery
  const resolved = resolveTravelEncounter(base, encounter, 'choice-negotiate', 20);
  assert.equal(resolved.ok, true);
  assert.ok(resolved.discoveredClueTitle);
  assert.equal(resolved.session.map.currentNodeId, targetNode.id);
  const updatedTarget = resolved.session.map.nodes.find((n) => n.id === targetNode.id);
  assert.equal(updatedTarget?.explorationState, 'charted');
});
