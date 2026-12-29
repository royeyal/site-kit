import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setUpSwipe } from '../src/swipe.js';

/** Just enough of a line: 300px wide, with one button at its start (80px) and two
    at its end (160px). It starts in the middle once it is measured. */
function pretendLine({ direction = 'ltr' } = {}) {
  const sign = direction === 'rtl' ? -1 : 1;
  const button = (name) => ({
    name,
    isIn: false,
    toggleAttribute(_, on) {
      this.isIn = on;
    },
  });
  const [pin, edit, remove] = ['pin', 'edit', 'remove'].map(button);
  const sides = [
    { dataset: { side: 'start' }, children: [pin] },
    { dataset: { side: 'end' }, children: [edit, remove] },
  ];
  const line = {
    dataset: {},
    querySelector: () => slide,
    querySelectorAll: () => sides,
  };
  const slide = {
    dataset: {},
    offsetWidth: 300,
    scrollLeft: 0,
    firstElementChild: { offsetWidth: 80 },
    lastElementChild: { offsetWidth: 160 },
    closest: () => line,
    matches: () => true,
    scrollTo({ left }) {
      this.scrollLeft = left;
    },
  };
  const listeners = {};
  const host = {
    querySelectorAll: (selector) =>
      selector === '[data-swiped]'
        ? 'swiped' in line.dataset
          ? [line]
          : []
        : 'seen' in slide.dataset
          ? []
          : [slide],
    addEventListener: (type, listener) => (listeners[type] = listener),
  };
  let measure;
  Object.assign(globalThis, {
    getComputedStyle: () => ({ direction }),
    document: {
      addEventListener: (type, listener) => (listeners[type] = listener),
    },
    MutationObserver: class {
      observe() {}
    },
    ResizeObserver: class {
      constructor(callback) {
        measure = () => callback([{ target: slide }]);
      }
      observe() {}
    },
  });
  const swipe = setUpSwipe(host); // it is measured at once
  /** More than 0 is towards the end. */
  const pull = (x) => {
    slide.scrollLeft = (80 + x) * sign;
    listeners.scroll({ target: slide });
    return [pin, edit, remove].filter((b) => b.isIn).map((b) => b.name);
  };
  const touchBeside = () =>
    listeners.touchstart({ target: { closest: () => null } });
  return { line, slide, swipe, pull, measure, touchBeside };
}

test('a line starts in the middle, in both directions of writing', () => {
  const { slide, swipe, line } = pretendLine();
  assert.equal(slide.scrollLeft, 80);
  assert.equal(swipe.isOpen(line), false);
  assert.equal(pretendLine({ direction: 'rtl' }).slide.scrollLeft, -80);
});

test('the buttons come one after the other, the one at the edge first', () => {
  for (const direction of ['ltr', 'rtl']) {
    const { line, pull } = pretendLine({ direction });
    assert.deepEqual(pull(20), []);
    assert.equal(line.dataset.swiped, 'end');
    assert.deepEqual(pull(60), ['remove']);
    assert.ok(!('full' in line.dataset));
    assert.deepEqual(pull(160), ['edit', 'remove']);
    assert.ok('full' in line.dataset);
  }
});

test('they are gone before the line touches them on its way back', () => {
  const { line, pull } = pretendLine();
  pull(160);
  assert.deepEqual(pull(130), ['remove']);
  assert.deepEqual(pull(60), []);
  pull(0);
  assert.ok(!('swiped' in line.dataset));
  assert.deepEqual(pull(60), ['remove']); // and the next time as the first
});

test('the other side has its own', () => {
  const { line, pull } = pretendLine();
  assert.deepEqual(pull(-80), ['pin']);
  assert.equal(line.dataset.swiped, 'start');
});

test('a touch beside it closes it, and measuring again leaves it open', () => {
  const { slide, swipe, line, pull, measure, touchBeside } = pretendLine();
  pull(160);
  measure();
  assert.equal(swipe.offset(line), 160);
  assert.equal(swipe.isOpen(line), true);
  touchBeside();
  assert.equal(slide.scrollLeft, 80);
});
