import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: {
      index: 'src/index.ts',
      adapters: 'src/adapters.ts',
      internal: 'src/internal.ts',
      types: 'src/types.ts',
      env: 'src/env.ts',
      cli: 'src/cli/_cli.ts',
    },
  },
});
