// Saves changes one after another, so they arrive in the order they were made.
// A change that fails is kept, joined with later ones, and sent again on the
// next change, or when `flush` is called. Nothing typed is ever rolled back.

export function createSaver({ send, onTrouble, onSaved }) {
  const waiting = new Map(); // id → what isn't saved yet
  let running = null;

  async function drain() {
    try {
      while (waiting.size) {
        const [id, change] = waiting.entries().next().value;
        waiting.delete(id);
        try {
          await send(id, change);
        } catch (error) {
          waiting.set(id, { ...change, ...waiting.get(id) });
          throw error;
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
      return flush();
    },
    flush,
    forget: (id) => waiting.delete(id),
    get unsaved() {
      return waiting.size > 0 || running !== null;
    },
  };
}
