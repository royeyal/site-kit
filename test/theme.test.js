import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

// Just enough of a browser, before theme.js looks at it.
const system = { matches: false };
const root = { dataset: {}, animate: (...a) => circles.push(a) };
const saved = {};
let circles = [];
globalThis.matchMedia = (query) =>
  query.includes('dark') ? system : { matches: false };
globalThis.localStorage = {
  getItem: (key) => saved[key] ?? null,
  setItem: (key, value) => (saved[key] = value),
  removeItem: (key) => delete saved[key],
};
globalThis.innerWidth = globalThis.innerHeight = 100;
globalThis.document = {
  documentElement: root,
  startViewTransition(change) {
    change();
    return { ready: Promise.resolve(), finished: Promise.resolve() };
  },
};
const { setUpTheme } = await import('../src/theme.js');
const soon = () => new Promise((done) => setTimeout(done));

/** A place for the choices, with or without radios of its own. */
function pretendHost({ own }) {
  const inputs = Object.fromEntries(
    ['system', 'light', 'dark'].map((value) => [
      value,
      { value, parentElement: { getBoundingClientRect: () => box } },
    ])
  );
  const box = { x: 0, y: 0, width: 10, height: 10 };
  const host = {
    innerHTML: '',
    attributes: {},
    classList: { add: (name) => (host.className = name) },
    setAttribute: (name, value) => (host.attributes[name] = value),
    querySelector(selector) {
      if (selector === 'input[name=theme]') return own ? inputs.system : null;
      return inputs[selector.match(/value=(\w+)/)[1]];
    },
    addEventListener: (_, listener) => (host.change = listener),
    pick: (value) => host.change({ target: inputs[value] }),
    inputs,
  };
  return host;
}

beforeEach(() => {
  for (const key in saved) delete saved[key];
  root.dataset = {};
  system.matches = false;
  circles = [];
});

test('it writes the three choices, and keeps the one that is picked', async () => {
  saved.theme = 'light';
  const host = pretendHost({ own: false });
  setUpTheme(host);
  assert.match(host.innerHTML, /value="system".*value="light".*value="dark"/s);
  assert.equal(host.className, 'theme-choice');
  assert.equal(host.inputs.light.checked, true);
  host.pick('dark');
  await soon();
  assert.equal(saved.theme, 'dark');
  assert.equal(root.dataset.theme, 'dark');
  assert.equal(circles.length, 1);
  host.pick('system');
  assert.equal('theme' in saved, false);
  assert.equal('theme' in root.dataset, false);
});

test('a page keeps its own radios, and its own place for the choice', () => {
  saved['mine.v1'] = 'dark';
  saved.theme = 'light'; // of something else
  const host = pretendHost({ own: true });
  setUpTheme(host, { key: 'mine.v1' });
  assert.equal(host.innerHTML, '');
  assert.deepEqual(host.attributes, {});
  assert.equal(host.inputs.dark.checked, true);
  host.pick('light');
  assert.deepEqual(saved, { 'mine.v1': 'light', theme: 'light' });
});

test('anything else that was kept counts as Auto', () => {
  saved['mine.v1'] = 'system';
  const host = pretendHost({ own: true });
  setUpTheme(host, { key: 'mine.v1' });
  assert.equal(host.inputs.system.checked, true);
});

test('no circle when the page already looks like that', async () => {
  system.matches = true;
  const host = pretendHost({ own: true });
  setUpTheme(host);
  host.pick('dark');
  await soon();
  assert.equal(root.dataset.theme, 'dark');
  assert.equal(circles.length, 0);
  host.pick('light');
  await soon();
  assert.equal(circles.length, 1);
});
