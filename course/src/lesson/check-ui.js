// The lesson's check: one form per item, with its options as radio buttons (one answer) or
// checkboxes (several), a Check answer button and a feedback region that is announced.
// A wrong attempt shows why, for each chosen option and each missed right one, and leaves
// the answer open to change; attempts are unlimited. A right answer is saved with
// store.markCheck. When every item is right for the first time the lesson is passed:
// store.markPassed, then onPassed. "Lesson done" shows only while every current item is
// done; a lesson passed before a check was added shows a note instead, keeps its passed
// record, and calls onPassed (not markPassed) once its new item is answered. A predict item shows a small stage of its own, with no
// controls and no route, frozen on the step before the one asked about; a right answer
// plays that step. Every result is told in words and a drawn mark, never by colour alone.

import { h, svg, clear } from '../core/dom.js';
import { fmtInt } from '../core/format.js';
import { compileRun } from '../core/run.js';
import { createStage } from './stage.js';
import { grade, explain, predictSteps, passesNow, lessonStatus } from './checks.js';

let ids = 0;

const MARKS = {
  right: 'M2.2 6.4 5 9.2 9.8 3',
  wrong: 'M3 3l6 6M9 3l-6 6',
};

function mark(kind) {
  return svg('svg', { class: `chk-ico chk-ico-${kind}`, viewBox: '0 0 12 12', 'aria-hidden': 'true', focusable: 'false' },
    svg('path', { d: MARKS[kind] }));
}

const TAGS = { 'chosen-right': 'Right', 'chosen-wrong': 'Not right', missed: 'Missed' };

function revealText(steps) {
  return `The run at step ${fmtInt(steps.reveal)}, the step you predicted.`;
}

function doneSet(store, lessonId) {
  return new Set(store ? store.checksDone(lessonId) : []);
}

export function createChecks(el, { items, stage: stageDef, store, lessonId, onPassed } = {}) {
  const list = Array.isArray(items) ? items : [];
  const uid = `chk${++ids}`;
  const cleanups = [];

  const tally = h('p', { class: 'chk-tally', 'data-check-tally': '' });
  const doneNote = h('p', { class: 'chk-passed', 'data-lesson-done': '', hidden: true },
    mark('right'), h('span', null, 'Lesson done'),
    h('span', { class: 'chk-passed-t' }, 'Every check is answered right. The course map shows this lesson as passed.'));
  const reopenedNote = h('p', { class: 'chk-tally', 'data-lesson-reopened': '', hidden: true },
    'You passed this lesson before a check was added. Answer the new one to finish it again.');
  const status = h('div', { class: 'chk-status', role: 'status' }, tally, doneNote, reopenedNote);

  const root = h('div', { class: 'checks', 'data-checks': '' });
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

    // ---- the predict item's small stage ----
    let mini = null;
    let steps = null;
    let stageLabel = null;
    const stageHost = item.kind === 'predict' ? h('div', { class: 'chk-stage', 'data-check-stage': '' }) : null;
    if (stageHost && stageDef && Array.isArray(stageDef.steps) && stageDef.steps.length) {
      const run = compileRun(stageDef);
      steps = predictSteps(run, item);   // the build has checked `before`
      stageLabel = h('p', { class: 'chk-stage-l' },
        already ? revealText(steps) : `The run so far, stopped after step ${fmtInt(steps.freezeAt)}.`);
      stageHost.append(stageLabel);
      mini = createStage(stageHost, {
        run, store, initialStep: already ? steps.reveal : steps.freezeAt, controls: false, route: false,
      });
      cleanups.push(() => mini.destroy());
    }

    // ---- prompt and options ----
    const promptId = `${base}-p`;
    const hintId = `${base}-h`;
    const inputs = [];
    const tags = [];
    const options = item.options.map((option, index) => {
      const input = h('input', {
        type: multiple ? 'checkbox' : 'radio', name: base, value: String(index), id: `${base}-o${index}`,
        'aria-describedby': hintId,
      });
      inputs.push(input);
      const tag = h('span', { class: 'chk-tag', hidden: true });
      tags.push(tag);
      return h('li', { class: 'chk-opt', 'data-option': index },
        h('label', { for: `${base}-o${index}` }, input, h('span', { class: 'chk-text' }, option.text), tag));
    });
    const fieldset = h('fieldset', { class: 'chk-set' },
      h('legend', { id: promptId, class: 'chk-prompt' }, item.prompt),
      h('p', { id: hintId, class: 'chk-hint' }, multiple ? 'Choose every answer that is right.' : 'Choose one answer.'),
      h('ul', { class: 'chk-opts' }, options));

    const submit = h('button', { type: 'submit', class: 'go chk-go' }, 'Check answer');
    const feedback = h('div', { class: 'chk-fb', 'aria-live': 'polite', 'data-feedback': '' });
    const form = h('form', {
      class: 'chk', 'data-check': item.id, 'data-kind': item.kind, 'aria-labelledby': promptId, novalidate: true,
    }, stageHost, fieldset, h('div', { class: 'chk-row' }, submit), feedback);

    function chosen() {
      return inputs.filter((input) => input.checked).map((input) => Number(input.value));
    }

    function showTags(lines) {
      tags.forEach((tag) => { tag.hidden = true; tag.textContent = ''; });
      options.forEach((li) => li.removeAttribute('data-fb'));
      for (const line of lines) {
        tags[line.index].hidden = false;
        tags[line.index].textContent = TAGS[line.mark];
        options[line.index].setAttribute('data-fb', line.mark);
      }
    }

    function showFeedback(result, extra) {
      // Native append writes a null child as the text "null": add the extra line only when there is one.
      clear(feedback).append(
        h('p', { class: 'chk-fb-t' }, mark(result.title === 'Right.' ? 'right' : 'wrong'), h('span', null, result.title)),
        h('ul', { class: 'chk-why' }, result.lines.map((line) => h('li', { 'data-fb': line.mark },
          h('b', null, line.label), ' ', line.why))));
      if (extra) feedback.append(h('p', { class: 'chk-fb-x' }, extra));
      showTags(result.lines);
    }

    // Done: the right options are shown chosen, the answer is closed and the button says so.
    function settle() {
      fieldset.disabled = true;
      submit.setAttribute('aria-disabled', 'true');
      submit.textContent = 'Answered';
      form.setAttribute('data-result', 'right');
      form.setAttribute('data-done', '');
    }

    function onSubmit(e) {
      e.preventDefault();
      if (form.hasAttribute('data-done')) return;
      const picked = chosen();
      if (!picked.length) {
        clear(feedback).append(h('p', { class: 'chk-fb-t' }, 'Choose an answer first.'));
        return;
      }
      const { right } = grade(item, picked);
      form.setAttribute('data-result', right ? 'right' : 'wrong');
      if (!right) {
        showFeedback(explain(item, picked));
        return;
      }
      const reveal = mini && steps ? `The stage above now plays step ${fmtInt(steps.reveal)}.` : null;
      showFeedback(explain(item, picked), reveal);
      settle();
      const was = currentStatus();
      if (store) store.markCheck(lessonId, item.id);
      if (mini && steps) {
        stageLabel.textContent = revealText(steps);
        mini.goto(steps.reveal, { animate: true });
      }
      passIfDone(was);
    }
    form.addEventListener('submit', onSubmit);

    if (already) {
      const right = item.options.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0);
      for (const i of right) inputs[i].checked = true;
      clear(feedback).append(h('p', { class: 'chk-fb-t' }, mark('right'), h('span', null, 'Answered right earlier.')),
        h('ul', { class: 'chk-why' }, right.map((i) => h('li', { 'data-fb': 'chosen-right' },
          h('b', null, `“${item.options[i].text}”: right.`), ' ', item.options[i].why))));
      showTags(right.map((index) => ({ index, mark: 'chosen-right' })));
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
    while (cleanups.length) cleanups.pop()();
    root.remove();
  }

  return { destroy };
}
