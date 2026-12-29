// Lines that open to both sides, as in iOS 27. Swiping is ordinary scrolling, so
// the finger, a trackpad and both directions of writing work by themselves. This
// is only the behavior: the look is the CSS of the page, which gets
// [data-swiped="start"] or "end" on the line, and [data-in] on each button that
// has room by now, one after the other. The buttons lie under what slides.
// [data-full] is there when it is all the way open: then they have to come above
// it, or they can't be pressed. Not with `pointer-events: none` on what slides:
// Safari on an iPhone doesn't scroll it then.
//
//   <li data-swipe>
//     <div data-side="start">buttons</div>
//     <div data-side="end">buttons, the last one at the edge</div>
//     <div data-slide><i></i><div>what you see</div><i></i></div>
//   </li>
//
// The two <i> are as wide as what they open.
const STILL = 2; // px. Less than this is closed
const ROOM = 0.6; // of its place, and a button pops up
const TIGHT = 0.95; // the same on the way back: gone before anything touches it
const BACK = 6; // px. A finger is never completely still

export function setUpSwipe(host) {
  const furthest = new WeakMap(); // line → how far it has been open
  const slideOf = (line) => line.querySelector('[data-slide]');
  const turn = (slide) =>
    getComputedStyle(slide).direction === 'rtl' ? -1 : 1;
  const rest = (slide) => slide.firstElementChild.offsetWidth;
  /** How far it is open: more than 0 shows the end, less shows the start. */
  const offset = (line) => {
    const slide = slideOf(line);
    return slide ? slide.scrollLeft * turn(slide) - rest(slide) : 0;
  };
  const isOpen = (line) => 'swiped' in line.dataset;

  function draw(line) {
    const x = offset(line);
    const open = Math.abs(x) <= STILL ? '' : x > 0 ? 'end' : 'start';
    if (open) line.dataset.swiped = open;
    else delete line.dataset.swiped;
    const far = open ? Math.max(furthest.get(line) ?? 0, Math.abs(x)) : 0;
    furthest.set(line, far);
    const room = Math.abs(x) < far - BACK ? TIGHT : ROOM;
    const slide = slideOf(line);
    delete line.dataset.full;
    for (const side of line.querySelectorAll('[data-side]')) {
      const buttons = [...side.children];
      if (side.dataset.side === 'end') buttons.reverse(); // from the edge
      const seen = side.dataset.side === open ? Math.abs(x) : 0;
      const { offsetWidth } =
        side.dataset.side === 'end'
          ? slide.lastElementChild
          : slide.firstElementChild;
      if (seen && seen >= offsetWidth - STILL) line.dataset.full = '';
      const each = offsetWidth / buttons.length;
      buttons.forEach((button, i) =>
        button.toggleAttribute('data-in', seen > each * (i + room))
      );
    }
  }

  function put(line, x) {
    const slide = slideOf(line);
    slide.scrollLeft = (rest(slide) + x) * turn(slide);
    draw(line);
  }
  function close(except) {
    for (const line of host.querySelectorAll('[data-swiped]')) {
      if (line === except) continue;
      const slide = slideOf(line);
      slide.scrollTo({ left: rest(slide) * turn(slide), behavior: 'smooth' });
    }
  }

  // A line starts in the middle. That can only be set once it has a size, so also
  // when a panel opens, and again when the screen turns.
  function start(slide) {
    const line = slide.closest('[data-swipe]');
    if (line && slide.offsetWidth && !isOpen(line)) put(line, 0);
  }
  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) start(target);
  });
  const watch = () => {
    for (const slide of host.querySelectorAll(
      '[data-slide]:not([data-seen])'
    )) {
      slide.dataset.seen = '';
      start(slide);
      sizes.observe(slide);
    }
  };
  new MutationObserver(watch).observe(host, { childList: true, subtree: true });
  watch();

  host.addEventListener(
    'scroll',
    ({ target }) =>
      target.matches?.('[data-slide]') && draw(target.closest('[data-swipe]')),
    { capture: true, passive: true }
  );
  // One is open at a time. A touch somewhere else closes it.
  document.addEventListener(
    'touchstart',
    ({ target }) => close(target.closest?.('[data-swipe]')),
    { passive: true }
  );

  return { offset, isOpen, put, close };
}
