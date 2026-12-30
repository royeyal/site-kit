// A <dialog> as a panel: the ways to close it, and its way out.
//
// The motion itself is in the CSS of the page. A closed dialog is gone at once,
// and Safari 27 ignores `transition: display` on one, so the panel leaves first,
// with [data-leaving], and closes after that.

export const isLeaving = (dialog) => 'leaving' in dialog.dataset;

const turns = new WeakMap(); // which way out a dialog is on

async function close(dialog, longest, atOnce) {
  if (!dialog.open || isLeaving(dialog)) return false;
  const turn = {};
  turns.set(dialog, turn);
  dialog.dataset.leaving = '';
  delete dialog.dataset.arrived;
  if (!atOnce) {
    const animations = dialog.getAnimations({ subtree: true });
    // A busy browser or a hidden tab may never finish them.
    await Promise.race([
      Promise.allSettled(animations.map((a) => a.finished)),
      new Promise((done) => setTimeout(done, longest)),
    ]);
  }
  // Opened again in the meantime, and perhaps already on its next way out.
  if (!isLeaving(dialog) || turns.get(dialog) !== turn) return false;
  delete dialog.dataset.leaving;
  dialog.close();
  return true;
}

/** Closes with Escape, a [data-dismiss] button, or a click beside the panel,
    unless `mayLeave` says no. It may take its time, to ask something first.
    `longest` is how many ms the way out can take. After that the panel is gone,
    so with a slow motion in the CSS, make it a little more than that.
    Returns the function that closes it anyway, and says whether it did:
    `await close()`, or `close({ atOnce: true })` without the way out. To open a
    panel again that is still on its way out, take [data-leaving] away. */
export function setUpPanel(
  dialog,
  mayLeave = () => true,
  { longest = 450 } = {}
) {
  let asking = false;
  async function leave(event) {
    event.preventDefault();
    if (asking) return;
    asking = true;
    try {
      if (await mayLeave()) close(dialog, longest);
    } finally {
      asking = false;
    }
  }

  dialog.addEventListener('cancel', leave);
  // By itself, the first Escape would only empty a search field.
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && event.target.type === 'search') leave(event);
  });

  let pressed = null; // selecting text can end outside; that isn't a click there
  dialog.addEventListener('pointerdown', ({ target }) => (pressed = target));
  dialog.addEventListener('click', (event) => {
    const beside = event.target === dialog && pressed === dialog;
    if (beside || event.target.closest('[data-dismiss]')) leave(event);
  });

  // [data-arrived] is for the text cursor. Safari 27.3 draws it where the field
  // was before the panel moved, until its `caret-color` changes.
  dialog.addEventListener('transitionend', ({ target, propertyName }) => {
    if (propertyName !== 'translate' || target.parentElement !== dialog) return;
    // The end of the way out can come just after the panel closed.
    if (dialog.open && !isLeaving(dialog)) dialog.dataset.arrived = '';
  });

  return ({ atOnce = false } = {}) => close(dialog, longest, atOnce);
}
