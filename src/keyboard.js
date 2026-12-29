// The on-screen keyboard lies over the page in Safari: the page doesn't get any
// smaller, so the buttons of a panel can end up behind it. This tells the CSS
// which part of the page can still be seen. On <html>:
//   [data-keyboard]  there is a keyboard
//   --seen           the height that can be seen
//   --seen-top       where that part starts, because Safari also moves the page

/** How many pixels at the bottom are covered, or 0 without a keyboard. */
export function covered({ height, scale }, pageHeight) {
  if (scale > 1.01) return 0; // zoomed in, which also shows less of the page
  // Folding an iPhone Duo while typing makes Safari 27.3 say 144, or even -132.
  // Below this a panel can't show a field and its buttons anyway.
  if (height < 160) return 0;
  const hidden = Math.round(pageHeight - height);
  return hidden > 100 ? hidden : 0; // less than that is a toolbar
}

/** `fields` is a selector for the ones to keep in sight: those in the part of a
    panel that scrolls. */
export function watchKeyboard(fields = 'dialog :is(input, textarea)') {
  const root = document.documentElement;
  const seen = window.visualViewport;
  let before = 0;
  const update = () => {
    // Not innerHeight: Safari takes off what it moved the page up by.
    const hidden = covered(seen, root.clientHeight);
    root.toggleAttribute('data-keyboard', hidden > 0);
    root.style.setProperty('--seen', `${Math.round(seen.height)}px`);
    root.style.setProperty('--seen-top', `${Math.round(seen.offsetTop)}px`);
    // The panel just got lower, so the field may have scrolled out of sight.
    if (hidden && hidden !== before)
      document.activeElement
        ?.closest(fields)
        ?.scrollIntoView({ block: 'nearest' });
    before = hidden;
  };
  seen.addEventListener('resize', update);
  seen.addEventListener('scroll', update);
}
