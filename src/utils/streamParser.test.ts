import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TURN_STATE_DELIMITER,
  extractJsonObject,
  extractStreamableNarration,
  parseDelimitedTurnOutput,
  repairTruncatedJsonObject,
  resolveAiThinkingDepth,
} from './streamParser';

test('resolveAiThinkingDepth maps UI depths safely', () => {
  assert.equal(resolveAiThinkingDepth('fast'), 'low');
  assert.equal(resolveAiThinkingDepth('balanced'), 'medium');
  assert.equal(resolveAiThinkingDepth('deep'), 'high');
  assert.equal(resolveAiThinkingDepth('unknown', 'low'), 'low');
});

test('repairTruncatedJsonObject and extractJsonObject recover trailing commas and truncated streams', () => {
  const withTrailingComma = '```json\n{"narration":"สวัสดี","tension":45,}\n```';
  const parsedComma = extractJsonObject(withTrailingComma);
  assert.equal(parsedComma?.narration, 'สวัสดี');
  assert.equal(parsedComma?.tension, 45);

  const truncated = '{"emotion":"action","rpgDelta":{"hpDelta":0,"xpDelta":20,"questUpdates":[{"title":"สืบสวน';
  const repaired = repairTruncatedJsonObject(truncated);
  assert.ok(repaired);
  const parsedTruncated = extractJsonObject(truncated);
  assert.equal(parsedTruncated?.emotion, 'action');
  assert.equal((parsedTruncated?.rpgDelta as Record<string, unknown>)?.xpDelta, 20);
});

test('extractStreamableNarration holds back partial delimiter tokens without leaking raw delimiter', () => {
  const partial1 = 'เรื่องราวกำลังดำเนินไป\n---STATE';
  const res1 = extractStreamableNarration(partial1);
  assert.equal(res1.delimiterDetected, false);
  assert.equal(res1.visibleNarration, 'เรื่องราวกำลังดำเนินไป');

  const full = `เรื่องราวกำลังดำเนินไป\n${TURN_STATE_DELIMITER}\n{"emotion":"warm"}`;
  const res2 = extractStreamableNarration(full);
  assert.equal(res2.delimiterDetected, true);
  assert.equal(res2.visibleNarration, 'เรื่องราวกำลังดำเนินไป');
});

test('parseDelimitedTurnOutput preserves prose and recovers metadata from slightly truncated trailing JSON', () => {
  const raw = `*เร็นก้าวเข้าสู่ศาลเจ้า*\n\n"ระวังตัวด้วย"\n---STATE_JSON---\n{"emotion":"mystery","tension":62,"rpgDelta":{"xpDelta":25,"hpDelta":0`;
  const parsed = parseDelimitedTurnOutput(raw);
  assert.ok(parsed);
  assert.match(String(parsed.narration), /เร็นก้าวเข้าสู่ศาลเจ้า/);
  assert.equal(parsed.emotion, 'mystery');
  assert.equal(parsed.tension, 62);
  assert.equal((parsed.rpgDelta as Record<string, unknown>)?.xpDelta, 25);
});

test('extractStreamableNarration and parseDelimitedTurnOutput suppress <think> reasoning blocks cleanly', () => {
  const unclosedThink = '<think>กำลังวางแผนเหตุการณ์...';
  const streaming1 = extractStreamableNarration(unclosedThink);
  assert.equal(streaming1.visibleNarration, '');

  const partialTag = '<thi';
  assert.equal(extractStreamableNarration(partialTag).visibleNarration, '');

  const completedThinkAndProse =
    '<think>คิดจบแล้ว</think>\n*สายลมพัดผ่านยอดตึก*\n"ไปกันเถอะ"\n---STATE_JSON---\n{"emotion":"action","tension":50}';
  const streaming2 = extractStreamableNarration(completedThinkAndProse);
  assert.equal(streaming2.delimiterDetected, true);
  assert.equal(streaming2.visibleNarration, '*สายลมพัดผ่านยอดตึก*\n"ไปกันเถอะ"');

  const parsed = parseDelimitedTurnOutput(completedThinkAndProse);
  assert.ok(parsed);
  assert.doesNotMatch(String(parsed.narration), /คิดจบแล้ว/);
  assert.equal(parsed.emotion, 'action');
  assert.equal(parsed.tension, 50);
});
