import assert from 'node:assert/strict';
import { test } from 'node:test';
import { covered } from '../src/keyboard.js';

test('the keyboard covers what is missing from the page', () => {
  assert.equal(covered({ height: 272, scale: 1 }, 580), 308);
});

test('without a keyboard nothing is covered, also when a toolbar is', () => {
  assert.equal(covered({ height: 580, scale: 1 }, 580), 0);
  assert.equal(covered({ height: 530, scale: 1 }, 580), 0);
});

test('zooming in is not a keyboard', () => {
  assert.equal(covered({ height: 290, scale: 2 }, 580), 0);
});

test('an impossible height is ignored, as after folding an iPhone Duo', () => {
  assert.equal(covered({ height: 144, scale: 1 }, 580), 0);
  assert.equal(covered({ height: -132, scale: 1 }, 537), 0);
});
