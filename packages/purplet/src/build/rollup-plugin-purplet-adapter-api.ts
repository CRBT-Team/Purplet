import type { Plugin } from 'rolldown';
import dynamicVirtual from './rollup-plugin-dynamic-virtual';
import { entrypointsDir } from '../utils/entrypoints';

/** Provides `$$adapter` */
export function pluginAdapterAPI(): Plugin {
  return dynamicVirtual('adapter-api', [
    {
      match: /^\$\$adapter$/,
      load: () =>
        [
          `export { setGlobalEnv, GatewayBot, setRestOptions } from 'purplet/internal';`,
          `export { handleInteraction, verifyRequest } from '${entrypointsDir}runtime.ts';`,
        ].join('\n'),
    },
  ]);
}
