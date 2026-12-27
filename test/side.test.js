import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { setUpSide } from '../src/side.js';

afterEach(() => {
  delete globalThis.document;
  delete globalThis.localStorage;
});

/** A page with nothing but a sidebar, its button and what lies behind a sheet. */
function pretendPage({ narrow = false, saved = null, move } = {}) {
  const store = new Map(saved ? [['side', saved]] : []);
  const root = { dataset: {} };
  let dialog = null;
  const pretend = () => {
    const listeners = {};
    return {
      listeners,
      focused: 0,
      addEventListener: (type, listener) => (listeners[type] = listener),
      setAttribute() {},
      focus() {
        this.focused++;
      },
    };
  };
  const [side, toggle, scrim, query, page] = Array.from({ length: 5 }, pretend);
  query.matches = narrow;
  Object.assign(page, {
    documentElement: root,
    querySelector: () => dialog,
  });
  Object.defineProperty(globalThis, 'document', {
    value: page,
    configurable: true,
  });
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
    },
    configurable: true,
  });
  const { closeSheet } = setUpSide({
    side,
    toggle,
    scrim,
    narrow: query,
    move,
  });
  return {
    side,
    toggle,
    closeSheet,
    state: () => root.dataset.side,
    saved: () => store.get('side') ?? null,
    press: () => toggle.listeners.click(),
    pressBeside: () => scrim.listeners.click(),
    escape: () => page.listeners.keydown({ key: 'Escape' }),
    openDialog: () => (dialog = {}),
    resize(matches) {
      query.matches = matches;
      query.listeners.change();
    },
  };
}

test('a sidebar stays as it was left', () => {
  const page = pretendPage();
  assert.equal(page.state(), 'open');
  page.press();
  assert.deepEqual([page.state(), page.saved()], ['closed', 'closed']);
  assert.equal(page.side.inert, true);
  assert.equal(pretendPage({ saved: 'closed' }).state(), 'closed');
});

test('only its button closes a sidebar', () => {
  const page = pretendPage();
  page.escape();
  page.closeSheet();
  page.pressBeside();
  assert.equal(page.state(), 'open');
});

test('a sheet starts closed, and is not remembered', () => {
  const page = pretendPage({ narrow: true, saved: 'open' });
  assert.equal(page.state(), 'closed');
  for (const way of ['press', 'pressBeside', 'escape', 'closeSheet']) {
    page.press();
    assert.equal(page.state(), 'open');
    page[way]();
    assert.equal(page.state(), 'closed', way);
  }
  assert.equal(page.toggle.focused, 3); // it has the focus already when pressed
  assert.equal(page.saved(), 'open');
});

test('Escape is for the dialog, if there is one', () => {
  const page = pretendPage({ narrow: true });
  page.press();
  page.openDialog();
  page.escape();
  assert.equal(page.state(), 'open');
});

test('turning the screen gives back the sidebar as it was', () => {
  const page = pretendPage({ saved: 'closed' });
  page.resize(true);
  page.press();
  assert.equal(page.state(), 'open');
  page.resize(false);
  assert.equal(page.state(), 'closed');
});

test('a page can move things along, but not for a sheet', () => {
  let moved = 0;
  const move = (change) => {
    moved++;
    change();
  };
  pretendPage({ move }).press();
  pretendPage({ move, narrow: true }).press();
  assert.equal(moved, 1);
});
