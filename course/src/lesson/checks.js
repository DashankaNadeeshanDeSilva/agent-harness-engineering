// Grading for a lesson's check items, and the steps a predict item freezes at and reveals.
// Pure functions: no DOM and no storage.

function isIndex(x, count) {
  return Number.isInteger(x) && x >= 0 && x < count;
}

// Right only when the chosen set equals the set of correct options. The feedback lists
// every chosen option and every correct option that was missed, in option order.
export function grade(item, chosen) {
  const options = (item && item.options) || [];
  const picked = new Set((Array.isArray(chosen) ? chosen : []).filter((i) => isIndex(i, options.length)));
  let right = true;
  const feedback = [];
  options.forEach((option, index) => {
    const correct = option.correct === true;
    if (picked.has(index) !== correct) right = false;
    if (picked.has(index) || correct) feedback.push({ index, correct, why: option.why });
  });
  return { right, feedback };
}

// True when every item id is in doneIds and there is at least one item.
export function lessonPassed(items, doneIds) {
  if (!Array.isArray(items) || !items.length) return false;
  const done = new Set(doneIds || []);
  return items.every((item) => done.has(item.id));
}

// 'done' when there is at least one item and every item is done; 'reopened' when the lesson
// was passed earlier but an item is now open (a check was added); 'open' otherwise.
export function lessonStatus(items, doneIds, passed) {
  if (lessonPassed(items, doneIds)) return 'done';
  return passed && Array.isArray(items) && items.length ? 'reopened' : 'open';
}

function itemName(item) {
  return item && item.id ? `predict item '${item.id}'` : 'predict item';
}

// The 1-based step a predict item freezes at (the step before `before`) and the step it
// reveals (`before` itself).
export function predictSteps(run, item) {
  const before = item ? item.before : undefined;
  const index = ((run && run.steps) || []).findIndex((s) => s.id === before);
  if (index < 0) throw new Error(`${itemName(item)}: no step '${before}'`);
  if (index === 0) throw new Error(`${itemName(item)}: '${before}' is the first step; a prediction needs a step before it`);
  return { freezeAt: index, reveal: index + 1 };
}

// The words a check shows after an attempt: a title, then one line per option in the
// feedback, saying whether it was chosen and whether it is right, with its why.
export function explain(item, chosen) {
  const { right, feedback } = grade(item, chosen);
  const picked = new Set(Array.isArray(chosen) ? chosen : []);
  const lines = feedback.map(({ index, correct, why }) => {
    const text = item.options[index].text;
    let mark;
    let label;
    if (!picked.has(index)) {
      mark = 'missed';
      label = `You missed “${text}”: it is right.`;
    } else if (correct) {
      mark = 'chosen-right';
      label = `You chose “${text}”: right.`;
    } else {
      mark = 'chosen-wrong';
      label = `You chose “${text}”: not right.`;
    }
    return { index, mark, label, why };
  });
  return { title: right ? 'Right.' : 'Not quite. Change your answer and check again.', lines };
}

// True when this answer makes the lesson pass for the first time.
export function passesNow(items, doneIds, alreadyPassed) {
  return !alreadyPassed && lessonPassed(items, doneIds);
}
