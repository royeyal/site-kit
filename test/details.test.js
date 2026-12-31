import assert from 'node:assert/strict';
import { test } from 'node:test';

let isCalm = false;
globalThis.matchMedia = () => ({
  get matches() {
    return isCalm;
  },
});
globalThis.getComputedStyle = () => ({
  paddingBottom: '4px',
  borderBottomWidth: '1px',
});
const { openSoftly } = await import('../src/details.js');
const soon = () => new Promise((done) => setTimeout(done, 5));

/** Just enough of a page with one <details>: 50px closed, and 250px open. */
function pretend() {
  let press;
  const moves = [];
  const details = {
    open: false,
    dataset: {},
    now: null, // how tall it is on its way
    matches: (selector) => selector === 'details',
    getBoundingClientRect: () => ({
      top: 100,
      height: details.now ?? (details.open ? 250 : 50),
    }),
    // 45px tall, and with what is below it 50
    querySelector: () => ({ getBoundingClientRect: () => ({ bottom: 145 }) }),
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
