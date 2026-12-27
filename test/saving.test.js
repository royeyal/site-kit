import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSaver } from '../src/saving.js';

test('a change that fails is kept, joined with the next, and sent again', async () => {
  const sent = [];
  let offline = true;
  let troubles = 0;
  const saver = createSaver({
    async send(id, change) {
      if (offline) throw new Error('offline');
      sent.push([id, change]);
    },
    onTrouble: () => troubles++,
    onSaved: () => {},
  });
  assert.equal(await saver.save(1, { meaning: 'a' }), false);
  assert.equal(saver.unsaved, true);
  offline = false;
  assert.equal(await saver.save(1, { stage: 'mine' }), true);
  assert.deepEqual(sent, [[1, { meaning: 'a', stage: 'mine' }]]);
  assert.equal(troubles, 1);
  assert.equal(saver.unsaved, false);
});

test('changes are saved in order, and a failed one is sent again with the next', async () => {
  const sent = [];
  let online = true;
  let trouble = 0;
  const saver = createSaver({
    async send(id, change) {
      if (!online) throw new Error('offline');
      sent.push([id, change]);
    },
    onTrouble: () => (trouble += 1),
    onSaved: () => {},
  });
  assert.equal(await saver.save(1, { color: 'red' }), true);
  online = false;
  assert.equal(await saver.save(1, { color: 'blue', notes: 'a' }), false);
  assert.equal(await saver.save(1, { notes: 'ab' }), false);
  assert.equal(trouble, 2);
  assert.equal(saver.unsaved, true);
  online = true;
  saver.save(2, { status: 'watched' });
  assert.equal(await saver.flush(), true);
  assert.deepEqual(sent, [
    [1, { color: 'red' }],
    [1, { color: 'blue', notes: 'ab' }],
    [2, { status: 'watched' }],
  ]);
  assert.equal(saver.unsaved, false);
});
