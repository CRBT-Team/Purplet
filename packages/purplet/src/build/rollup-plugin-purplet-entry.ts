import type { Plugin } from 'rolldown';
import dynamicVirtual from './rollup-plugin-dynamic-virtual';
import { escapeJSString } from './rollup-plugin-purplet-features';

/** Provides `$$entrypoint`, which imports each entrypoint in order and re-exports the last one. */
export function pluginEntrypoints(entrypoints: string[]): Plugin {
  const main = escapeJSString(entrypoints[entrypoints.length - 1]);
  const dynamic = dynamicVirtual('entry', [
    {
      match: /^\$\$entrypoint$/,
      load: () => [
        ...entrypoints.map(x => `import '${escapeJSString(x)}';`),
        `export * from '${main}';`,
        `export { default } from '${main}';`,
      ],
    },
  ]);

  return {
    ...dynamic,
    resolveId(id) {
      const result = (dynamic as any).resolveId(id);
      if (result) {
        return result;
      }

      // Force entrypoints to be non external
      if (entrypoints.includes(id)) {
        return {
          id,
          external: false,
        };
      }
    },
  };
}
