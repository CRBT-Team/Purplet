import type { LogFunction } from '@paperdave/logger';
import type { Awaitable, Immutable } from '@paperdave/utils';
import type { InputOptions, OutputOptions, Plugin } from 'rolldown';
import type { ResolvedConfig } from '../config/types';

export interface PurpletRollupOptions extends InputOptions {
  // Output options, passed to `bundle.write()` by `writeRollup`.
  output?: OutputOptions;
}

export interface Adapter {
  name: string;
  version?: string;
  input: string;
  /** JSON data available via `import '$$options'` */
  options?: any;

  config?(event: RollupConfigEvent): Awaitable<void>;
  adapt(event: AdaptEvent): Awaitable<void>;
}

export interface RollupConfigEvent {
  config: Immutable<ResolvedConfig>;
  /** The Rolldown options, which can be mutated. */
  rollup: PurpletRollupOptions;

  addRollupPlugin(plugin: Plugin): void;
  addExternal(id: string): void;
}

export interface AdaptEvent {
  config: Immutable<ResolvedConfig>;

  log: LogFunction;
  debug: LogFunction;

  rimraf(dir: string): Promise<void>;
  mkdirp(dir: string): Promise<unknown>;

  getBuildDir(): string;
  getTempDir(): string;
  getSourceDir(): string;

  writeRollup(file?: string): Promise<void>;
}
