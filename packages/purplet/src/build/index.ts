import path from 'path';
import chalk from 'chalk';
import { createLogger } from '@purplet/utils';
import type { Spinner } from '@purplet/utils';
import type { InputOptions } from 'rolldown';
import { gateway } from './adapters/gateway';
import { buildPhase1 } from './phase1';
import { buildPhase2 } from './phase2';
import { buildPhase3 } from './phase3';
import type { ResolvedConfig } from '../config/types';

export async function buildPurpletBot(config: ResolvedConfig, spinner?: Spinner) {
  const debug = createLogger('build', { debug: true });

  config.adapter ??= gateway();

  if (spinner) {
    spinner.text += ` with the ${chalk.bold(config.adapter.name)} adapter`;
  }

  // Options shared by phase 1 and 2.
  const alias: Record<string, string> = {};
  for (const [key, value] of Object.entries(config.alias)) {
    alias[key] = path.resolve(value);
  }
  const sharedOptions: InputOptions = {
    platform: 'node',
    resolve: {
      alias,
      extensions: ['.ts', '.mts', '.js', '.mjs', '.json'],
    },
  };

  // Phase 1 is building a map of the bot features.
  debug('starting phase 1');
  const featureScan = await buildPhase1({ config, sharedOptions });

  debug('starting phase 2');
  const { bundle, rollupConfig } = await buildPhase2({
    config,
    adapter: config.adapter,
    sharedOptions,
    featureScan,
  });

  debug('starting phase 3');
  const mainOutput = await buildPhase3({
    config,
    bundle,
    outputConfig: rollupConfig.output ?? {},
    adapter: config.adapter,
  });

  return { mainOutput };
}
