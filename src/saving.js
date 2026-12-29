// Saves changes one after another, so they arrive in the order they were made.
// A change that fails is kept, joined with later ones, and sent again on the
// next change, or when `flush` is called. Nothing typed is ever rolled back.
// It then waits behind the others, so one that is refused doesn't stop them.
//
// With `keepAs`, a name, what isn't sent yet is also kept in the browser, and is
// still there after the page was closed. The next time, `waiting` has it: put it
// on top of what comes from the server, and call `flush`. Three things to know:
// - A change can arrive twice, when the page closes before the answer came. So
//   sending it again must do no harm.
// - A change has to survive JSON, and so does its id.
// - Two tabs with the same name don't know about each other: the last one to
//   save decides what is kept.

function createShelf(name, storage) {
  return {
    read() {
      try {
        const kept = JSON.parse(storage().getItem(name));
        return kept.every(Array.isArray) ? kept : [];
      } catch {
        return []; // not allowed, or not ours
      }
    },
    write(changes) {
      try {
        if (changes.length) storage().setItem(name, JSON.stringify(changes));
        else storage().removeItem(name);
      } catch {
        // Full, or not allowed. Everything still works until the page closes.
      }
    },
  };
}

export function createSaver({
  send,
  onTrouble,
  onSaved,
  keepAs,
  storage = () => localStorage, // a function, because asking for it can fail too
}) {
  const shelf = keepAs ? createShelf(keepAs, storage) : null;
  const waiting = new Map(shelf?.read()); // id → what isn't saved yet
  let sending = null; // the one that is on its way, as [id, change]
  let running = null;

  /** All that the server hasn't confirmed, as [id, change]. */
  function unconfirmed() {
    const all = new Map(sending ? [sending] : []);
    for (const [id, change] of waiting)
      all.set(id, { ...all.get(id), ...change });
    return [...all];
  }
  const keep = () => shelf?.write(unconfirmed());

  async function drain() {
    try {
      while (waiting.size) {
        const [id, change] = waiting.entries().next().value;
        waiting.delete(id);
        sending = [id, change];
        try {
          await send(id, change);
        } catch (error) {
          waiting.set(id, { ...change, ...waiting.get(id) });
          throw error;
        } finally {
          sending = null;
          keep();
        }
      }
      onSaved();
      return true;
    } catch (error) {
      onTrouble(error);
      return false;
    } finally {
      running = null;
    }
  }

  /** True once everything is saved. */
  const flush = () => (running ??= waiting.size ? drain() : null) ?? true;

  return {
    save(id, change) {
      waiting.set(id, { ...waiting.get(id), ...change });
      keep(); // before it is sent: the page can close at any moment
      return flush();
    },
    flush,
    forget(id) {
      const was = waiting.delete(id);
      keep();
      return was;
    },
    get waiting() {
      return unconfirmed();
    },
    get unsaved() {
      return waiting.size > 0 || running !== null;
    },
  };
}
