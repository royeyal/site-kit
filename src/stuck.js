// A heading with `position: sticky` needs a background once lines pass under it,
// and CSS can't tell when that is in Safari yet. This puts [data-stuck] on the
// section whose heading is held at the top.

/** `sections` is a selector for what the headings belong to, and `edge` gives the
    height where they are held: the top of what scrolls, unless there is a bar.
    Returns a function that looks again, for after a change in the list. */
export function watchStuck({
  host,
  sections,
  scroller = window,
  edge = () => scroller.getBoundingClientRect?.().top ?? 0, // a window has none
}) {
  function look() {
    const line = edge();
    for (const section of host.querySelectorAll(sections)) {
      const { top, bottom } = section.getBoundingClientRect();
      section.toggleAttribute('data-stuck', top < line - 1 && bottom > line);
    }
  }
  scroller.addEventListener('scroll', look, { passive: true });
  return look;
}
