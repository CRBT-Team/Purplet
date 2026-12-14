/** Minimal typed event emitter, with single-argument events. Replaces @paperdave/events. */
export class Emitter<T extends Record<string, any> = Record<string, unknown>> {
  #listeners = new Map<keyof T, Set<(data: any) => void>>();

  /** Adds a listener. Returns a function that removes it. */
  on<K extends keyof T>(event: K, listener: (data: T[K]) => void): () => void {
    let set = this.#listeners.get(event);
    if (!set) this.#listeners.set(event, (set = new Set()));
    set.add(listener);
    return () => this.off(event, listener);
  }

  /** Like `on`, but the listener runs once. */
  once<K extends keyof T>(event: K, listener: (data: T[K]) => void): () => void {
    const off = this.on(event, data => {
      off();
      listener(data);
    });
    return off;
  }

  off<K extends keyof T>(event: K, listener: (data: T[K]) => void) {
    this.#listeners.get(event)?.delete(listener);
  }

  emit<K extends keyof T>(event: K, ...[data]: undefined extends T[K] ? [T[K]?] : [T[K]]) {
    const listeners = this.#listeners.get(event);
    if (!listeners) return;
    // Copied, so listeners can remove themselves while we iterate.
    for (const listener of Array.from(listeners)) listener(data);
  }

  removeAllListeners(event?: keyof T) {
    if (event === undefined) this.#listeners.clear();
    else this.#listeners.delete(event);
  }
}
