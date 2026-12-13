import path from 'path';
import type { Plugin } from 'rolldown';
import { purpletSourceCode } from '../utils/fs';

/** Keeps packages (bare imports) external, so only the bot's own code is bundled. */
export function pluginPurpletExternals(aliases: string[] = []): Plugin {
  return {
    name: 'purplet-externals',
    resolveId(id) {
      const isPackage =
        /^[\w@]/.test(id) && !path.isAbsolute(id) && !aliases.some(alias => id.startsWith(alias));
      if (isPackage || id.startsWith(purpletSourceCode)) {
        return { id, external: true };
      }
      return null;
    },
  };
}
