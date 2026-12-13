import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, ICE_BATH, fresh, transition, reconcile, secondsLeft, restore, formatTime } from '../timer.js';

test('all apps share the same cooking method durations', () => {
  assert.deepEqual(PRESETS, { soft: 360, medium: 480, hard: 660 });
  assert.equal(ICE_BATH, 120);
  for (const [preset, duration] of Object.entries(PRESETS)) {
    const running = transition(fresh(preset), { type: 'start' }, 1000);
    assert.equal(running.deadline, 1000 + duration * 1000);
  }
});
test('background throttling and device sleep never slow the countdown', () => {
  const running = transition(fresh(), { type: 'start' }, 1000);
  assert.equal(secondsLeft(running, 122400), 239);
  assert.equal(reconcile(running, 360999).status, 'running');
  const expired = reconcile(running, 9000000);
  assert.equal(expired.status, 'alarm');
  assert.equal(expired.deadline, 361000);
  assert.equal(secondsLeft(expired), 0);
  assert.equal(restore(JSON.stringify(running), 9000000).status, 'alarm');
});
test('completion stays unacknowledged across reloads and never starts the bath', () => {
  const run = transition(fresh('medium'), { type: 'start' }, 1000);
  const alarm = reconcile(run, 481000);
  const reload = restore(JSON.stringify(alarm), 900000);
  assert.equal(reload.status, 'alarm');
  assert.equal(reload.phase, 'cook');
  const stopped = transition(reload, { type: 'stop' }, 900000);
  assert.equal(stopped.status, 'finished');
  assert.equal(restore(JSON.stringify(stopped), 990000).status, 'finished');
  const bath = transition(stopped, { type: 'ice' }, 1000000);
  assert.equal(bath.phase, 'ice');
  assert.equal(bath.deadline, 1120000);
  assert.equal(bath.remaining, 120);
  const cold = reconcile(bath, 1120000);
  assert.equal(cold.status, 'alarm');
  assert.equal(transition(cold, { type: 'ice' }).phase, 'ice');
  assert.equal(transition(cold, { type: 'ice' }).status, 'alarm');
});
test('only one phase can run; double start and preset changes cannot replace it', () => {
  const run = transition(fresh(), { type: 'start' }, 1000);
  for (const action of [{ type: 'start' }, { type: 'select', preset: 'hard' }, { type: 'ice' }]) {
    assert.deepEqual(transition(run, action, 2000), run);
  }
  const paused = transition(run, { type: 'pause' }, 61000);
  assert.equal(paused.remaining, 300);
  assert.equal(secondsLeft(paused, 999999), 300);
  const resumed = transition(paused, { type: 'resume' }, 700000);
  assert.equal(resumed.deadline, 1000000);
  const ready = transition(resumed, { type: 'reset' });
  assert.deepEqual(ready, fresh());
});
test('an overdue pause or resume must not hide an alarm', () => {
  const run = transition(fresh(), { type: 'start' }, 1000);
  assert.equal(transition(run, { type: 'pause' }, 361000).status, 'alarm');
  assert.equal(transition(run, { type: 'resume' }, 361000).status, 'alarm');
});
test('pausing preserves milliseconds without extending the cooking deadline', () => {
  const run = transition(fresh(), { type: 'start' }, 1000);
  let current = run;
  for (const now of [1500, 1750, 2001, 2999]) {
    const paused = transition(current, { type: 'pause' }, now);
    assert.equal(paused.remaining, (run.deadline - now) / 1000);
    assert.equal(secondsLeft(paused, now), Math.ceil(paused.remaining));
    assert.equal(restore(JSON.stringify(paused), now).remaining, paused.remaining);
    current = transition(paused, { type: 'resume' }, now);
    assert.equal(current.deadline, run.deadline);
  }
  const paused = transition(current, { type: 'pause' }, 3001);
  const resumed = transition(paused, { type: 'resume' }, 9001);
  assert.equal(resumed.deadline, run.deadline + 6000);
  assert.equal(reconcile(resumed, resumed.deadline).status, 'alarm');
});
test('invalid, legacy, or missing storage restores safely', () => {
  for (const raw of [null, '', '{}', 'null', 'not json', JSON.stringify({ ...fresh(), preset: '__proto__' }),
    JSON.stringify({ ...fresh(), status: 'running', deadline: null }),
    JSON.stringify({ ...fresh(), remaining: -5 }),
    JSON.stringify({ ...fresh(), phase: 'ice', remaining: 660 }),
    JSON.stringify({ ...fresh(), status: 'alarm' })]) {
    assert.deepEqual(restore(raw), fresh());
  }
});
test('countdown uses mm:ss and rounds future partial seconds up', () => {
  assert.equal(formatTime(660), '11:00');
  assert.equal(formatTime(9), '00:09');
  assert.equal(formatTime(0), '00:00');
  const run = transition(fresh(), { type: 'start' }, 1000);
  assert.equal(secondsLeft(run, 360001), 1);
});
