import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openDatabase } from '../src/scripts/d1.js';

/** Remembers the commands, instead of running them. */
function pretend(answer = [{ results: { columns: [], rows: [] } }]) {
  const commands = [];
  const run = async (program, args) => {
    commands.push([program, ...args]);
    return { stdout: JSON.stringify(answer) };
  };
  return { commands, run };
}

test('only an outspoken `live: true` reaches the live database', async () => {
  for (const live of [undefined, false, null, 'yes', 1]) {
    const { commands, run } = pretend();
    await openDatabase({ database: 'id', live, run }).sql('SELECT 1');
    assert.ok(commands[0].includes('--local'), String(live));
  }
  const { commands, run } = pretend();
  await openDatabase({ database: 'id', live: true, run }).sql('SELECT 1');
  assert.deepEqual(commands[0], [
    'npx',
    'cf',
    'd1',
    'raw',
    'id',
    '--sql',
    'SELECT 1',
  ]);
});

test('rows come back as objects', async () => {
  const { run } = pretend([
    {
      results: {
        columns: ['id', 'name'],
        rows: [
          [1, 'one'],
          [2, 'two'],
        ],
      },
    },
  ]);
  assert.deepEqual(
    await openDatabase({ database: 'id', run }).rows('SELECT *'),
    [
      { id: 1, name: 'one' },
      { id: 2, name: 'two' },
    ]
  );
});

test('many statements go in several commands, in order and none lost', async () => {
  const { commands, run } = pretend();
  const statements = ['aaaa;', 'bbbb;', 'cccc;'];
  await openDatabase({ database: 'id', run }).inBatches(statements, 12);
  const sent = commands.map((command) => command.at(-1));
  assert.equal(sent.length, 2);
  assert.deepEqual(sent.join('').trim().split('\n'), statements);
});

test('a refusal says why, without the whole statement', async () => {
  const run = async () => {
    throw Object.assign(new Error('Command failed: secret'), {
      stderr: 'no such table',
    });
  };
  await assert.rejects(
    openDatabase({ database: 'id', run }).sql('secret'),
    ({ message }) =>
      message.includes('no such table') && !message.includes('secret')
  );
});
