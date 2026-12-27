import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setUpSheet } from '../src/sheet.js';

/** Just enough of an element: a sheet of 600px that remembers its listeners. */
function pretendSheet({ scrollTop = 0, enabled = true } = {}) {
  const listeners = {};
  const sheet = {
    scrollTop,
    offsetHeight: 600,
    style: {},
    addEventListener: (type, listener) => (listeners[type] = listener),
  };
  let closed = 0;
  setUpSheet(sheet, { enabled: () => enabled, onClose: () => closed++ });
  const send = (type, y, timeStamp) =>
    listeners[type]({
      type,
      timeStamp,
      touches: [{ clientX: 0, clientY: y }],
      target: { closest: () => null },
      preventDefault() {},
    });
  /** Down to `far` in ten steps, and then it lets go. */
  const swipe = (far, time) => {
    send('touchstart', 0, 0);
    for (let i = 1; i <= 10; i++)
      send('touchmove', (far * i) / 10, (time * i) / 10);
    send('touchend', far, time);
    return closed;
  };
  return { sheet, swipe };
}

test('a long pull puts the sheet away', () => {
  assert.equal(pretendSheet().swipe(300, 2000), 1);
});

test('a short, slow pull puts it back where it was', () => {
  const { sheet, swipe } = pretendSheet();
  assert.equal(swipe(100, 2000), 0);
  assert.equal(sheet.style.translate, '');
});

test('a short flick puts it away too', () => {
  assert.equal(pretendSheet().swipe(100, 100), 1);
});

test('nothing happens while it scrolls, or when it is no sheet', () => {
  assert.equal(pretendSheet({ scrollTop: 50 }).swipe(300, 2000), 0);
  assert.equal(pretendSheet({ enabled: false }).swipe(300, 2000), 0);
});
