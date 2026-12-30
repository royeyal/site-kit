// A plugin for Vite, for a site on Cloudflare Workers. For about a minute after a
// deploy, the page can arrive while its styles or its script aren't there yet.
// Then it says "One moment…" and tries again, instead of staying empty.
//
//   plugins: [startAgain()]
//   <!-- start-again -->   in the <head>, above the styles and the script
//
// It is a script inside the page, because a file of its own could be missing too.

/* This runs in the page, as text. So it can't use anything from outside it. */
function watch(words) {
  const page = document.documentElement;
  const again = ({ target }) => {
    // A picture that is missing leaves a gap. The page works without it.
    if (!/^(script|link)$/i.test(target.tagName)) return;
    const file = target.src || target.href || '';
    if (!file.startsWith(`${location.origin}/assets/`)) return;
    removeEventListener('error', again, true); // once is enough
    const wait = document.createElement('p');
    wait.textContent = words[page.lang] ?? Object.values(words)[0];
    wait.style = `position: fixed; inset: 0; z-index: 99; margin: 0;
      display: grid; place-content: center; font: 1.25rem system-ui;
      color-scheme: ${page.dataset.theme ?? 'light dark'}; color: CanvasText;
      background: Canvas`;
    page.append(wait);
    // Safari remembers that a file from import() was missing, and doesn't ask for
    // it again after a reload. This does.
    const reload = () =>
      setTimeout(async () => {
        await fetch(file, { cache: 'reload' }).catch(() => {});
        location.reload();
      }, 4000);
    // Without a signal there would be no page at all after reloading.
    if (navigator.onLine) reload();
    else addEventListener('online', reload, { once: true });
  };
  addEventListener('error', again, true); // these don't bubble
}

const PLACE = '<!-- start-again -->';

/** `words` has the text for each `lang` of the page. The first one is for all the
    others. */
export function startAgain(words = { en: 'One moment…' }) {
  // A "</script>" in the words would end the script.
  const said = JSON.stringify(words).replaceAll('<', '\\u003c');
  return {
    name: 'site-kit:start-again',
    transformIndexHtml(html) {
      if (!html.includes(PLACE)) throw new Error(`The page has no ${PLACE}`);
      return html.replace(PLACE, () => `<script>(${watch})(${said});</script>`);
    },
  };
}
