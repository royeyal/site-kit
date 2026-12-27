// Swiping a sheet down to put it away, as on any iPhone sheet. It
// follows the finger once its content is at the top and can't scroll further.
const FAR = 0.3; // of its own height
const FAST = 0.4; // pixels per millisecond
const STILL = 90; // ms without moving, and it is no longer a flick

export function setUpSheet(sheet, { enabled, onClose }) {
  let start = null; // where the finger went down
  let pull = 0; // how far the sheet is dragged
  let speed = 0;
  let last = null;

  sheet.addEventListener('touchstart', (event) => {
    const [touch] = event.touches;
    // A slider needs its own drags.
    const busy = event.target.closest('input[type=range]');
    start =
      enabled() && !busy && event.touches.length === 1
        ? { x: touch.clientX, y: touch.clientY }
        : null;
    pull = speed = 0;
    last = { y: touch.clientY, time: event.timeStamp };
  });

  sheet.addEventListener(
    'touchmove',
    (event) => {
      if (!start) return;
      const [{ clientX: x, clientY: y }] = event.touches;
      if (!pull) {
        // Up, sideways, or still scrolling: this one isn't for the sheet.
        const down = y - start.y > Math.abs(x - start.x);
        if (!down || sheet.scrollTop > 0) {
          if (Math.hypot(x - start.x, y - start.y) > 8) start = null;
          return;
        }
      }
      event.preventDefault();
      speed = (y - last.y) / Math.max(1, event.timeStamp - last.time);
      last = { y, time: event.timeStamp };
      pull = Math.max(0.1, y - start.y);
      sheet.style.transition = 'none';
      sheet.style.translate = `0 ${pull}px`;
    },
    { passive: false }
  );

  function release(event) {
    if (!start) return;
    start = null;
    if (!pull) return;
    // Without these the stylesheet takes over, and eases it to its place.
    sheet.style.transition = sheet.style.translate = '';
    const flicked = speed > FAST && event.timeStamp - last.time < STILL;
    const away = pull > sheet.offsetHeight * FAR || flicked;
    if (away && event.type === 'touchend') onClose();
  }
  sheet.addEventListener('touchend', release);
  sheet.addEventListener('touchcancel', release);
}
