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

/* ---- kept in the browser ---- */
function pretendStorage() {
  const kept = new Map();
  return {
    kept,
    getItem: (name) => kept.get(name) ?? null,
    setItem: (name, text) => kept.set(name, text),
    removeItem: (name) => kept.delete(name),
  };
}
const quiet = { onTrouble: () => {}, onSaved: () => {} };

test('a page that closed goes on with what was not sent', async () => {
  const storage = pretendStorage();
  const options = { ...quiet, keepAs: 'unsent', storage: () => storage };
  const offline = createSaver({
    ...options,
    send: async () => {
      throw new Error('offline');
    },
  });
  await offline.save('milk', { state: 'cart' });
  await offline.save('eggs', { amount: 12 });
  await offline.save('milk', { amount: 2 });

  const sent = [];
  const later = createSaver({
    ...options,
    send: async (id, change) => sent.push([id, change]),
  });
  assert.equal(later.unsaved, true);
  assert.deepEqual(new Map(later.waiting).get('milk'), {
    state: 'cart',
    amount: 2,
  });
  assert.equal(await later.flush(), true);
  assert.deepEqual(
    sent.toSorted(([a], [b]) => a.localeCompare(b)),
    [
      ['eggs', { amount: 12 }],
      ['milk', { state: 'cart', amount: 2 }],
    ]
  );
  assert.deepEqual(later.waiting, []);
  assert.equal(storage.kept.size, 0);
});

test('a change stays kept until the answer is there', async () => {
  const storage = pretendStorage();
  const answers = [];
  const saver = createSaver({
    ...quiet,
    keepAs: 'unsent',
    storage: () => storage,
    send: () => new Promise((answer) => answers.push(answer)),
  });
  const kept = () => JSON.parse(storage.getItem('unsent'));
  const saved = saver.save(1, { amount: 2 });
  assert.deepEqual(kept(), [[1, { amount: 2 }]]);
  // The same one changes again while the first is on its way.
  saver.save(1, { note: 'ripe' });
  assert.deepEqual(kept(), [[1, { amount: 2, note: 'ripe' }]]);
  answers[0]();
  await new Promise((done) => setTimeout(done, 5));
  assert.deepEqual(kept(), [[1, { note: 'ripe' }]]);
  answers[1]();
  assert.equal(await saved, true);
  assert.equal(kept(), null);
});

test('a change that is refused can be forgotten, and does not stop the rest', async () => {
  const storage = pretendStorage();
  const sent = [];
  const saver = createSaver({
    ...quiet,
    keepAs: 'unsent',
    storage: () => storage,
    async send(id) {
      if (id === 'bad') throw new Error('refused');
      sent.push(id);
    },
  });
  await saver.save('bad', { amount: -1 });
  await saver.save('good', { amount: 1 });
  await saver.flush();
  assert.deepEqual(sent, ['good']);
  saver.forget('bad');
  assert.equal(saver.unsaved, false);
  assert.equal(storage.kept.size, 0);
});

test('it works without a place to keep things, and with nonsense in it', async () => {
  const refuses = () => {
    throw new Error('not allowed');
  };
  const nonsense = pretendStorage();
  for (const text of ['{', '{"a":1}', 'null', '[1]']) {
    nonsense.setItem('unsent', text);
    for (const storage of [refuses, () => nonsense]) {
      const saver = createSaver({
        ...quiet,
        keepAs: 'unsent',
        storage,
        send: async () => {},
      });
      assert.deepEqual(saver.waiting, []);
      assert.equal(await saver.save(1, { amount: 2 }), true);
    }
  }
});

test('without `keepAs` it leaves the browser alone', async () => {
  const saver = createSaver({
    ...quiet,
    storage: () => assert.fail('it asked for the storage'),
    send: async () => {},
  });
  assert.equal(await saver.save(1, { amount: 2 }), true);
});
