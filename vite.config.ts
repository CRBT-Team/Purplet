import { defineConfig } from 'vite-plus';

export default defineConfig({
  fmt: {
    singleQuote: true,
    printWidth: 100,
    arrowParens: 'avoid',
    trailingComma: 'es5',
    ignorePatterns: [
      '**/dist/**',
      '**/.purplet/**',
      '**/CHANGELOG.md',
      'sites/**',
      '**/routes.generated.*',
    ],
  },
  lint: {
    plugins: ['typescript', 'unicorn', 'oxc', 'import'],
    ignorePatterns: ['**/dist/**', '**/.purplet/**', 'sites/**', '**/routes.generated.*'],
    rules: {
      'typescript/consistent-type-imports': ['error', { disallowTypeAnnotations: false }],
      // Adapter entrypoints need it for the virtual `$$` module types.
      'typescript/triple-slash-reference': 'off',
      // Interaction classes merge with interfaces to type their response mixins.
      'typescript/no-unsafe-declaration-merging': 'off',
    },
  },
  pack: {
    format: 'esm',
    platform: 'node',
    dts: true,
  },
  test: {
    include: ['packages/*/src/**/*.test.ts'],
  },
});
