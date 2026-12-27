// A short message at the bottom of the screen. It goes into the topmost open
// view, because everything behind an open one can't be seen or pressed.

const SHOWN = 4000; // ms
let current = null;

export function hideToast() {
  current?.remove();
  current = null;
}

/** With a button it stays until it is used, or until the next message, unless
    it has a `time`. */
export function toast(text, button, action, time = button ? 0 : SHOWN) {
  hideToast();
  const element = document.createElement('div');
  element.className = 'toast';
  element.setAttribute('role', 'status');
  const host = [...document.querySelectorAll('dialog[open]')].at(-1);
  (host ?? document.body).append(element);
  // Filled a moment later: screen readers announce changes, not arrivals.
  setTimeout(() => element.prepend(text), 50);
  current = element;
  if (time) setTimeout(() => element === current && hideToast(), time);
  if (!button) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = button;
  b.addEventListener('click', () => {
    hideToast();
    action();
  });
  element.append(b);
}
