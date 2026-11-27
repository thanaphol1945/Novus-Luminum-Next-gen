import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_WORLDS, STORYTELLER_FANTASY_WORLD } from '../../data/presets';
import { createInitialSession } from '../storyEngine';
import {
  addFamilyMember,
  applyAiFamilyUpdates,
  applyRelationshipBondAction,
  buildInitialFamilyTree,
  computeGenerationLayout,
  getFamilyLineageBonuses,
  linkFamilyMembers,
  removeFamilyNodeOrEdge,
  updateFamilyNode,
} from './familyTreeEngine';

describe('familyTreeEngine', () => {
  it('builds initial family tree with protagonist node and infers primary companion relation on preset worlds', () => {
    const world = PRESET_WORLDS[0];
    const session = createInitialSession(world);
    const tree = session.familyTree!;
    assert.ok(tree);
    assert.ok(tree.nodes.some((n) => n.isProtagonist));
    assert.ok(tree.nodes.length >= 2);
    assert.ok(tree.edges.length >= 1);
  });

  it('keeps blank Storyteller Fantasy tree clean with protagonist node only', () => {
    const tree = buildInitialFamilyTree(STORYTELLER_FANTASY_WORLD, [], 1);
    assert.equal(tree.nodes.length, 1);
    assert.equal(tree.edges.length, 0);
    assert.equal(tree.nodes[0].isProtagonist, true);
  });

  it('adds members across generations, links edges, updates, and computes layout cleanly', () => {
    let tree = buildInitialFamilyTree(STORYTELLER_FANTASY_WORLD, [], 1);
    tree = addFamilyMember(
      tree,
      { name: 'ลอร์ดคาเอล', gender: 'ชาย', roleTitle: 'บิดา', relationType: 'parent' },
      2,
    );
    tree = addFamilyMember(
      tree,
      { name: 'เอลีน่า', gender: 'หญิง', roleTitle: 'คู่สมรส', relationType: 'spouse' },
      3,
    );
    tree = addFamilyMember(
      tree,
      { name: 'เรย์น้อย', gender: 'ชาย', roleTitle: 'ทายาท', relationType: 'child' },
      4,
    );

    assert.equal(tree.nodes.length, 4);
    assert.equal(tree.edges.length, 3);

    const father = tree.nodes.find((n) => n.name === 'ลอร์ดคาเอล')!;
    const heir = tree.nodes.find((n) => n.name === 'เรย์น้อย')!;
    assert.equal(father.generationTier, -1);
    assert.equal(heir.generationTier, 1);

    tree = linkFamilyMembers(tree, father.id, heir.id, 'ancestor', 'ปู่-หลาน', 4);
    assert.equal(tree.edges.length, 4);

    tree = updateFamilyNode(tree, father.id, { status: 'missing', notes: 'หายตัวไปในแดนเหนือ' });
    assert.equal(tree.nodes.find((n) => n.id === father.id)?.status, 'missing');

    const layout = computeGenerationLayout(tree);
    assert.equal(layout.positionedNodes.length, 4);
    assert.equal(layout.routedEdges.length, 4);
    assert.ok(layout.width >= 680);
    assert.ok(layout.height >= 360);

    const bonuses = getFamilyLineageBonuses(tree);
    assert.ok(bonuses.spouseCount >= 1);
    assert.ok(bonuses.tradeDiscountPercent > 0);

    // Protagonist cannot be removed; non-protagonist can
    tree = removeFamilyNodeOrEdge(tree, { nodeId: 'fam-protagonist' });
    assert.ok(tree.nodes.some((n) => n.isProtagonist));
    tree = removeFamilyNodeOrEdge(tree, { nodeId: heir.id });
    assert.equal(tree.nodes.some((n) => n.id === heir.id), false);
  });

  it('applies AI familyUpdates and relationship bond actions with StoryDomainEvent output', () => {
    const session = createInitialSession(PRESET_WORLDS[0]);
    const updatedTree = applyAiFamilyUpdates(
      session.familyTree!,
      [{ name: 'ลูเซีย', gender: 'หญิง', roleTitle: 'น้องสาวต่างมารดา', relationType: 'sibling' }],
      session.cast,
      2,
    );
    assert.ok(updatedTree.nodes.some((n) => n.name === 'ลูเซีย'));

    const targetCast = session.cast[0];
    session.rpg.gold = 200;
    const startGold = session.rpg.gold;
    const giftRes = applyRelationshipBondAction(session, targetCast.id, 'gift');
    assert.equal(giftRes.session.rpg.gold, startGold - 50);
    assert.ok(giftRes.events.length === 1);
    assert.equal(giftRes.events[0].type, 'relationship_changed');

    const oathRes = applyRelationshipBondAction(giftRes.session, targetCast.id, 'swear_oath');
    assert.equal(oathRes.events[0].type, 'family_bond_added');
    assert.ok(
      oathRes.session.familyTree?.edges.some(
        (e) => e.relationType === 'blood_oath' || e.relationType === 'partner',
      ),
    );
  });
});
