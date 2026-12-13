import type { Plugin } from 'rolldown';
import dynamicVirtual from './rollup-plugin-dynamic-virtual';
import type { ResolvedConfig } from '../config/types';
import { RUNTIME_CONFIG_KEYS } from '../config/types';

/** Provides `$$config` */
export function pluginConfig(config: ResolvedConfig): Plugin {
  const runtimeConfig = {} as any;
  for (const key of RUNTIME_CONFIG_KEYS) {
    runtimeConfig[key] = config[key];
  }

  return dynamicVirtual('config', [
    {
      match: /^\$\$config$/,
      load: () => `export default ${JSON.stringify(runtimeConfig)}`,
    },
  ]);
}
