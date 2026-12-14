// Small type helpers, replacing the ones from @paperdave/utils.
export type Awaitable<T> = T | Promise<T>;
export type Dict<T> = Record<string, T>;
export type Class<T = any> = new (...args: any[]) => T;
export type EmptyObject = Record<never, never>;
export type ForceSimplify<T> = { [K in keyof T]: T[K] } & {};
export type Overwrite<T, U> = Omit<T, keyof U> & U;
export type DeepPartial<T> = T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;
/** Read-only view of a value. Shallow on purpose: deep versions blow up on Vite's config types. */
export type Immutable<T> = Readonly<T>;
