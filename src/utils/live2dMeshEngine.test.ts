import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSubdividedMeshGrid,
  computeAnatomicalWeights,
  computeCoverCropUvRect,
  createBlinkState,
  evaluateCanvas2DFallbackPose,
  getEmotionMotionProfile,
  stepBlinkState,
} from './live2dMeshEngine.ts';

test('buildSubdividedMeshGrid generates bounded indexed triangle mesh', () => {
  const grid = buildSubdividedMeshGrid(28, 36);
  assert.equal(grid.cols, 28);
  assert.equal(grid.rows, 36);
  assert.equal(grid.vertexCount, 29 * 37);
  assert.equal(grid.vertices.length, 29 * 37 * 2);
  assert.equal(grid.indexCount, 28 * 36 * 6);
  assert.equal(grid.indices.length, 28 * 36 * 6);

  for (let i = 0; i < grid.vertices.length; i++) {
    assert.ok(grid.vertices[i] >= 0 && grid.vertices[i] <= 1);
  }
  for (let i = 0; i < grid.indices.length; i++) {
    assert.ok(grid.indices[i] < grid.vertexCount);
  }
  assert.equal(grid.vertices[0], 0);
  assert.equal(grid.vertices[1], 0);
  assert.equal(grid.vertices[grid.vertices.length - 2], 1);
  assert.equal(grid.vertices[grid.vertices.length - 1], 1);
});

test('computeCoverCropUvRect preserves object-cover object-top crop with overscan headroom', () => {
  const overscan = 1.055;

  // Landscape 16:9 image inside 4:5 portrait viewport
  const wide = computeCoverCropUvRect(1600, 900, 128, 160, overscan);
  assert.ok(wide.scaleU < wide.scaleV);
  assert.ok(Math.abs(wide.offsetU * 2 + wide.scaleU - 1) < 1e-6);
  assert.equal(wide.offsetV, 0);
  assert.ok(Math.abs(wide.scaleV - 1 / overscan) < 1e-6);

  // Portrait 3:4 image inside 1:1 square lightbox
  const tall = computeCoverCropUvRect(900, 1200, 448, 448, overscan);
  assert.ok(tall.scaleV < tall.scaleU);
  assert.ok(Math.abs(tall.offsetU * 2 + tall.scaleU - 1) < 1e-6);
  assert.equal(tall.offsetV, 0);
  assert.ok(Math.abs(tall.scaleU - 1 / overscan) < 1e-6);

  // Square 1:1 image inside 1:1 lightbox
  const square = computeCoverCropUvRect(1024, 1024, 448, 448, overscan);
  assert.ok(Math.abs(square.scaleU - 1 / overscan) < 1e-6);
  assert.ok(Math.abs(square.scaleV - 1 / overscan) < 1e-6);
});

test('computeAnatomicalWeights protects core facial features while weighting hair, eyes, and torso', () => {
  const faceCore = computeAnatomicalWeights(0.5, 0.43);
  assert.ok(faceCore.faceGuard > 0.9);
  assert.ok(faceCore.hairWeight < 0.1);

  const crownHair = computeAnatomicalWeights(0.5, 0.1);
  assert.ok(crownHair.crownHairWeight > 0.7);
  assert.ok(crownHair.hairWeight > 0.65);

  const leftSideHair = computeAnatomicalWeights(0.12, 0.48);
  const rightSideHair = computeAnatomicalWeights(0.88, 0.48);
  assert.ok(leftSideHair.sideHairWeight > 0.85);
  assert.ok(rightSideHair.sideHairWeight > 0.85);
  assert.ok(leftSideHair.hairWeight > 0.8);

  const eyeCenter = computeAnatomicalWeights(0.5, 0.355);
  const lowerTorso = computeAnatomicalWeights(0.5, 0.84);
  assert.ok(eyeCenter.eyeBand > 0.85);
  assert.ok(lowerTorso.eyeBand < 0.01);
  assert.ok(lowerTorso.torsoWeight > 0.75);
});

test('getEmotionMotionProfile differentiates energetic vs calm emotions and scales with tension', () => {
  const action = getEmotionMotionProfile('action', 30);
  const angry = getEmotionMotionProfile('angry', 30);
  const sad = getEmotionMotionProfile('sad', 30);
  const highTension = getEmotionMotionProfile('neutral', 90);
  const lowTension = getEmotionMotionProfile('neutral', 10);

  assert.ok(action.windAmp > sad.windAmp * 1.8);
  assert.ok(action.windSpeed > sad.windSpeed * 2.0);
  assert.ok(angry.bounceAmp > sad.bounceAmp * 1.7);
  assert.ok(highTension.windAmp > lowTension.windAmp);
  assert.ok(highTension.bounceAmp > lowTension.bounceAmp);
});

test('stepBlinkState executes natural randomized blink cycle and double-blink cadence', () => {
  let state = createBlinkState(0.5);
  assert.equal(state.phase, 'idle');
  assert.equal(state.amount, 0);

  // Advance past initial 0.5s delay (force double blink via deterministic rng = 0.05 < 0.18)
  for (let i = 0; i < 6; i++) {
    state = stepBlinkState(state, 0.1, 1.0, () => 0.05);
  }
  assert.equal(state.phase, 'closing');

  // Step through first blink until it returns to idle
  let maxAmount = 0;
  for (let i = 0; i < 20 && state.phase !== 'idle'; i++) {
    state = stepBlinkState(state, 0.03, 1.0, () => 0.5);
    assert.ok(state.amount >= 0 && state.amount <= 1);
    maxAmount = Math.max(maxAmount, state.amount);
  }
  assert.ok(maxAmount > 0.9);
  assert.equal(state.phase, 'idle');
  // Pending double-blink schedules short ~0.13s delay
  assert.ok(state.nextBlinkDelay <= 0.2);

  // Advance past 0.13s delay to start second blink, then finish back to idle
  for (let i = 0; i < 6; i++) {
    state = stepBlinkState(state, 0.03, 1.0, () => 0.5);
  }
  assert.notEqual(state.phase, 'idle');

  for (let i = 0; i < 20 && state.phase !== 'idle'; i++) {
    state = stepBlinkState(state, 0.03, 1.0, () => 0.5);
  }
  assert.equal(state.phase, 'idle');
});

test('evaluateCanvas2DFallbackPose produces valid bounded pose telemetry', () => {
  const profile = getEmotionMotionProfile('warm', 40);
  const pose = evaluateCanvas2DFallbackPose(1.75, profile, 0.65, 0.5, -0.3, 0.4);

  assert.ok(Number.isFinite(pose.bounceYNorm));
  assert.ok(Number.isFinite(pose.headSwayXNorm));
  assert.ok(Number.isFinite(pose.headTiltRad));
  assert.ok(pose.breathScaleY >= 1.0);
  assert.equal(pose.blinkAmount, 0.65);
});
