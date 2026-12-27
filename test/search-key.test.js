import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setUpSearchKey } from '../src/search-key.js';

/** Presses a key and says whether that led to the search. */
function press(event, { typing = false, dialog = null } = {}) {
  let listener;
  const did = [];
  globalThis.document = {
    addEventListener: (_, fn) => (listener = fn),
    querySelector: () => dialog,
  };
  setUpSearchKey({
    focus: () => did.push('focus'),
    select: () => did.push('select'),
  });
  listener({
    target: { closest: () => (typing ? {} : null) },
    preventDefault: () => did.push('prevent'),
    ...event,
  });
  delete globalThis.document;
  return did.join(' ');
}
const YES = 'prevent focus select';

test('/ goes to the search, also with a Hebrew keyboard', () => {
  assert.equal(press({ key: '/', code: 'Slash' }), YES);
  assert.equal(press({ key: '.', code: 'Slash' }), YES);
  assert.equal(press({ key: '/', code: 'KeyQ' }), YES);
});

test('other keys do nothing', () => {
  assert.equal(press({ key: '?', code: 'Slash', shiftKey: true }), '');
  assert.equal(press({ key: '.', code: 'Period' }), '');
  assert.equal(press({ key: '/', code: 'Slash', metaKey: true }), '');
});

test('in a field, or with a dialog open, it is only a letter', () => {
  const slash = { key: '/', code: 'Slash' };
  assert.equal(press(slash, { typing: true }), '');
  assert.equal(press(slash, { dialog: {} }), '');
});
