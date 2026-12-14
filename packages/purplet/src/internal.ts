// Purplet internal APIs
// While you *can* use stuff defined here, changes here may not follow semver.

export * from './lib/env';
export * from './lib/GatewayBot';
export * from './lib/GuildCommandManager';
export * from './lib/hook-merge';
export * from './utils/arraybuffer';
export * from './utils/build-phase-1';
export * from './utils/feature';
export * from './utils/is-directly-run';
export * from './utils/dotenv';
export * from './cli/errors';
export {
  CLIError,
  createLogger,
  injectLogger,
  isDebug,
  isUnicodeSupported,
  Logger,
  logSymbols,
  Spinner,
  type LogFunction,
} from '@purplet/utils';
export { $interaction } from './lib/hook-core';
export * from './lib/hook-run';
export { createInteraction } from './structures';
