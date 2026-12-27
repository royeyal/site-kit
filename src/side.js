// A sidebar on a wide screen, and a sheet from the bottom on a narrow one. It is
// the same element in both. <html> has [data-side], which is "open" or "closed",
// and the CSS of the page does the rest.
//
// To start without a jump, the page sets it before the first paint, with a small
// script in its <head>:
//   const narrow = matchMedia('(max-width: 820px)').matches;
//   document.documentElement.dataset.side =
//     narrow || localStorage.getItem('side') === 'closed' ? 'closed' : 'open';
import { setUpSheet } from './sheet.js';

/** A sidebar stays as it was left; a sheet always starts closed.
    `narrow` is the media query for the sheet. `move` is for a page that animates
    what is beside the sidebar: it gets the change, and has to make it.
    Returns `closeSheet`, which does nothing to a sidebar. */
export function setUpSide({
  side,
  toggle,
  scrim,
  narrow,
  move = (change) => change(),
}) {
  const root = document.documentElement;
  const isOpen = () => root.dataset.side === 'open';

  function set(open) {
    root.dataset.side = open ? 'open' : 'closed';
    toggle.setAttribute('aria-expanded', open);
    side.inert = !open;
  }
  const settle = () =>
    set(!narrow.matches && localStorage.getItem('side') !== 'closed');

  function closeSheet() {
    if (!narrow.matches || !isOpen()) return;
    set(false);
    toggle.focus({ preventScroll: true });
  }

  toggle.addEventListener('click', () => {
    const open = !isOpen();
    if (narrow.matches) return set(open);
    localStorage.setItem('side', open ? 'open' : 'closed');
    move(() => set(open));
  });
  scrim.addEventListener('click', closeSheet);
  document.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape' && !document.querySelector('dialog[open]'))
      closeSheet();
  });
  setUpSheet(side, {
    enabled: () => narrow.matches && isOpen(),
    onClose: closeSheet,
  });
  narrow.addEventListener('change', settle);
  settle();

  return { closeSheet };
}
