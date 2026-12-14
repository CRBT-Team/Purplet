import path from 'path';
import { Logger, createLogger } from '@purplet/utils';
import { mkdir, rm } from 'fs/promises';
import type { OutputOptions, RolldownBuild } from 'rolldown';
import type { Adapter, AdaptEvent } from './adapter';
import type { ResolvedConfig } from '../config/types';

export interface Phase3Options {
  config: ResolvedConfig;
  bundle: RolldownBuild;
  outputConfig: OutputOptions;
  adapter: Adapter;
}

/** Phase 3 is calling the adapter to write the output. */
export async function buildPhase3({ config, bundle, outputConfig, adapter }: Phase3Options) {
  const log = createLogger('build:phase3', { debug: true });

  let jsFileLocation: string | undefined;

  const buildApi: AdaptEvent = {
    config,
    log: createLogger('adapter:' + adapter.name, { color: 'cyanBright' }),
    debug: createLogger('adapter:' + adapter.name, { debug: true, color: 'cyan' }),

    mkdirp: filepath => mkdir(filepath, { recursive: true }),
    rimraf: filepath => rm(filepath, { recursive: true, force: true }),

    getBuildDir: () => config.paths.build,
    getSourceDir: () => path.join(config.root, 'src'),
    getTempDir: () => config.temp,

    async writeRollup(file = path.join(config.paths.build, 'index.js')) {
      log('writing output to %s', path.relative(process.cwd(), file));
      await bundle.write({
        ...outputConfig,
        file,
      });
      jsFileLocation = file;
      log('wrote output');
    },
  };

  log('calling adapter');
  await adapter.adapt(buildApi);
  await bundle.close();

  if (!jsFileLocation) {
    Logger.warn('Adapter did not call writeRollup. Build may not actually exist.');
  }

  return jsFileLocation ?? config.paths.build;
}
