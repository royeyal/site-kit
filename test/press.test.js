import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onPress } from '../src/press.js';

/** Just enough of a list with one button in it. */
function pretendList() {
  const listeners = {};
  const button = { closest: () => button };
  const beside = { closest: () => null };
  const pressed = [];
  onPress(
    { addEventListener: (type, listener) => (listeners[type] = listener) },
    'button',
    (element) => pressed.push(element)
  );
  const send = (type, timeStamp, more = {}) =>
    listeners[type]({
      timeStamp,
      target: button,
      pointerType: 'touch',
      isPrimary: true,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      ...more,
    });
  return { send, beside, times: () => pressed.length };
}

test('two quick presses are two, also without a click for the second', () => {
  const { send, times } = pretendList();
  send('pointerdown', 1000);
  send('pointerup', 1060);
  send('click', 1070); // the same press
  send('pointerdown', 1200);
  send('pointerup', 1260);
  assert.equal(times(), 2);
});

test('a mouse and the keyboard click, also right after the page opened', () => {
  const { send, times } = pretendList();
  send('pointerdown', 100, { pointerType: 'mouse' });
  send('pointerup', 150, { pointerType: 'mouse' });
  assert.equal(times(), 0);
  send('click', 150);
  assert.equal(times(), 1);
});

test('scrolling, moving away, holding, or a press beside it is no press', () => {
  const { send, beside, times } = pretendList();
  send('pointerdown', 1000);
  send('pointercancel', 1050);
  send('pointerup', 1060);
  send('pointerdown', 2000);
  send('pointerup', 2050, { clientY: 11 });
  send('pointerdown', 3000);
  send('pointerup', 3501);
  send('pointerdown', 4000, { target: beside });
  send('pointerup', 4050, { target: beside });
  send('pointerdown', 5000);
  send('pointerup', 5050, { pointerId: 2 });
  assert.equal(times(), 0);
});
