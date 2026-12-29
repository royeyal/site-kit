import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setUpSorting } from '../src/sorting.js';

const HEIGHT = 40;

/** Just enough of a list: four rows of 40px, each with a handle. Reduced motion,
    so a row lands at once, and no frames, so nothing scrolls along. */
function pretendList(t, options = {}) {
  globalThis.matchMedia = () => ({ matches: true });
  globalThis.requestAnimationFrame = () => {};
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => {
    delete globalThis.matchMedia;
    delete globalThis.requestAnimationFrame;
  });

  const classes = () => {
    const names = new Set();
    return {
      add: (name) => names.add(name),
      remove: (name) => names.delete(name),
      has: (name) => names.has(name),
    };
  };
  const focused = [];
  const makeRow = (key) => {
    const row = {
      key,
      offsetHeight: HEIGHT,
      style: {},
      classList: classes(),
      contains: (target) => target.row === row,
      querySelector: () => ({ focus: () => focused.push(key) }),
      getBoundingClientRect: () => ({ top: 0 }),
    };
    return row;
  };
  const listeners = {};
  const host = {
    children: ['a', 'b', 'c', 'd'].map(makeRow),
    classList: classes(),
    setPointerCapture() {},
    addEventListener: (type, listener) => (listeners[type] = listener),
  };
  const scroller = {
    scrollTop: 0,
    getBoundingClientRect: () => ({ top: 0, bottom: 1000 }),
  };
  const saved = [];
  let ends = 0;
  const { isBusy } = setUpSorting({
    host,
    scroller,
    handle: '.handle',
    keyOf: (row) => row.key,
    onSort(keys) {
      saved.push(keys.join(''));
      host.children = keys.map(makeRow); // drawn again
    },
    onEnd: () => ends++,
    ...options,
  });

  const row = (key) => host.children.find((e) => e.key === key);
  const send = (type, key, more = {}) => {
    const event = {
      type,
      timeStamp: 1000,
      button: 0,
      pointerId: 1,
      pointerType: 'touch',
      clientY: 0,
      target: {
        row: row(key),
        closest: () => (more.onHandle ? {} : null),
      },
      stopped: false,
      preventDefault() {},
      stopPropagation: () => (event.stopped = true),
      ...more,
    };
    listeners[type](event);
    return event;
  };
  const wait = (ms) => t.mock.timers.tick(ms);
  return {
    host,
    row,
    send,
    wait,
    saved,
    focused,
    isBusy,
    ends: () => ends,
  };
}

test('the others make room, and the new order is saved once it lands', (t) => {
  const { host, row, send, wait, saved, isBusy } = pretendList(t);
  send('pointerdown', 'a', { onHandle: true });
  assert.ok(host.classList.has('sorting') && isBusy());
  send('pointermove', 'a', { clientY: 2 * HEIGHT });
  assert.deepEqual(
    ['a', 'b', 'c', 'd'].map((key) => row(key).style.translate),
    ['0 80px', '0 -40px', '0 -40px', '0 0px']
  );
  send('pointerup', 'a', { clientY: 2 * HEIGHT });
  assert.deepEqual(saved, []);
  wait(0);
  assert.deepEqual(saved, ['bcad']);
  assert.ok(!host.classList.has('sorting') && !isBusy());
});

test('up works too, and past the end it is the last place', (t) => {
  const { send, wait, saved } = pretendList(t);
  send('pointerdown', 'c', { onHandle: true });
  send('pointermove', 'c', { clientY: -500 });
  send('pointerup', 'c');
  wait(0);
  assert.deepEqual(saved, ['cabd']);
});

test('a finger beside the handle has to hold first, or it scrolls', (t) => {
  const { send, wait, saved, isBusy } = pretendList(t);
  send('pointerdown', 'a');
  send('pointermove', 'a', { clientY: 20 });
  wait(300);
  assert.ok(!isBusy());
  send('pointerup', 'a');

  send('pointerdown', 'a');
  wait(300);
  assert.ok(isBusy());
  send('pointermove', 'a', { clientY: HEIGHT });
  send('pointerup', 'a');
  wait(0);
  assert.deepEqual(saved, ['bacd']);
});

test('a mouse takes the row anywhere, but a click stays a click', (t) => {
  const { send, wait, saved, isBusy } = pretendList(t);
  const mouse = { pointerType: 'mouse' };
  send('pointerdown', 'a', mouse);
  send('pointermove', 'a', { ...mouse, clientY: 3 });
  send('pointerup', 'a', mouse);
  assert.ok(!isBusy());
  assert.equal(send('click', 'a').stopped, false);

  send('pointerdown', 'a', mouse);
  send('pointermove', 'a', { ...mouse, clientY: HEIGHT });
  send('pointerup', 'a', mouse);
  assert.equal(send('click', 'a', { timeStamp: 1010 }).stopped, true);
  wait(0);
  assert.deepEqual(saved, ['bacd']);
});

test('nothing is saved when it goes back, or the system takes over', (t) => {
  const { send, wait, saved, ends } = pretendList(t);
  send('pointerdown', 'a', { onHandle: true });
  send('pointermove', 'a', { clientY: HEIGHT });
  send('pointermove', 'a', { clientY: 0 });
  send('pointerup', 'a');
  wait(0);
  send('pointerdown', 'a', { onHandle: true });
  send('pointermove', 'a', { clientY: HEIGHT });
  send('pointercancel', 'a');
  wait(0);
  assert.deepEqual(saved, []);
  assert.equal(ends(), 2); // but what waited can be drawn
});

test('the next drag finishes the one before', (t) => {
  const { send, wait, saved } = pretendList(t);
  send('pointerdown', 'a', { onHandle: true });
  send('pointermove', 'a', { clientY: HEIGHT });
  send('pointerup', 'a');
  send('pointerdown', 'd', { onHandle: true });
  assert.deepEqual(saved, ['bacd']);
  send('pointermove', 'd', { clientY: -HEIGHT });
  send('pointerup', 'd');
  wait(0);
  assert.deepEqual(saved, ['bacd', 'badc']);
});

test('the arrow keys move it one place, and it keeps the focus', (t) => {
  const { send, saved, focused } = pretendList(t);
  send('keydown', 'a', { key: 'ArrowUp', onHandle: true }); // the first already
  send('keydown', 'a', { key: 'ArrowDown' }); // not on the handle
  assert.deepEqual(saved, []);
  send('keydown', 'a', { key: 'ArrowDown', onHandle: true });
  assert.deepEqual(saved, ['bacd']);
  assert.deepEqual(focused, ['a']);
});

test('nothing moves while it is off', (t) => {
  const { send, isBusy, saved } = pretendList(t, { enabled: () => false });
  send('pointerdown', 'a', { onHandle: true });
  assert.ok(!isBusy());
  send('keydown', 'a', { key: 'ArrowDown', onHandle: true });
  assert.deepEqual(saved, []);
});
