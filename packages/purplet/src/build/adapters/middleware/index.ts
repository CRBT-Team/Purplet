import { copyFile } from 'fs/promises';
import type { Adapter } from '../../adapter';
import { pluginPurpletExternals } from '../../rollup-plugin-purplet-externals';
import { entrypointsDir } from '../../../utils/entrypoints';

const input = `${entrypointsDir}middleware.ts`;
const types = `${entrypointsDir}middleware.types.d.ts`;

export interface MiddlewareAdapterOptions {
  /** Default port. can be overridden at runtime with $PORT. defaults to 3000. */
  port?: number;
}

export function middleware(options: MiddlewareAdapterOptions = {}) {
  return {
    name: 'middleware',
    input,
    options: {
      port: options.port ?? 3000,
    },
    config(e) {
      e.addRollupPlugin(pluginPurpletExternals(Object.keys(e.config.alias)));
    },
    async adapt(builder) {
      await builder.writeRollup();
      await copyFile(types, `${builder.getBuildDir()}/index.d.ts`);
    },
  } as Adapter;
}
