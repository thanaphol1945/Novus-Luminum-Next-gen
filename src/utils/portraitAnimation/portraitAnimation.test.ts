import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SETTINGS } from '../../data/presets';
import {
  EyeBlinkController,
  EyeGazeController,
  ExpressionController,
  HairPhysicsController,
  PortraitAnimator,
} from './controllers';
import {
  createShowcaseLayeredManifest,
  normalizePortraitAnimationSettings,
  resolvePortraitRenderLevel,
  validatePortraitManifest,
} from './manifestRegistry';
import {
  PORTRAIT_ANIMATION_PROFILES,
  inferPortraitProfileId,
  mapEmotionToPortraitExpression,
} from './profiles';
import type { PortraitAnimationSettings, PortraitExpression } from './types';

function makeSettings(
  overrides: Partial<PortraitAnimationSettings> = {},
): PortraitAnimationSettings {
  return {
    ...DEFAULT_SETTINGS.portraitAnimation,
    ...overrides,
  };
}

test('TEST 1: Static & Disabled Modes (Level 0) enforce zero animation when off or reduced motion', () => {
  const manifest = createShowcaseLayeredManifest({ characterId: 'elisia' });

  assert.equal(
    resolvePortraitRenderLevel({
      manifest,
      settings: makeSettings({ enabled: false }),
    }),
    'static',
  );
  assert.equal(
    resolvePortraitRenderLevel({
      manifest,
      settings: makeSettings({ quality: 'off' }),
    }),
    'static',
  );
  assert.equal(
    resolvePortraitRenderLevel({
      manifest,
      settings: makeSettings({ reducedMotion: true }),
    }),
    'static',
  );
  assert.equal(
    resolvePortraitRenderLevel({
      manifest,
      settings: makeSettings(),
      prefersReducedMotion: true,
    }),
    'static',
  );

  const animator = new PortraitAnimator('elisia', { manifest });
  const pose = animator.step(
    0.016,
    {
      emotionKey: 'warm',
      isSpeaking: true,
      settings: makeSettings({ quality: 'off' }),
      renderLevel: 'static',
    },
    manifest,
  );
  assert.equal(pose.renderLevel, 'static');
  assert.equal(pose.idle.torsoY, 0);
  assert.equal(pose.blink.leftClosed, 0);
  assert.equal(pose.hair.frontHair.rotateDeg, 0);
  assert.equal(pose.speaking.openAmount, 0);
});

test('TEST 2: Flattened portraits (no manifest) use Level 1 basic float/breathing ONLY with zero fake blink or hair warp', () => {
  const settings = makeSettings();
  const level = resolvePortraitRenderLevel({
    manifest: null,
    settings,
  });
  assert.equal(level, 'basic');

  const animator = new PortraitAnimator('kaede', {
    role: 'นักดาบหญิง',
    voiceTone: 'stoic',
  });

  let sawBreathingMove = false;
  for (let i = 0; i < 400; i++) {
    const pose = animator.step(
      0.016,
      {
        emotionKey: 'warm',
        isSpeaking: true,
        settings,
        renderLevel: level,
      },
      null,
    );
    if (Math.abs(pose.idle.torsoY) > 0.05) sawBreathingMove = true;
    // Strictly NO fake blinking, NO artificial gaze, NO artificial hair warp, NO mouth warp on flattened portraits
    assert.equal(pose.blink.leftClosed, 0);
    assert.equal(pose.blink.rightClosed, 0);
    assert.equal(pose.gaze.pxX, 0);
    assert.equal(pose.hair.backHair.rotateDeg, 0);
    assert.equal(pose.hair.frontHair.translateX, 0);
    assert.equal(pose.speaking.openAmount, 0);
  }
  assert.equal(sawBreathingMove, true);
});

test('TEST 3: Natural eye blinking in Level 2 (interval, 120-180ms cycle, double blink, sleep closure, staggered seeds)', () => {
  const manifest = createShowcaseLayeredManifest({ characterId: 'aria' });
  const ctrlA = new EyeBlinkController('aria', () => 0.04);
  const ctrlB = new EyeBlinkController('severus', () => 0.5);
  const profile = PORTRAIT_ANIMATION_PROFILES.calm_reserved;

  let sawBlinkA = false;
  let sawDoubleBlink = false;
  let blinkTransitions = 0;
  let prevClosedA = false;
  let syncedFrames = 0;
  let totalFrames = 0;

  for (let t = 0; t < 12; t += 0.016) {
    totalFrames += 1;
    const poseA = ctrlA.step(0.016, profile, 'neutral', true, false);
    const poseB = ctrlB.step(0.016, profile, 'neutral', true, false);
    const isClosedA = poseA.leftClosed > 0.85;
    const isClosedB = poseB.leftClosed > 0.85;
    if (isClosedA) sawBlinkA = true;
    if (isClosedA && !prevClosedA) {
      blinkTransitions += 1;
    }
    if (blinkTransitions >= 2 && t < 5) {
      sawDoubleBlink = true;
    }
    if (isClosedA && isClosedB) syncedFrames += 1;
    prevClosedA = isClosedA;
  }

  assert.equal(sawBlinkA, true);
  assert.equal(sawDoubleBlink, true);
  assert.ok(syncedFrames < totalFrames * 0.05, 'Characters must not blink in lockstep');

  // Sleep mode gently closes eyes
  let sleepPose = ctrlA.step(0.016, profile, 'neutral', true, true);
  for (let i = 0; i < 60; i++) {
    sleepPose = ctrlA.step(0.03, profile, 'neutral', true, true);
  }
  assert.equal(sleepPose.phase, 'sleeping');
  assert.ok(sleepPose.leftClosed > 0.9 && sleepPose.rightClosed > 0.9);
  assert.equal(
    resolvePortraitRenderLevel({ manifest, settings: makeSettings() }),
    'layered',
  );
});

test('TEST 4: Hair physics produces independent movement across locks with delayed tips follow-through', () => {
  const hairCtrl = new HairPhysicsController('elisia');
  const profile = PORTRAIT_ANIMATION_PROFILES.energetic;

  const backSamples: number[] = [];
  const tipSamples: number[] = [];
  let maxDiffFrontVsBack = 0;

  for (let i = 0; i < 180; i++) {
    const headAngle = i > 20 && i < 50 ? 2.4 : 0;
    const hair = hairCtrl.step(
      0.016,
      profile,
      {
        breathPhase: i * 0.03,
        torsoY: 0,
        shoulderY: 0,
        chestScaleX: 1,
        chestScaleY: 1,
        bodySwayX: 0,
        bodyRotateDeg: 0,
        headX: 0,
        headY: 0,
        headRotateDeg: headAngle,
        postureShiftX: 0,
      },
      true,
      1,
    );
    backSamples.push(Math.abs(hair.backHair.rotateDeg));
    tipSamples.push(Math.abs(hair.hairTips.rotateDeg));
    maxDiffFrontVsBack = Math.max(
      maxDiffFrontVsBack,
      Math.abs(hair.frontHair.rotateDeg - hair.backHair.rotateDeg),
    );
    assert.ok(Number.isFinite(hair.ponytail.rotateDeg));
    assert.ok(Number.isFinite(hair.twintailLeft.translateX));
    assert.ok(Number.isFinite(hair.accessories.rotateDeg));
  }

  const peakBackIndex = backSamples.indexOf(Math.max(...backSamples));
  const peakTipsIndex = tipSamples.indexOf(Math.max(...tipSamples));
  assert.ok(maxDiffFrontVsBack > 0.15, 'Front bangs and back hair should move independently');
  assert.ok(
    peakTipsIndex >= peakBackIndex,
    `Expected delayed hair tips peak (${peakTipsIndex}) >= back hair peak (${peakBackIndex})`,
  );
});

test('TEST 5: Breathing & idle head sway remain bounded and stable over extended simulation', () => {
  const manifest = createShowcaseLayeredManifest({ characterId: 'mika' });
  const animator = new PortraitAnimator('mika', { manifest, profileId: 'elegant' });
  const settings = makeSettings();

  let minY = Infinity;
  let maxY = -Infinity;
  // Simulate 2 minutes (7500 frames @ 16ms) to verify zero drift/explosion
  for (let i = 0; i < 7500; i++) {
    const pose = animator.step(
      0.016,
      {
        emotionKey: 'neutral',
        settings,
        renderLevel: 'layered',
      },
      manifest,
    );
    minY = Math.min(minY, pose.idle.torsoY);
    maxY = Math.max(maxY, pose.idle.torsoY);
    assert.ok(Math.abs(pose.idle.headRotateDeg) < 6);
    assert.ok(Math.abs(pose.idle.torsoY) < 4);
    assert.ok(pose.idle.chestScaleY > 0.98 && pose.idle.chestScaleY < 1.03);
  }
  assert.ok(maxY - minY > 1.2, 'Breathing cycle should show subtle measurable vertical lift');
});

test('TEST 6: All 12 expressions map cleanly and interpolate smoothly without snapping', () => {
  const exprCtrl = new ExpressionController();
  const expressions: PortraitExpression[] = [
    'neutral',
    'happy',
    'sad',
    'angry',
    'surprised',
    'embarrassed',
    'shy',
    'curious',
    'confused',
    'tired',
    'sleepy',
    'excited',
  ];

  // Mapping sanity checks
  assert.equal(mapEmotionToPortraitExpression('blush', 'เขินอายหลบตา'), 'shy');
  assert.equal(mapEmotionToPortraitExpression('blush', 'หน้าแดง'), 'embarrassed');
  assert.equal(mapEmotionToPortraitExpression('mystery', 'สงสัยใคร่รู้'), 'curious');
  assert.equal(mapEmotionToPortraitExpression('neutral', 'เหนื่อยล้า'), 'tired');
  assert.equal(mapEmotionToPortraitExpression('neutral', '', true), 'sleepy');

  for (const expr of expressions) {
    const firstStep = exprCtrl.step(0.016, expr, true);
    let settled = firstStep;
    for (let i = 0; i < 50; i++) {
      settled = exprCtrl.step(0.03, expr, true);
    }
    assert.equal(settled.expression, expr);
    assert.ok(settled.eyeScaleY >= 0.6 && settled.eyeScaleY <= 1.2);
  }

  // Smooth transition from angry -> happy: first frame should not instantaneously snap 100%
  const startAngry = (() => {
    for (let i = 0; i < 40; i++) exprCtrl.step(0.03, 'angry', true);
    return exprCtrl.step(0.03, 'angry', true);
  })();
  const afterOneFrameHappy = exprCtrl.step(0.016, 'happy', true);
  assert.ok(
    afterOneFrameHappy.mouthSmile > startAngry.mouthSmile &&
      afterOneFrameHappy.mouthSmile < 0.78,
    'Expression transition must interpolate smoothly across frames',
  );
});

test('TEST 7: Eye gaze stays strictly clamped within configured eye boundaries even under extreme pointer input', () => {
  const gazeCtrl = new EyeGazeController('ren');
  const profile = PORTRAIT_ANIMATION_PROFILES.energetic;
  const maxX = 2.8;
  const maxY = 1.9;

  for (let i = 0; i < 80; i++) {
    const pose = gazeCtrl.step(
      0.03,
      profile,
      'curious',
      { x: 25, y: -40, active: true },
      maxX,
      maxY,
      true,
    );
    assert.ok(pose.pxX <= maxX + 1e-6 && pose.pxX >= -maxX - 1e-6);
    assert.ok(pose.pxY <= maxY + 1e-6 && pose.pxY >= -maxY - 1e-6);
  }
});

test('TEST 8: Speaking sync animates mouth cadence and smoothly returns to idle without resetting breathing', () => {
  const manifest = createShowcaseLayeredManifest({ characterId: 'sora' });
  const animator = new PortraitAnimator('sora', { manifest });
  const settings = makeSettings();

  let maxOpenWhileSpeaking = 0;
  const seenShapes = new Set<string>();

  for (let i = 0; i < 90; i++) {
    const pose = animator.step(
      0.02,
      {
        emotionKey: 'warm',
        isSpeaking: true,
        settings,
        renderLevel: 'layered',
      },
      manifest,
    );
    assert.equal(pose.state, 'speaking');
    maxOpenWhileSpeaking = Math.max(maxOpenWhileSpeaking, pose.speaking.openAmount);
    seenShapes.add(pose.speaking.shape);
  }
  assert.ok(maxOpenWhileSpeaking > 0.3);
  assert.ok(seenShapes.size >= 2);

  // Stop speaking -> smoothly returns to idle smile/closed while breathing continues
  let finalPose = animator.step(
    0.02,
    { emotionKey: 'warm', isSpeaking: false, settings, renderLevel: 'layered' },
    manifest,
  );
  for (let i = 0; i < 40; i++) {
    finalPose = animator.step(
      0.02,
      { emotionKey: 'warm', isSpeaking: false, settings, renderLevel: 'layered' },
      manifest,
    );
  }
  assert.equal(finalPose.speaking.isSpeaking, false);
  assert.equal(finalPose.speaking.openAmount, 0);
  assert.equal(finalPose.speaking.shape, 'smile');
  assert.ok(finalPose.idle.breathPhase > 1.5);
});

test('TEST 9: Distinct character animation profiles differ cleanly by personality and voice tone', () => {
  assert.equal(
    inferPortraitProfileId({ role: 'ฮันเตอร์', voiceTone: 'genki' }),
    'energetic',
  );
  assert.equal(
    inferPortraitProfileId({ personality: 'ขี้อาย ประหม่า', voiceTone: 'tsundere' }),
    'shy',
  );
  assert.equal(
    inferPortraitProfileId({ role: 'เจ้าหญิงขุนนาง', voiceTone: 'ojousama' }),
    'elegant',
  );
  assert.equal(
    inferPortraitProfileId({ mood: 'ง่วงนอน' }),
    'sleepy',
  );
  assert.equal(
    inferPortraitProfileId({ role: 'นักบวช', voiceTone: 'kuudere' }),
    'calm_reserved',
  );

  assert.ok(
    PORTRAIT_ANIMATION_PROFILES.energetic.hair.longHairSwayAmp >
      PORTRAIT_ANIMATION_PROFILES.calm_reserved.hair.longHairSwayAmp,
  );
  assert.ok(
    PORTRAIT_ANIMATION_PROFILES.sleepy.breathing.cycleSeconds >
      PORTRAIT_ANIMATION_PROFILES.energetic.breathing.cycleSeconds,
  );
});

test('TEST 10: Manifest validation filters broken layers and safely falls back to Level 1 when unusable', () => {
  const badResult = validatePortraitManifest({
    characterId: 'broken',
    layers: {
      head: { key: 'head', src: '', pivotX: 0.5, pivotY: 0.5 },
    },
  });
  assert.equal(badResult.valid, false);
  assert.equal(
    resolvePortraitRenderLevel({ manifest: badResult.manifest, settings: makeSettings() }),
    'basic',
  );

  const partial = validatePortraitManifest({
    characterId: 'partial',
    layers: {
      body: { key: 'body', src: 'https://example.com/body.png', pivotX: 2, pivotY: -1 },
      head: { key: 'head', src: 'https://example.com/head.png', pivotX: 0.5, pivotY: 0.6 },
      eyes_closed: { key: 'eyes_closed', src: '   ', pivotX: 0.5, pivotY: 0.4 },
    },
  });
  assert.equal(partial.valid, true);
  assert.equal(partial.layerCount, 2);
  assert.equal(partial.manifest?.layers.body?.pivotX, 1);
  assert.equal(partial.manifest?.layers.body?.pivotY, 0);
  assert.equal(partial.manifest?.layers.eyes_closed, undefined);
});

test('TEST 11: Quality presets scale animation intensity cleanly', () => {
  const manifest = createShowcaseLayeredManifest({ characterId: 'jin' });
  const animLow = new PortraitAnimator('jin', { manifest, profileId: 'energetic' });
  const animHigh = new PortraitAnimator('jin', { manifest, profileId: 'energetic' });

  let maxLowHead = 0;
  let maxHighHead = 0;
  for (let i = 0; i < 150; i++) {
    const lowPose = animLow.step(
      0.02,
      {
        emotionKey: 'neutral',
        settings: makeSettings({ quality: 'low' }),
        renderLevel: 'layered',
      },
      manifest,
    );
    const highPose = animHigh.step(
      0.02,
      {
        emotionKey: 'neutral',
        settings: makeSettings({ quality: 'high' }),
        renderLevel: 'layered',
      },
      manifest,
    );
    maxLowHead = Math.max(maxLowHead, Math.abs(lowPose.idle.headRotateDeg));
    maxHighHead = Math.max(maxHighHead, Math.abs(highPose.idle.headRotateDeg));
  }
  assert.ok(maxHighHead > maxLowHead * 1.6);
});

test('TEST 12: PortraitAnimationSettings normalize safely for legacy storage and round-trip cleanly', () => {
  const upgraded = normalizePortraitAnimationSettings(undefined, false);
  assert.equal(upgraded.enabled, false);
  assert.equal(upgraded.quality, 'normal');
  assert.equal(upgraded.eyeBlinking, true);

  const custom = normalizePortraitAnimationSettings({
    enabled: true,
    quality: 'high',
    eyeBlinking: false,
    hairPhysics: true,
    breathing: true,
    headMovement: false,
    speakingAnimation: true,
    expressionAnimations: true,
    reducedMotion: false,
  });
  const roundTripped = normalizePortraitAnimationSettings(JSON.parse(JSON.stringify(custom)));
  assert.deepEqual(roundTripped, custom);
});
