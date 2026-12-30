import assert from 'node:assert/strict';
import { test } from 'node:test';
import { esc, icon } from '../src/html.js';

test('what somebody typed can’t become markup', () => {
  assert.equal(
    esc('<img onerror="x"> & more'),
    '&lt;img onerror=&quot;x&quot;&gt; &amp; more'
  );
  assert.equal(esc(12), '12');
  assert.equal(esc(0), '0');
});

test('nothing at all is an empty text', () => {
  assert.equal(esc(null), '');
  assert.equal(esc(undefined), '');
});

test('an icon is only for the eye', () => {
  assert.equal(
    icon('trash'),
    '<svg aria-hidden="true"><use href="#i-trash" /></svg>'
  );
});
