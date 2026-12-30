import assert from 'node:assert/strict';
import { test } from 'node:test';
import { watchStuck } from '../src/stuck.js';

/** A list with a section at each [top, bottom], in something that scrolls. */
function pretend(places) {
  const sections = places.map(([top, bottom]) => ({
    stuck: false,
    getBoundingClientRect: () => ({ top, bottom }),
    toggleAttribute(name, on) {
      assert.equal(name, 'data-stuck');
      this.stuck = on;
    },
  }));
  let scrolled;
  return {
    sections,
    scroll: () => scrolled(),
    host: { querySelectorAll: () => sections },
    scroller: {
      getBoundingClientRect: () => ({ top: 100 }),
      addEventListener: (_, look) => (scrolled = look),
    },
  };
}
const stuck = ({ sections }) => sections.map((s) => s.stuck);

test('only the section that is passing the top is stuck', () => {
  const list = pretend([
    [-300, 40],
    [40, 260],
    [260, 500],
  ]);
  watchStuck({ ...list, sections: '.shelf' })();
  assert.deepEqual(stuck(list), [false, true, false]);
});

test('a heading in its own place is not stuck', () => {
  const list = pretend([[100, 260]]);
  watchStuck({ ...list, sections: '.shelf' })();
  assert.deepEqual(stuck(list), [false]);
});

test('it looks while you scroll, and a bar can lower the edge', () => {
  const list = pretend([[120, 260]]);
  watchStuck({ ...list, sections: '.shelf', edge: () => 150 });
  assert.deepEqual(stuck(list), [false]);
  list.scroll();
  assert.deepEqual(stuck(list), [true]);
});
