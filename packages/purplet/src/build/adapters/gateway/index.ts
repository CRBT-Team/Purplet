import type { Adapter } from '../../adapter';
import { pluginPurpletExternals } from '../../rollup-plugin-purplet-externals';
import { entrypointsDir } from '../../../utils/entrypoints';

const input = `${entrypointsDir}gateway.ts`;

export function gateway(): Adapter {
  return {
    name: 'gateway',
    input,
    config(e) {
      e.addRollupPlugin(pluginPurpletExternals(Object.keys(e.config.alias)));
    },
    async adapt(builder) {
      await builder.writeRollup();
    },
  } as Adapter;
}
