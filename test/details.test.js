import assert from 'node:assert/strict';
import { test } from 'node:test';

let isCalm = false;
let isTouch = false;
globalThis.matchMedia = (query) => ({
  get matches() {
    return query.includes('hover') ? isTouch : isCalm;
  },
});
globalThis.Node = { DOCUMENT_POSITION_FOLLOWING: 4 };
const scrolls = [];
globalThis.scrollBy = ({ top }) => scrolls.push(top);
globalThis.getComputedStyle = () => ({
  paddingBottom: '4px',
  borderBottomWidth: '1px',
});
const { openSoftly } = await import('../src/details.js');
const soon = () => new Promise((done) => setTimeout(done, 5));

/** Just enough of a page with one <details>: 50px closed, and 250px open. With
    `others` there are more on that page. */
function pretend({ name = '', others = [] } = {}) {
  let press;
  const moves = [];
  const details = {
    name,
    removeAttribute: () => (details.name = ''),
    getRootNode: () => ({
      querySelectorAll: () => [...others, details].filter((d) => d.open),
    }),
    open: false,
    dataset: {},
    now: null, // how tall it is on its way
    matches: (selector) => selector === 'details',
    getBoundingClientRect: () => ({
      top:
        100 +
        others.reduce((n, d) => n + (d !== details && d.open ? 200 : 0), 0),
      height: details.now ?? (details.open ? 250 : 50),
    }),
    // 45px tall, and with what is below it 50
    querySelector: () => ({
      getBoundingClientRect: () => ({
        bottom: details.getBoundingClientRect().top + 45,
      }),
    }),
    compareDocumentPosition: () => 4, // the others are above the pressed one
    animate(frames) {
      const move = { heights: frames.map((f) => f.height) };
      move.finished = new Promise((done, stop) => {
        move.end = () => {
          details.now = parseFloat(move.heights[1]); // it is held there
          done();
        };
        move.cancel = () => {
          move.openWhenLetGo = details.open;
          details.now = null;
          stop(new Error('cancelled'));
        };
      });
      moves.push(move);
      return move;
    },
  };
  const summary = { parentElement: details };
  openSoftly({ addEventListener: (type, listener) => (press = listener) });
  const click = (within = '') => {
    const event = {
      defaultPrevented: false,
      preventDefault: () => (event.defaultPrevented = true),
      target: {
        closest: (selector) =>
          selector === 'summary' ? summary : within ? {} : null,
      },
    };
    press(event);
    return event;
  };
  return { details, moves, click };
}

test('it opens at once, and grows', async () => {
  const { details, moves, click } = pretend();
  assert.equal(click().defaultPrevented, true);
  assert.equal(details.open, true);
  assert.deepEqual(moves[0].heights, ['50px', '250px']);
  moves[0].end();
  await soon();
  assert.equal(details.open, true);
});

test('it stays open until it has shrunk', async () => {
  const { details, moves, click } = pretend();
  details.open = true;
  click();
  assert.deepEqual(moves[0].heights, ['250px', '50px']);
  assert.deepEqual([details.open, 'closing' in details.dataset], [true, true]);
  moves[0].end();
  await soon();
  assert.deepEqual(
    [details.open, 'closing' in details.dataset],
    [false, false]
  );
  assert.equal(moves[0].openWhenLetGo, false); // or it would be seen open again
});

test('it is never closed to measure it, or the end of a page would jump', () => {
  const { details, click } = pretend();
  let open = true;
  const values = [];
  Object.defineProperty(details, 'open', {
    get: () => open,
    set: (value) => values.push((open = value)),
  });
  click();
  assert.equal(values.includes(false), false);
});

test('pressed again on its way, it goes back from where it is', async () => {
  const { details, moves, click } = pretend();
  details.open = true;
  click();
  details.now = 120;
  click();
  assert.deepEqual(moves[1].heights, ['120px', '250px']);
  assert.equal('closing' in details.dataset, false);
  await soon(); // the first one is over, and may not close it
  moves[1].end();
  await soon();
  assert.equal(details.open, true);
});

test('a button in the summary, or calm, is left alone', () => {
  const { moves, click } = pretend();
  assert.equal(click('button').defaultPrevented, false);
  isCalm = true;
  assert.equal(click().defaultPrevented, false);
  isCalm = false;
  assert.equal(moves.length, 0);
});

test('one of a group closes while the other opens', async () => {
  const first = pretend({ name: 'phrase' });
  const stranger = pretend({ name: 'word' });
  first.details.open = stranger.details.open = true;
  const second = pretend({
    name: 'phrase',
    others: [first.details, stranger.details],
  });
  second.click();
  assert.deepEqual(first.moves[0].heights, ['250px', '50px']);
  assert.deepEqual(second.moves[0].heights, ['50px', '250px']);
  assert.equal(stranger.moves.length, 0);
  // Without a name, or the browser would close it at once.
  assert.deepEqual([first.details.open, first.details.name], [true, '']);
  first.moves[0].end();
  second.moves[0].end();
  await soon();
  assert.deepEqual([first.details.open, first.details.name], [false, 'phrase']);
  assert.deepEqual(
    [second.details.open, second.details.name],
    [true, 'phrase']
  );
});

test('back to the first one, halfway', async () => {
  const both = [];
  const first = pretend({ name: 'phrase', others: both });
  const second = pretend({ name: 'phrase', others: both });
  both.push(first.details, second.details);
  first.details.open = true;
  second.click();
  first.click(); // which is on its way out
  assert.equal('closing' in first.details.dataset, false);
  assert.equal(first.details.name, 'phrase');
  assert.equal('closing' in second.details.dataset, true);
  first.moves[1].end();
  second.moves[1].end();
  await soon();
  assert.deepEqual([first.details.open, second.details.open], [true, false]);
  assert.equal(second.details.name, 'phrase');
});

test('on a touch screen the one above closes in one step, and the page moves along', () => {
  const first = pretend({ name: 'phrase' });
  first.details.open = true;
  const second = pretend({ name: 'phrase', others: [first.details] });
  isTouch = true;
  second.click();
  isTouch = false;
  assert.deepEqual([first.details.open, first.details.name], [false, 'phrase']);
  assert.equal(first.moves.length, 0);
  assert.deepEqual(scrolls, [-200]);
  assert.deepEqual(second.moves[0].heights, ['50px', '250px']);
});
