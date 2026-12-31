// Panels that open and close softly: every <details> in a page, also those that are
// drawn later. The <details> itself grows and shrinks, so any markup will do, and
// what is below it moves along. Without this it opens and closes at once.
//
// While it closes it has [data-closing], and it is still [open]. For an arrow:
//   details[open]:not([data-closing]) > summary svg { rotate: 180deg }

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'; // the curve of an iPhone's own sheets
const running = new WeakMap(); // the animation of a <details>

const heightOf = (details) => details.getBoundingClientRect().height;

/** How tall it is when it's closed: until below its summary. It isn't closed to
    measure that. At the end of a page the browser would scroll at once, and the page
    would jump before anything moves. */
function closedHeightOf(details) {
  const { paddingBottom, borderBottomWidth } = getComputedStyle(details);
  return (
    details.querySelector('summary').getBoundingClientRect().bottom -
    details.getBoundingClientRect().top +
    parseFloat(paddingBottom) +
    parseFloat(borderBottomWidth)
  );
}

function turn(details, { time, easing }) {
  // On its way it is as tall as it looks now, and it goes back from there.
  const from = heightOf(details);
  running.get(details)?.cancel();
  const opens = !details.open || 'closing' in details.dataset;

  details.open = true;
  const to = opens ? heightOf(details) : closedHeightOf(details);
  if (opens) delete details.dataset.closing;
  else details.dataset.closing = '';

  const animation = details.animate(
    [
      { height: `${from}px`, overflow: 'clip' },
      { height: `${to}px`, overflow: 'clip' },
    ],
    // Held at the end, or it could be seen open once more before it closes.
    { duration: time, easing, fill: 'forwards' }
  );
  running.set(details, animation);
  animation.finished.then(
    () => {
      running.delete(details);
      if (!opens) {
        details.open = false;
        delete details.dataset.closing;
      }
      animation.cancel(); // from here on its own height
    },
    () => {} // pressed again on its way
  );
}

/** `host` is the page, or a part of it that stays. `time` is in ms. */
export function openSoftly(host, { time = 420, easing = EASE } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  host.addEventListener('click', (event) => {
    const summary = event.target.closest('summary');
    const details = summary?.parentElement;
    if (!details?.matches('details') || event.defaultPrevented) return;
    // A link or a button in the summary has something else to do.
    if (event.target.closest('a, button, input, label')) return;
    if (calm.matches || !details.animate) return;
    event.preventDefault();
    turn(details, { time, easing });
  });
}
