// Two things pressed quickly after each other: Safari takes the second press for
// a double tap, and sends no click for it. So here a press is when the finger
// goes up. A mouse and the keyboard still click.

const LONG = 500; // ms. Longer than that isn't a press
const FAR = 10; // px. Further than that isn't either

/** `action` gets the element that was pressed, one that matches `selector`. */
export function onPress(host, selector, action) {
  let down = null;
  let done = -Infinity; // when a finger did it

  host.addEventListener('pointerdown', (event) => {
    const { pointerType, isPrimary, pointerId, clientX, clientY } = event;
    down =
      pointerType === 'touch' && isPrimary
        ? { id: pointerId, x: clientX, y: clientY, time: event.timeStamp }
        : null;
  });
  host.addEventListener('pointercancel', () => (down = null)); // it scrolls
  host.addEventListener('pointerup', (event) => {
    const was = down;
    down = null;
    const element = event.target.closest(selector);
    if (!element || was?.id !== event.pointerId) return;
    const far = Math.hypot(event.clientX - was.x, event.clientY - was.y) > FAR;
    if (far || event.timeStamp - was.time > LONG) return;
    done = event.timeStamp;
    action(element);
  });
  host.addEventListener('click', (event) => {
    const element = event.target.closest(selector);
    // The click that may still follow a finger is the same press.
    if (element && event.timeStamp - done > LONG) action(element);
  });
}
