// Light, dark, or whatever the system says. The new theme opens as a circle
// from the control that was pressed. It needs theme.css.
//
// The page itself applies the saved choice before the first paint, with a small
// script in its <head>. Otherwise the wrong theme would flash:
//   const theme = localStorage.getItem('theme');
//   if (theme) document.documentElement.dataset.theme = theme;

const TIME = 800; // ms
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const night = matchMedia('(prefers-color-scheme: dark)');
const root = document.documentElement;

const CHOICES = {
  system: [
    'Auto',
    '<circle cx="10" cy="10" r="6.8"/><path d="M10 3.2a6.8 6.8 0 0 0 0 13.6z" fill="currentColor"/>',
  ],
  light: [
    'Light',
    '<circle cx="10" cy="10" r="3.4"/><path d="M10 1.8v1.6M10 16.6v1.6M1.8 10h1.6M16.6 10h1.6M4.2 4.2l1.1 1.1M14.7 14.7l1.1 1.1M15.8 4.2l-1.1 1.1M5.3 14.7l-1.1 1.1"/>',
  ],
  dark: ['Dark', '<path d="M16.6 12.1A7 7 0 0 1 7.9 3.4a7 7 0 1 0 8.7 8.7z"/>'],
};

const radio = ([value, [name, drawing]]) =>
  `<label><input type="radio" name="theme" value="${value}"><span><svg viewBox="0 0 20 20" aria-hidden="true">${drawing}</svg>${name}</span></label>`;

function apply(theme) {
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
}

function keep(theme, key) {
  if (theme === 'system') localStorage.removeItem(key);
  else localStorage.setItem(key, theme);
}

const isDark = (theme = 'system') =>
  theme === 'system' ? night.matches : theme === 'dark';

let latest = null;

/** Changes the page and lets the new look grow from the middle of `element`.
    Until it is done, <html> has [data-theme-opening]: Safari leaves out every
    backdrop-filter in the meantime, so glass over text should be solid then. */
async function open(theme, element) {
  // From Auto to what the system says already: nothing to see.
  const same = isDark(theme) === isDark(root.dataset.theme);
  if (same || calm.matches || !document.startViewTransition)
    return apply(theme);

  const { x, y, width, height } = element.getBoundingClientRect();
  const [cx, cy] = [x + width / 2, y + height / 2];
  const radius = Math.hypot(
    Math.max(cx, innerWidth - cx),
    Math.max(cy, innerHeight - cy)
  );
  const from = `at ${cx}px ${cy}px`;
  root.dataset.themeOpening = '';
  const change = document.startViewTransition(() => apply(theme));
  latest = change;
  change.finished.finally(() => {
    if (latest === change) delete root.dataset.themeOpening;
  });
  try {
    await change.ready;
  } catch {
    return; // the next one came already, or nobody is looking
  }
  root.animate(
    { clipPath: [`circle(0 ${from})`, `circle(${radius}px ${from})`] },
    {
      duration: TIME,
      easing: EASE,
      pseudoElement: '::view-transition-new(root)',
    }
  );
}

/** Fills `host` with the three choices. Its look is up to the page.
    A page that has its own three radios in there, with name="theme" and the values
    system, light and dark, keeps them, with their names. `key` is where the choice
    is kept, for a page that kept it somewhere already.
    Returns a function that gives them other names, for a page in more than one
    language: rename({ label: 'ערכת צבעים', system: 'אוטומטי', light: 'בהיר',
    dark: 'כהה' }). What is left out stays as it is. */
export function setUpTheme(host, { key = 'theme' } = {}) {
  const saved = localStorage.getItem(key);
  const now = saved in CHOICES ? saved : 'system';
  if (!host.querySelector('input[name=theme]')) {
    host.classList.add('theme-choice');
    host.setAttribute('role', 'radiogroup');
    host.setAttribute('aria-label', 'Theme');
    host.innerHTML = Object.entries(CHOICES).map(radio).join('');
  }
  host.querySelector(`[value=${now}]`).checked = true;
  host.addEventListener('change', ({ target }) => {
    keep(target.value, key);
    open(target.value, target.parentElement);
  });

  return ({ label, ...names }) => {
    if (label) host.setAttribute('aria-label', label);
    for (const [value, name] of Object.entries(names))
      host.querySelector(`[value=${value}] + span`).lastChild.data = name;
  };
}
