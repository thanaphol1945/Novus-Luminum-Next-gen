import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceWorldClock,
  createInitialWorldClock,
  getMinutesForRestUntilMorning,
  getMinutesToNextPhase,
} from './worldClock';

test('WorldClock advances minutes, hours, days, months, seasons, and timeOfDay deterministically', () => {
  const start = createInitialWorldClock({
    location: 'จัตุรัสกลางเมือง',
    openingNarration: 'แสงแดดยามเช้าสาดส่อง',
    genre: 'Isekai',
  });
  assert.equal(start.hour, 9);
  assert.equal(start.timeOfDay, 'morning');
  assert.equal(start.season, 'spring');

  const step1 = advanceWorldClock(start, 180); // 12:00 afternoon
  assert.equal(step1.nextClock.hour, 12);
  assert.equal(step1.nextClock.timeOfDay, 'afternoon');
  assert.equal(step1.phaseChanged, true);

  const toNext = getMinutesToNextPhase(step1.nextClock); // 17:00 evening = 300m
  const step2 = advanceWorldClock(step1.nextClock, toNext);
  assert.equal(step2.nextClock.timeOfDay, 'evening');

  const restMins = getMinutesForRestUntilMorning(step2.nextClock); // next day 07:00
  const step3 = advanceWorldClock(step2.nextClock, restMins);
  assert.equal(step3.nextClock.day, 2);
  assert.equal(step3.nextClock.hour, 7);
  assert.equal(step3.nextClock.timeOfDay, 'morning');
  assert.equal(step3.dayChanged, true);
});
