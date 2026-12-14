// Step player: holds the current step index, plays steps on a timer, and reports every
// change through onChange(state, reason). The timer functions are injectable for tests.

export const SPEEDS = [0.5, 1, 1.5, 2];

export function autoDelayMs(snap, speed) {
  const caption = snap && typeof snap.caption === 'string' ? snap.caption.length : 0;
  const events = snap && Array.isArray(snap.events) ? snap.events.length : 0;
  const ms = Math.min(12000, Math.max(2000, 1400 + 40 * caption + 600 * events));
  return ms / (SPEEDS.includes(speed) ? speed : 1);
}

export function createPlayer({ steps, onChange = () => {}, setTimer = setTimeout, clearTimer = clearTimeout }) {
  const list = Array.isArray(steps) ? steps : [];
  const lastIndex = Math.max(0, list.length - 1);
  let index = 0;
  let playing = false;
  let speed = 1;
  let timer = null;
  let destroyed = false;

  function state() {
    return { index, playing, speed };
  }

  function emit(reason) {
    onChange(state(), reason);
  }

  function cancel() {
    if (timer !== null) clearTimer(timer);
    timer = null;
  }

  function stop() {
    cancel();
    playing = false;
  }

  function schedule() {
    cancel();
    timer = setTimer(tick, autoDelayMs(list[index], speed));
  }

  function tick() {
    timer = null;
    if (destroyed || !playing) return;
    index = Math.min(lastIndex, index + 1);
    if (index >= lastIndex) playing = false;
    emit('auto');
    if (playing) schedule();
  }

  function clamp(i) {
    let n = Number(i);
    if (Number.isNaN(n)) n = 0;
    return Math.min(lastIndex, Math.max(0, Math.trunc(n)));
  }

  function next() {
    if (destroyed || index >= lastIndex) return;
    stop();
    index += 1;
    emit('next');
  }

  function back() {
    if (destroyed || index <= 0) return;
    stop();
    index -= 1;
    emit('back');
  }

  function goto(i) {
    if (destroyed) return;
    stop();
    index = clamp(i);
    emit('goto');
  }

  function play() {
    if (destroyed || playing || lastIndex === 0) return;
    if (index >= lastIndex) index = 0;
    playing = true;
    emit('play');
    schedule();
  }

  function pause() {
    if (destroyed || !playing) return;
    stop();
    emit('pause');
  }

  function toggle() {
    if (playing) pause();
    else play();
  }

  // Replays the current step's animation: the index stays where it is.
  function replay() {
    if (destroyed) return;
    stop();
    emit('replay');
  }

  function setSpeed(s) {
    if (destroyed || !SPEEDS.includes(s) || s === speed) return;
    speed = s;
    emit('speed');
    if (playing) schedule();
  }

  function destroy() {
    stop();
    destroyed = true;
  }

  return { state, next, back, goto, play, pause, toggle, replay, setSpeed, destroy };
}
