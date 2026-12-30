import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isLeaving, setUpPanel } from '../src/panel.js';

const soon = () => new Promise((done) => setTimeout(done, 5));

/** Just enough of an open <dialog>. */
function pretendDialog(animations = []) {
  const listeners = {};
  const dialog = {
    open: true,
    dataset: {},
    getAnimations: () => animations,
    addEventListener: (type, listener) => (listeners[type] = listener),
    close: () => (dialog.open = false),
    closest: () => null,
  };
  const send = (type, event = {}) =>
    listeners[type]({ target: dialog, preventDefault() {}, ...event });
  return { dialog, send };
}
const inside = { closest: () => null };
const dismiss = { closest: () => ({}) };

test('it closes with Escape, its button, or a click beside it', async () => {
  for (const way of [
    (send) => send('cancel'),
    (send) => send('keydown', { key: 'Escape', target: { type: 'search' } }),
    (send) => send('click', { target: dismiss }),
    (send) => {
      send('pointerdown');
      send('click');
    },
  ]) {
    const { dialog, send } = pretendDialog();
    setUpPanel(dialog);
    way(send);
    await soon();
    assert.equal(dialog.open, false);
    assert.equal(isLeaving(dialog), false);
  }
});

test('selecting text that ends outside does not close it', async () => {
  const { dialog, send } = pretendDialog();
  setUpPanel(dialog);
  send('pointerdown', { target: inside });
  send('click');
  await soon();
  assert.equal(dialog.open, true);
});

test('it asks first, and only once at a time', async () => {
  const { dialog, send } = pretendDialog();
  const answers = [];
  const close = setUpPanel(
    dialog,
    () => new Promise((answer) => answers.push(answer))
  );
  send('cancel');
  send('cancel');
  assert.equal(answers.length, 1);
  answers[0](false);
  await soon();
  assert.equal(dialog.open, true);

  send('cancel');
  assert.equal(answers.length, 2);
  answers[1](true);
  await soon();
  assert.equal(dialog.open, false);

  dialog.open = true;
  await close(); // without asking
  assert.equal(answers.length, 2);
  assert.equal(dialog.open, false);
});

test('it closes too when the way out never ends', async () => {
  const { dialog } = pretendDialog([{ finished: new Promise(() => {}) }]);
  const close = setUpPanel(dialog);
  const closed = close();
  assert.equal(isLeaving(dialog), true);
  await closed;
  assert.equal(dialog.open, false);
});

test('a slow way out gets the time it asks for', async () => {
  const { dialog } = pretendDialog([{ finished: new Promise(() => {}) }]);
  const start = performance.now();
  await setUpPanel(dialog, undefined, { longest: 600 })();
  assert.ok(performance.now() - start >= 590);
  assert.equal(dialog.open, false);
});

test('opened again on its way out, it stays open', async () => {
  let finish;
  const way = { finished: new Promise((done) => (finish = done)) };
  const { dialog } = pretendDialog([way]);
  const close = setUpPanel(dialog);
  const first = close();
  delete dialog.dataset.leaving; // what a page does to open it again
  const second = close(); // and it is closed again, before the first one is over
  assert.equal(isLeaving(dialog), true);
  finish();
  assert.deepEqual(await Promise.all([first, second]), [false, true]);
  assert.equal(dialog.open, false);

  dialog.open = true;
  const third = close();
  delete dialog.dataset.leaving;
  assert.equal(await third, false);
  assert.equal(dialog.open, true);
});

test('it can go at once, without its way out', () => {
  const { dialog } = pretendDialog([{ finished: new Promise(() => {}) }]);
  setUpPanel(dialog)({ atOnce: true });
  assert.equal(dialog.open, false);
  assert.equal(isLeaving(dialog), false);
});
