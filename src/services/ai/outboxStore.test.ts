import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearPendingActionsForSession,
  enqueuePendingTurnAction,
  getPendingActionsForSession,
  removePendingTurnAction,
  sanitizeOutboxItems,
  updatePendingTurnActionStatus,
} from './outboxStore';

test('enqueuePendingTurnAction deduplicates identical session actions and increments retryCount', () => {
  let items = enqueuePendingTurnAction([], {
    sessionId: 'sess-1',
    userInput: '  สำรวจตลาดกลางเมือง  ',
    mode: 'ic',
    lastErrorCode: 'RATE_LIMITED',
    lastErrorMessage: 'โควตาเต็มชั่วคราว',
  });
  assert.equal(items.length, 1);
  assert.equal(items[0].userInput, 'สำรวจตลาดกลางเมือง');
  assert.equal(items[0].retryCount, 0);

  items = enqueuePendingTurnAction(items, {
    sessionId: 'sess-1',
    userInput: 'สำรวจตลาดกลางเมือง',
    mode: 'ic',
    lastErrorCode: 'AI_SERVICE_BUSY',
    lastErrorMessage: 'เซิร์ฟเวอร์หนาแน่น',
  });
  assert.equal(items.length, 1);
  assert.equal(items[0].retryCount, 1);
  assert.equal(items[0].lastErrorCode, 'AI_SERVICE_BUSY');

  items = enqueuePendingTurnAction(items, {
    sessionId: 'sess-2',
    userInput: 'สำรวจตลาดกลางเมือง',
    mode: 'ic',
  });
  assert.equal(items.length, 2);
  assert.equal(getPendingActionsForSession(items, 'sess-1').length, 1);
  assert.equal(getPendingActionsForSession(items, 'sess-2').length, 1);
});

test('updatePendingTurnActionStatus, removePendingTurnAction, and clearPendingActionsForSession manage lifecycle cleanly', () => {
  let items = enqueuePendingTurnAction([], {
    id: 'act-1',
    sessionId: 'sess-a',
    userInput: 'เจรจากับขุนนาง',
    mode: 'ic',
  });
  items = enqueuePendingTurnAction(items, {
    id: 'act-2',
    sessionId: 'sess-a',
    userInput: 'ตรวจสอบบัญชีคลัง',
    mode: 'ooc',
  });
  items = enqueuePendingTurnAction(items, {
    id: 'act-3',
    sessionId: 'sess-b',
    userInput: 'เดินทางไปท่าเรือ',
    mode: 'ic',
  });

  items = updatePendingTurnActionStatus(items, 'act-1', { status: 'retrying' });
  assert.equal(items.find((i) => i.id === 'act-1')?.status, 'retrying');

  items = removePendingTurnAction(items, 'act-2');
  assert.equal(getPendingActionsForSession(items, 'sess-a').length, 1);

  items = clearPendingActionsForSession(items, 'sess-a');
  assert.equal(getPendingActionsForSession(items, 'sess-a').length, 0);
  assert.equal(getPendingActionsForSession(items, 'sess-b').length, 1);
});

test('sanitizeOutboxItems strips malformed records and caps items at 12', () => {
  const messy: unknown[] = [
    null,
    42,
    { id: '', sessionId: 's', userInput: 'missing id' },
    { id: 'ok-1', sessionId: 's1', userInput: 'Valid action', mode: 'ooc', retryCount: 2.7, status: 'retrying' },
  ];
  for (let i = 0; i < 16; i += 1) {
    messy.push({ id: `extra-${i}`, sessionId: 's1', userInput: `Action ${i}`, mode: 'ic' });
  }

  const clean = sanitizeOutboxItems(messy);
  assert.equal(clean.length, 12);
  assert.equal(clean[0].id, 'ok-1');
  assert.equal(clean[0].mode, 'ooc');
  assert.equal(clean[0].retryCount, 3);
  assert.equal(clean[0].status, 'retrying');
});
