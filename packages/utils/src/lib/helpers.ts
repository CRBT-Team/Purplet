/** `Promise.all` over a mapped array. */
export function asyncMap<T, R>(
  array: readonly T[],
  fn: (item: T, index: number) => Promise<R> | R
) {
  return Promise.all(array.map(fn));
}

/** Removes duplicate values, keeping the first one. */
export function unique<T>(array: Iterable<T>): T[] {
  return [...new Set(array)];
}
