import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { startAgain } from '../src/vite/start-again.js';

const SITE = 'https://x.test';
const PAGE = '<head><!-- start-again --></head>';

/** Runs the script that the plugin puts in the page, in a pretend browser. */
function open(words, { lang = 'en', theme, onLine = true } = {}) {
  const html = startAgain(words).transformIndexHtml(PAGE);
  const [, script] = html.match(/^<head><script>(.*)<\/script><\/head>$/s);
  const seen = { shown: [], reloads: 0, asked: [], waiting: {}, timers: [] };
  const context = {
    navigator: { onLine },
    location: { origin: SITE, reload: () => (seen.reloads += 1) },
    document: {
      documentElement: {
        lang,
        dataset: { theme },
        append: (element) => seen.shown.push(element),
      },
      createElement: () => ({}),
    },
    fetch: async (file, options) => seen.asked.push([file, options.cache]),
    setTimeout: (run) => seen.timers.push(run),
    addEventListener: (type, listener) => (seen.waiting[type] = listener),
    removeEventListener: (type) => delete seen.waiting[type],
  };
  vm.runInNewContext(script, context);
  return seen;
}
const missing = (file, tagName = 'SCRIPT') => ({
  target: { tagName, src: `${SITE}${file}` },
});

test('a missing file: it says so, asks for the file again, and reloads', async () => {
  const seen = open();
  seen.waiting.error(missing('/assets/index-1.js'));
  assert.equal(seen.shown[0].textContent, 'One moment…');
  assert.match(seen.shown[0].style, /color-scheme: light dark/);
  assert.equal(seen.waiting.error, undefined, 'once is enough');
  await seen.timers[0]();
  assert.deepEqual(seen.asked, [[`${SITE}/assets/index-1.js`, 'reload']]);
  assert.equal(seen.reloads, 1);
});

test('a missing picture is no reason to reload', () => {
  const seen = open();
  seen.waiting.error(missing('/pictures/a.svg', 'IMG'));
  // Also from the same folder as the script: without a signal, a photo that was
  // never seen before would cover the whole page.
  seen.waiting.error(missing('/assets/a.jpg', 'IMG'));
  seen.waiting.error({
    target: { tagName: 'SCRIPT', src: 'https://y.test/assets/a.js' },
  });
  seen.waiting.error({ target: {} });
  assert.equal(seen.shown.length, 0);
  assert.equal(seen.timers.length, 0);
});

test('without a signal it waits for one', () => {
  const seen = open(undefined, { onLine: false });
  seen.waiting.error(missing('/assets/index-1.js'));
  assert.equal(seen.timers.length, 0);
  seen.waiting.online();
  assert.equal(seen.timers.length, 1);
});

test('in the language and the theme of the page', () => {
  const words = { en: 'One moment…', he: 'רגע…' };
  const say = (options) => {
    const seen = open(words, options);
    seen.waiting.error(missing('/assets/a.css'));
    return seen.shown[0];
  };
  assert.equal(say({ lang: 'he' }).textContent, 'רגע…');
  assert.equal(say({ lang: 'fr' }).textContent, 'One moment…');
  assert.match(say({ theme: 'dark' }).style, /color-scheme: dark;/);
});

test('words can’t end the script, and a page without a place is a mistake', () => {
  const seen = open({ en: '</script>$&' });
  seen.waiting.error(missing('/assets/a.js'));
  assert.equal(seen.shown[0].textContent, '</script>$&');
  assert.throws(() => startAgain().transformIndexHtml('<head>'), /start-again/);
});
