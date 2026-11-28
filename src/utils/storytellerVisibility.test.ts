import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS, STORYTELLER_FANTASY_WORLD } from '../data/presets';
import { createInitialSession } from './storyEngine';
import { getStorytellerActiveCategories, getVisibleStoryTabs } from './storytellerVisibility';
import type { StorytellerGenesisInput } from '../types';

describe('storytellerVisibility', () => {
  it('hides all non-stage Story tabs while Storyteller Fantasy is pending setup', () => {
    const session = createInitialSession(STORYTELLER_FANTASY_WORLD);
    assert.equal(session.storytellerPendingSetup, true);
    assert.deepEqual(getVisibleStoryTabs(session), ['stage']);
  });

  it('keeps preset world Story tabs visible including relationships', () => {
    const session = createInitialSession(PRESET_WORLDS[0]);
    const tabs = getVisibleStoryTabs(session);
    assert.ok(tabs.includes('stage'));
    assert.ok(tabs.includes('character'));
    assert.ok(tabs.includes('relationships'));
    assert.ok(tabs.includes('economy_politics'));
    assert.ok(tabs.includes('achievements'));
  });

  it('reveals Storyteller Fantasy tabs dynamically only when populated', () => {
    const blankLaunched = createInitialSession(STORYTELLER_FANTASY_WORLD);
    blankLaunched.storytellerPendingSetup = false;
    blankLaunched.cast = [];
    blankLaunched.economy = undefined;
    blankLaunched.politics = undefined;
    blankLaunched.kingdom = undefined;
    blankLaunched.ventures = [];
    blankLaunched.marriages = [];
    blankLaunched.worldEventLedger = [];
    blankLaunched.achievements = [];
    blankLaunched.map = {
      ...blankLaunched.map,
      nodes: [blankLaunched.map.nodes[0]],
    };
    blankLaunched.lorebook = [];

    const minimalTabs = getVisibleStoryTabs(blankLaunched);
    assert.deepEqual(minimalTabs, ['stage', 'character']);

    // Add a cast member -> reveals relationships & character_mode
    const withCast = {
      ...blankLaunched,
      cast: [createInitialSession(PRESET_WORLDS[0]).cast[0]],
    };
    const castTabs = getVisibleStoryTabs(withCast);
    assert.ok(castTabs.includes('relationships'));
    assert.ok(castTabs.includes('character_mode'));
  });

  it('detects populated Storyteller setup sub-categories cleanly', () => {
    const emptyDraft: StorytellerGenesisInput = {
      promptText: '',
      genres: [],
      worldScale: 'kingdom',
      outerWorldConcept: '',
      powerSystems: [],
      adultProfile: {
        enabled: false,
        violence: true,
        oppression: true,
        sensual: true,
        psychological: true,
        intensity: 'balanced',
      },
      protagonistName: '',
      protagonistGender: undefined,
      companionMode: 'auto',
      haremEnabled: false,
      haremTone: 'romantic',
    };
    const activeNone = getStorytellerActiveCategories(emptyDraft);
    assert.equal(Object.values(activeNone).some(Boolean), false);

    const adultDraft: StorytellerGenesisInput = {
      ...emptyDraft,
      genres: ['isekai'],
      adultProfile: { ...emptyDraft.adultProfile, enabled: true },
    };
    const activeSome = getStorytellerActiveCategories(adultDraft);
    assert.equal(activeSome.genres, true);
    assert.equal(activeSome.adult, true);
    assert.equal(activeSome.harem, false);
  });
});
