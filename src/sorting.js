// Sorting the rows of a list as in iOS: the row comes loose, the others make room
// while you move it, and it lands softly. A finger takes the handle, or holds the
// row for a moment. A mouse can take the row anywhere, and the arrow keys work on
// the handle.
//
// The rows are the children of the list, all equally high. The CSS gets .sorting
// on the list, and .lifted and then .landing on the row. The motion is there:
//   .sorting > * { transition: translate 0.42s ease-out; }
//   .sorting > .lifted { transition: none; z-index: 1; }
// The handle needs `touch-action: none`.

const HOLD = 280; // ms, for a finger that doesn't take the handle
const LOOSE = 6; // px that a mouse moves before it is a drag
const SCROLLS = 10; // px. A finger that moves this far before HOLD is scrolling
const ZONE = 56; // px at the top and the bottom, where the scroller moves along

/** `scroller` is what the list scrolls in. `handle` is a selector, and `keyOf`
    says which row this is. `onSort` gets the keys in their new order, and has to
    draw the rows again. `onEnd` comes after every drag, also when nothing changed.
    `landing` is how many ms the transition in the CSS takes. `easing` is for
    moving with the arrow keys. Returns `isBusy`: don't draw the rows while it is. */
export function setUpSorting({
  host,
  scroller,
  handle,
  keyOf,
  onSort,
  onEnd = () => {},
  enabled = () => true,
  landing: landingTime = 420,
  easing = 'cubic-bezier(0.32, 0.72, 0, 1)',
}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const rows = () => [...host.children];
  const rowOf = ({ target }) => rows().find((e) => e.contains(target));
  const keysNow = () => rows().map(keyOf);
  let drag = null;
  let landing = null; // finishes the last one at once, if the next one starts

  function save(keys) {
    if (keys.join() !== keysNow().join()) onSort(keys);
    onEnd();
  }

  /* ---- the drag itself ---- */
  function lift({ key, id, y }) {
    landing?.();
    const all = rows(); // they may have been drawn again
    const from = all.findIndex((e) => keyOf(e) === key);
    if (from < 0) return;
    const item = all[from];
    drag = { id, item, all, from, to: from, y, start: y };
    drag.scroll = scroller.scrollTop;
    drag.height = item.offsetHeight;
    host.setPointerCapture(id);
    host.classList.add('sorting');
    item.classList.add('lifted');
    requestAnimationFrame(scrollAlong);
  }

  function follow() {
    const { item, all, from, y, start, scroll, height } = drag;
    const last = all.length - 1;
    let by = y - start + scroller.scrollTop - scroll;
    const [least, most] = [-from * height, (last - from) * height];
    // Past the end it still gives a little.
    if (by < least) by = least - (least - by) ** 0.7;
    if (by > most) by = most + (by - most) ** 0.7;
    item.style.translate = `0 ${by}px`;
    const to = Math.min(last, Math.max(0, from + Math.round(by / height)));
    if (to === drag.to) return;
    drag.to = to;
    all.forEach((e, i) => {
      if (e === item) return;
      const goesUp = i > from && i <= to;
      const goesDown = i < from && i >= to;
      e.style.translate = `0 ${goesUp ? -height : goesDown ? height : 0}px`;
    });
  }

  function land(event) {
    if (event.pointerId !== drag?.id) return;
    const { item, all, from, height } = drag;
    const to = event.type === 'pointercancel' ? from : drag.to;
    drag = null;
    item.classList.remove('lifted');
    item.classList.add('landing');
    item.style.translate = `0 ${(to - from) * height}px`;
    if (to === from)
      for (const e of all) if (e !== item) e.style.translate = '';
    const keys = all.map(keyOf);
    keys.splice(to, 0, ...keys.splice(from, 1));
    const wait = setTimeout(() => landing?.(), calm.matches ? 0 : landingTime);
    landing = () => {
      clearTimeout(wait);
      landing = null;
      host.classList.remove('sorting');
      item.classList.remove('landing');
      for (const e of all) e.style.translate = '';
      save(keys); // draws the rows where they are already
    };
  }

  function scrollAlong(now) {
    if (!drag) return;
    const { top, bottom } = scroller.getBoundingClientRect();
    const push =
      Math.min(0, drag.y - top - ZONE) + Math.max(0, drag.y - bottom + ZONE);
    if (push) {
      const passed = Math.min(32, now - (drag.time ?? now));
      scroller.scrollTop += (push / ZONE) * 0.5 * passed;
      follow();
    }
    drag.time = now;
    requestAnimationFrame(scrollAlong);
  }

  /* ---- what may become a drag ---- */
  let press = null;
  let ended = -Infinity; // the click right after a drag isn't a press
  function letGo() {
    clearTimeout(press?.time);
    press = null;
  }
  function start() {
    lift(press);
    letGo();
  }
  host.addEventListener('pointerdown', (event) => {
    const item = rowOf(event);
    if (!item || event.button || drag || !enabled()) return;
    letGo();
    const { pointerId: id, clientY: y, pointerType } = event;
    const byMouse = pointerType === 'mouse';
    press = { key: keyOf(item), id, y, byMouse };
    if (event.target.closest(handle)) return start();
    if (!byMouse) press.time = setTimeout(start, HOLD);
  });
  host.addEventListener('pointermove', (event) => {
    if (press?.id === event.pointerId) {
      const far = Math.abs(event.clientY - press.y);
      if (press.byMouse && far > LOOSE) start();
      else if (!press.byMouse && far > SCROLLS) letGo();
    }
    if (drag?.id !== event.pointerId) return;
    drag.y = event.clientY;
    follow();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    host.addEventListener(type, (event) => {
      letGo();
      if (drag) ended = event.timeStamp;
      land(event);
    });
  host.addEventListener(
    'click',
    (event) => {
      if (event.timeStamp - ended < 300) event.stopPropagation();
    },
    { capture: true }
  );
  // Otherwise the sheet around it follows the finger, or the page scrolls.
  host.addEventListener(
    'touchmove',
    (event) => {
      if (!drag) return;
      event.preventDefault();
      event.stopPropagation();
    },
    { passive: false }
  );
  // Holding a row isn't asking for a menu.
  host.addEventListener('contextmenu', (event) => event.preventDefault());

  /* ---- with the arrow keys, on a handle ---- */
  host.addEventListener('keydown', (event) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!step || !event.target.closest(handle) || !enabled()) return;
    event.preventDefault();
    const key = keyOf(rowOf(event));
    landing?.();
    const keys = keysNow();
    const from = keys.indexOf(key);
    if (!(from + step in keys)) return;
    const topOf = (e) => e.getBoundingClientRect().top;
    const tops = new Map(rows().map((e) => [keyOf(e), topOf(e)]));
    keys.splice(from + step, 0, ...keys.splice(from, 1));
    save(keys);
    const moved = rows().find((e) => keyOf(e) === key);
    moved?.querySelector(handle)?.focus();
    if (calm.matches) return;
    for (const e of rows())
      e.animate(
        { translate: [`0 ${tops.get(keyOf(e)) - topOf(e)}px`, '0 0'] },
        { duration: 450, easing }
      );
  });

  return { isBusy: () => Boolean(drag || landing) };
}
