// The lesson's check: one form per item. Its legend is a strip band "Q1" and the prompt; its
// options are whole-row cards with native radio buttons (one answer) or checkboxes (several);
// "Check my answer" grades it and the result is told in a status region. After grading, every
// chosen or right option shows a drawn mark, a word (Right, Not right, Also right) and its
// reason, so a result is never told by colour alone. A wrong answer locks the choice and offers
// "Try again", which clears the marks and the choice; attempts are unlimited. A right answer is
// saved with store.markCheck and the item settles. When every item is right for the first time
// the lesson is passed: store.markPassed, then onPassed. "Lesson done" shows only while every
// current item is done; a lesson passed before a check was added shows a note instead, keeps
// its passed record, and calls onPassed (not markPassed) once its new item is answered. A
// predict item shows the context window as a flat rack, frozen after the step before the one
// asked about; a right answer adds a second rack at that step.

import { h, svg, clear } from '../core/dom.js';
import { fmtInt } from '../core/format.js';
import { compileRun } from '../core/run.js';
import { createFlatRack } from '../panels/rack.js';
import { grade, explain, predictSteps, passesNow, lessonStatus } from './checks.js';

let ids = 0;

const MARKS = {
  right: 'M2.2 6.4 5 9.2 9.8 3',
  wrong: 'M3 3l6 6M9 3l-6 6',
};

function mark(kind) {
  return svg('svg', { class: 'ck-mk', viewBox: '0 0 12 12', 'aria-hidden': 'true', focusable: 'false' },
    svg('path', { d: MARKS[kind] }));
}

const WORDS = { 'chosen-right': 'Right', 'chosen-wrong': 'Not right', missed: 'Also right' };
const WRONG_TITLE = 'Not quite. The note under each option says why.';

function rackAt(run, n, title) {
  return createFlatRack(run.steps[n - 1], { title, job: 'The context window, kept by the harness' });
}

function frozenRack(run, steps) {
  const n = steps.freezeAt;
  return rackAt(run, n, `The run, stopped after step ${fmtInt(n)}: ${run.steps[n - 1].name}`);
}

function revealRack(run, steps) {
  const n = steps.reveal;
  return rackAt(run, n, `Step ${fmtInt(n)}, the step you predicted: ${run.steps[n - 1].name}`);
}

function doneSet(store, lessonId) {
  return new Set(store ? store.checksDone(lessonId) : []);
}

export function createChecks(el, { items, stage: stageDef, store, lessonId, onPassed } = {}) {
  const list = Array.isArray(items) ? items : [];
  const uid = `chk${++ids}`;

  const tally = h('p', { class: 'ck-tally', 'data-check-tally': '' });
  const doneNote = h('p', { class: 'ck-done', 'data-lesson-done': '', hidden: true },
    mark('right'), h('span', null, 'Lesson done'),
    h('span', { class: 'ck-done-t' }, 'Every check is answered right. The course map shows this lesson as passed.'));
  const reopenedNote = h('p', { class: 'ck-tally', 'data-lesson-reopened': '', hidden: true },
    'You passed this lesson before a check was added. Answer the new one to finish it again.');
  // Not a live region: each item's result announces its own answer, and says so when that
  // answer finishes the lesson, so one answer is announced once.
  const status = h('div', { class: 'ck-status' }, tally, doneNote, reopenedNote);

  const root = h('div', { class: 'ck-list', 'data-checks': '' });
  if (list.length) root.append(status);
  el.append(root);

  function isPassed() {
    return Boolean(store && store.isPassed(lessonId));
  }

  function currentStatus() {
    return lessonStatus(list, store ? store.checksDone(lessonId) : [], isPassed());
  }

  // The lesson passes the first time every current item is done: on a right answer, or on
  // mount when the items done already cover them all (an unanswered item was removed or
  // renamed), so a lesson never sticks as not passed with nothing left to answer.
  // A reopened lesson keeps its passed record: finishing it again calls onPassed only.
  // `was` is the status before the answer just saved (none on mount).
  function passIfDone(was) {
    const first = Boolean(store && passesNow(list, store.checksDone(lessonId), isPassed()));
    if (first) store.markPassed(lessonId, new Date().toISOString());
    syncStatus();
    const again = was === 'reopened' && currentStatus() === 'done';
    if ((first || again) && typeof onPassed === 'function') onPassed();
  }

  function syncStatus() {
    const done = doneSet(store, lessonId);
    const n = list.filter((item) => done.has(item.id)).length;
    tally.textContent = `${fmtInt(n)} of ${fmtInt(list.length)} ${list.length === 1 ? 'check' : 'checks'} answered right`;
    const now = currentStatus();
    doneNote.hidden = now !== 'done';
    reopenedNote.hidden = now !== 'reopened';
  }

  function buildItem(item, at) {
    const base = `${uid}-${at}`;
    const multiple = item.multiple === true;
    const already = doneSet(store, lessonId).has(item.id);

    // ---- the predict item's racks ----
    let run = null;
    let steps = null;
    const stageHost = item.kind === 'predict' ? h('div', { class: 'ck-stage', 'data-check-stage': '' }) : null;
    if (stageHost && stageDef && Array.isArray(stageDef.steps) && stageDef.steps.length) {
      run = compileRun(stageDef);
      steps = predictSteps(run, item);   // the build has checked `before`
      stageHost.append(frozenRack(run, steps));
      if (already) stageHost.append(revealRack(run, steps));
    }

    // ---- prompt and options: each option a card, its verdict and reason under it ----
    const promptId = `${base}-p`;
    const hintId = `${base}-h`;
    const rows = item.options.map((option, index) => {
      const id = `${base}-o${index}`;
      const input = h('input', {
        type: multiple ? 'checkbox' : 'radio', name: base, value: String(index), id,
        'aria-describedby': `${hintId} ${id}-v`,
      });
      const word = h('span', { class: 'ck-word' });
      const why = h('span', { class: 'ck-why' });
      const verdict = h('div', { class: 'ck-verdict', id: `${id}-v`, hidden: true }, word, why);
      const li = h('li', { class: 'ck-opt', 'data-option': index },
        h('label', { for: id }, input, h('span', { class: 'ck-text' }, option.text)), verdict);
      return { option, input, word, why, verdict, li };
    });
    const inputs = rows.map((r) => r.input);
    // tabindex -1: focus can land here when a right answer disables the inputs.
    const legend = h('legend', { id: promptId, class: 'ck-legend', tabindex: '-1' },
      h('span', { class: 'ck-q' }, `Q${fmtInt(at + 1)}`), ' ', h('span', { class: 'ck-prompt' }, item.prompt));
    const fieldset = h('fieldset', { class: 'ck-set' },
      legend,
      stageHost,
      h('p', { id: hintId, class: 'ck-hint' }, multiple ? 'Choose every answer that is right.' : 'Choose one answer.'),
      h('ul', { class: 'ck-opts' }, rows.map((r) => r.li)));

    const submit = h('button', { type: 'submit', class: 'ck-go' }, 'Check my answer');
    const again = h('button', { type: 'button', class: 'ck-again', hidden: true }, 'Try again');
    const result = h('div', { class: 'ck-result', role: 'status', 'data-feedback': '' });
    const form = h('form', {
      class: 'ck-item', 'data-check': item.id, 'data-kind': item.kind, 'aria-labelledby': promptId, novalidate: true,
    }, fieldset, h('div', { class: 'ck-row' }, submit, again), result);

    function chosen() {
      return inputs.filter((input) => input.checked).map((input) => Number(input.value));
    }

    // Marks each option in lines (from explain) with its drawn mark, word and reason; clears the rest.
    function showMarks(lines) {
      for (const r of rows) {
        r.verdict.hidden = true;
        clear(r.word);
        clear(r.why);
        r.li.removeAttribute('data-fb');
      }
      for (const line of lines) {
        const r = rows[line.index];
        r.verdict.hidden = false;
        r.word.append(mark(line.mark === 'chosen-wrong' ? 'wrong' : 'right'), WORDS[line.mark]);
        r.why.textContent = r.option.why;
        r.li.setAttribute('data-fb', line.mark);
      }
    }

    function say(kind, title, extra) {
      clear(result).append(h('p', { class: 'ck-result-t' }, kind ? mark(kind) : null, h('span', null, title)));
      if (extra) result.append(h('p', { class: 'ck-result-x' }, extra));
    }

    // Done: the right options are shown chosen, the answer is closed and the button says so.
    function settle() {
      fieldset.disabled = true;
      submit.setAttribute('aria-disabled', 'true');
      submit.textContent = 'Answered';
      again.hidden = true;
      form.setAttribute('data-result', 'right');
      form.setAttribute('data-done', '');
    }

    // A wrong answer stays on show, locked, until the learner presses Try again.
    function lock(on) {
      for (const input of inputs) input.disabled = on;
      submit.hidden = on;
      again.hidden = !on;
    }

    function onSubmit(e) {
      e.preventDefault();
      if (form.hasAttribute('data-done') || form.getAttribute('data-result') === 'wrong') return;
      const picked = chosen();
      if (!picked.length) {
        say(null, 'Choose an answer first.');
        return;
      }
      const { right } = grade(item, picked);
      const { lines } = explain(item, picked);
      showMarks(lines);
      form.setAttribute('data-result', right ? 'right' : 'wrong');
      if (!right) {
        say('wrong', WRONG_TITLE);
        lock(true);
        // Always: the answer may come from Enter on an option (now disabled) or from a click
        // that left focus nowhere (Safari), and focus must not drop to the page.
        if (typeof again.focus === 'function') again.focus();
        return;
      }
      say('right', 'Right.', run && steps ? `The window at step ${fmtInt(steps.reveal)} is shown above.` : null);
      settle();
      // The inputs are disabled now; keep focus in the item, on its question, not the page.
      // The result is announced by its own status region, so focus is not put on it.
      if (typeof legend.focus === 'function') legend.focus();
      const was = currentStatus();
      if (store) store.markCheck(lessonId, item.id);
      if (currentStatus() === 'done') result.append(h('p', { class: 'ck-result-x' }, 'Lesson done: every check is answered right.'));
      if (run && steps) stageHost.append(revealRack(run, steps));
      passIfDone(was);
    }
    form.addEventListener('submit', onSubmit);

    again.addEventListener('click', () => {
      for (const input of inputs) input.checked = false;
      showMarks([]);
      form.removeAttribute('data-result');
      clear(result);
      lock(false);
      if (typeof inputs[0].focus === 'function') inputs[0].focus();
    });

    if (already) {
      const right = item.options.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0);
      for (const i of right) inputs[i].checked = true;
      say('right', 'Answered right earlier.');
      showMarks(right.map((index) => ({ index, mark: 'chosen-right' })));
      settle();
    }
    return form;
  }

  try {
    root.append(...list.map(buildItem));
    passIfDone();
  } catch (err) {
    destroy();
    throw err;
  }

  function destroy() {
    root.remove();
  }

  return { destroy };
}
