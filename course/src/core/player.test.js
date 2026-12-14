import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPEEDS, autoDelayMs, createPlayer } from './player.js';

const STEPS = [
  { caption: 'one', events: [1] },
  { caption: 'two two', events: [1, 2] },
  { caption: 'three three three', events: [] },
  { caption: 'four', events: [1, 2, 3] },
];

// A fake timer that records (fn, ms) and lets the test fire or inspect each one.
function fakeTimer() {
  const timers = [];
  return {
    timers,
    setTimer(fn, ms) {
      const t = { fn, ms, cleared: false, fired: false };
      timers.push(t);
      return t;
    },
    clearTimer(t) {
      if (t) t.cleared = true;
    },
    pending() {
      return timers.filter((t) => !t.cleared && !t.fired);
    },
    fire() {
      const live = this.pending();
      assert.equal(live.length, 1, 'exactly one timer is pending');
      live[0].fired = true;
      live[0].fn();
    },
  };
}

function setup(steps = STEPS) {
  const clock = fakeTimer();
  const calls = [];
  const player = createPlayer({
    steps,
    onChange: (state, reason) => calls.push({ state, reason }),
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
  });
  return { player, clock, calls };
}

test('SPEEDS', () => {
  assert.deepEqual(SPEEDS, [0.5, 1, 1.5, 2]);
});

test('autoDelayMs divides the clamped delay by the speed', () => {
  assert.equal(autoDelayMs({ caption: 'x'.repeat(50), events: [1, 2] }, 2), 2300);
});

test('autoDelayMs clamps a very long caption to 12000 at speed 1', () => {
  assert.equal(autoDelayMs({ caption: 'x'.repeat(5000), events: [] }, 1), 12000);
});

test('autoDelayMs clamps a short step up to 2000', () => {
  assert.equal(autoDelayMs({ caption: '', events: [] }, 1), 2000);
});

test('a new player is at index 0, paused, at speed 1', () => {
  const { player, calls } = setup();
  assert.deepEqual(player.state(), { index: 0, playing: false, speed: 1 });
  assert.equal(calls.length, 0);
});

test('rule: index stays within 0 … steps.length − 1', () => {
  const { player } = setup();
  for (let i = 0; i < 10; i += 1) player.next();
  assert.equal(player.state().index, STEPS.length - 1);
  for (let i = 0; i < 10; i += 1) player.back();
  assert.equal(player.state().index, 0);
});

test('rule: next at the end changes nothing and does not call onChange', () => {
  const { player, calls } = setup();
  player.goto(3);
  calls.length = 0;
  player.next();
  assert.deepEqual({ state: player.state(), calls }, { state: { index: 3, playing: false, speed: 1 }, calls: [] });
});

test('rule: back at the start changes nothing and does not call onChange', () => {
  const { player, calls } = setup();
  player.back();
  assert.deepEqual({ state: player.state(), calls }, { state: { index: 0, playing: false, speed: 1 }, calls: [] });
});

test('rule: play at the last step restarts from index 0', () => {
  const { player, calls } = setup();
  player.goto(3);
  player.play();
  assert.deepEqual(calls.at(-1), { state: { index: 0, playing: true, speed: 1 }, reason: 'play' });
});

test('rule: while playing, each step schedules the next with autoDelayMs', () => {
  const { player, clock } = setup();
  player.setSpeed(2);
  player.play();
  clock.fire();
  assert.deepEqual(
    clock.timers.map((t) => t.ms),
    [autoDelayMs(STEPS[0], 2), autoDelayMs(STEPS[1], 2)],
  );
});

test('rule: an auto step moves forward one step with reason auto', () => {
  const { player, clock, calls } = setup();
  player.play();
  clock.fire();
  assert.deepEqual(calls.at(-1), { state: { index: 1, playing: true, speed: 1 }, reason: 'auto' });
});

test('rule: reaching the last step stops playing and leaves no timer', () => {
  const { player, clock, calls } = setup();
  player.play();
  clock.fire();
  clock.fire();
  clock.fire();
  assert.deepEqual(
    { last: calls.at(-1), pending: clock.pending().length },
    { last: { state: { index: 3, playing: false, speed: 1 }, reason: 'auto' }, pending: 0 },
  );
});

for (const [name, act, index] of [
  ['next', (p) => p.next(), 2],
  ['back', (p) => p.back(), 0],
  ['goto', (p) => p.goto(2), 2],
  ['replay', (p) => p.replay(), 1],
]) {
  test(`rule: ${name} stops playing and cancels the timer`, () => {
    const { player, clock, calls } = setup();
    player.play();
    clock.fire(); // now at index 1, playing
    act(player);
    assert.deepEqual(
      { last: calls.at(-1), pending: clock.pending().length },
      { last: { state: { index, playing: false, speed: 1 }, reason: name }, pending: 0 },
    );
  });
}

test('replay keeps the current step, stops playing and reports replay', () => {
  const { player, clock, calls } = setup();
  player.goto(3);
  player.replay();
  assert.deepEqual(
    { last: calls.at(-1), pending: clock.pending().length },
    { last: { state: { index: 3, playing: false, speed: 1 }, reason: 'replay' }, pending: 0 },
  );
});

test('rule: goto clamps out-of-range and non-integer values', () => {
  const { player } = setup();
  const seen = [];
  for (const v of [99, -4, 1.7, NaN, Infinity, -Infinity, '2', undefined, null, 'x']) {
    player.goto(v);
    seen.push(player.state().index);
  }
  assert.deepEqual(seen, [3, 0, 1, 0, 3, 0, 2, 0, 0, 0]);
});

test('next, back and goto report their reasons', () => {
  const { player, calls } = setup();
  player.next();
  player.back();
  player.goto(2);
  assert.deepEqual(calls.map((c) => [c.reason, c.state.index]), [['next', 1], ['back', 0], ['goto', 2]]);
});

test('pause stops playing, cancels the timer and reports pause', () => {
  const { player, clock, calls } = setup();
  player.play();
  player.pause();
  assert.deepEqual(
    { last: calls.at(-1), pending: clock.pending().length },
    { last: { state: { index: 0, playing: false, speed: 1 }, reason: 'pause' }, pending: 0 },
  );
});

test('pause while paused does not call onChange', () => {
  const { player, calls } = setup();
  player.pause();
  assert.equal(calls.length, 0);
});

test('play while playing does not schedule a second timer', () => {
  const { player, clock, calls } = setup();
  player.play();
  player.play();
  assert.deepEqual({ timers: clock.timers.length, calls: calls.length }, { timers: 1, calls: 1 });
});

test('toggle plays then pauses', () => {
  const { player, calls } = setup();
  player.toggle();
  player.toggle();
  assert.deepEqual(calls.map((c) => [c.reason, c.state.playing]), [['play', true], ['pause', false]]);
});

test('setSpeed while playing reschedules with the new delay', () => {
  const { player, clock, calls } = setup();
  player.play();
  player.setSpeed(0.5);
  assert.deepEqual(
    {
      last: calls.at(-1),
      pending: clock.pending().map((t) => t.ms),
    },
    {
      last: { state: { index: 0, playing: true, speed: 0.5 }, reason: 'speed' },
      pending: [autoDelayMs(STEPS[0], 0.5)],
    },
  );
});

test('setSpeed ignores a speed that is not in SPEEDS', () => {
  const { player, calls } = setup();
  player.setSpeed(3);
  player.setSpeed('fast');
  assert.deepEqual({ speed: player.state().speed, calls: calls.length }, { speed: 1, calls: 0 });
});

test('destroy cancels the timer and later calls do nothing', () => {
  const { player, clock, calls } = setup();
  player.play();
  player.destroy();
  const before = calls.length;
  player.next();
  player.play();
  assert.deepEqual({ pending: clock.pending().length, calls: calls.length }, { pending: 0, calls: before });
});

test('a player with one step never starts playing', () => {
  const { player, clock } = setup([{ caption: 'only', events: [] }]);
  player.play();
  assert.deepEqual({ state: player.state(), timers: clock.timers.length }, { state: { index: 0, playing: false, speed: 1 }, timers: 0 });
});

test('state() returns a copy', () => {
  const { player } = setup();
  player.state().index = 3;
  assert.equal(player.state().index, 0);
});
