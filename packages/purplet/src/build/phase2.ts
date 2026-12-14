import { Logger, createLogger } from '@purplet/utils';
import type { InputOptions, Plugin } from 'rolldown';
import { rolldown, VERSION as ROLLDOWN_VERSION } from 'rolldown';
import type { Adapter, PurpletRollupOptions, RollupConfigEvent } from './adapter';
import { pluginAdapterAPI } from './rollup-plugin-purplet-adapter-api';
import { pluginConfig } from './rollup-plugin-purplet-config';
import { pluginEntrypoints } from './rollup-plugin-purplet-entry';
import { pluginFeatures } from './rollup-plugin-purplet-features';
import { pluginOptions } from './rollup-plugin-purplet-options';
import type { ResolvedConfig } from '../config/types';
import type { FeatureScan } from '../utils/build-phase-1';
import { entrypointsDir } from '../utils/entrypoints';
import { VERSION } from '../version';

const builtInEntrypoint = `${entrypointsDir}builtin.ts`;

export interface Phase2Options {
  config: ResolvedConfig;
  sharedOptions: InputOptions;
  adapter: Adapter;
  featureScan: FeatureScan;
}

/** Phase 2 is bundling the bot with the adapter's entrypoint. */
export async function buildPhase2({ config, adapter, sharedOptions, featureScan }: Phase2Options) {
  const log = createLogger('build:phase2', { debug: true });

  log('using entrypoint: %s', adapter.input);

  const plugins: Plugin[] = [
    pluginEntrypoints([builtInEntrypoint, adapter.input]),
    pluginConfig(config),
    pluginFeatures({ config, featureScan }),
    pluginAdapterAPI(),
  ];
  if (adapter.options !== undefined) {
    plugins.push(pluginOptions(adapter.options));
  }
  const externals: string[] = [];

  const rollupConfig: PurpletRollupOptions = {
    ...sharedOptions,
    input: '$$entrypoint',
    plugins,
    external: externals,
    output: {
      format: 'esm',
      sourcemap: true,
      banner: [
        `// Built by Purplet v${VERSION} and Rolldown ${ROLLDOWN_VERSION}`,
        `// Adapter: ${adapter.name}${adapter.version ? ` v${adapter.version}` : ''}`,
      ].join('\n'),
    },
    onwarn(warning) {
      Logger.warn(warning.message);
    },
  };

  const event: RollupConfigEvent = {
    config,
    rollup: rollupConfig,
    addRollupPlugin: plugin => plugins.push(plugin),
    addExternal: id => externals.push(id),
  };
  await adapter.config?.(event);

  if (process.env.DEBUG_ROLLUP_CONFIG) {
    log('merged rolldown config:');
    log({ ...rollupConfig, plugins: plugins.map(p => p.name) });
  } else {
    log('set $DEBUG_ROLLUP_CONFIG to print the merged rolldown config');
  }

  const { output: _, ...inputOptions } = rollupConfig;
  try {
    const bundle = await rolldown(inputOptions);
    return { bundle, rollupConfig };
  } catch (error) {
    Logger.error('Rolldown failed to build.');
    throw error;
  }
}
