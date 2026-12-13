import { fileURLToPath } from 'node:url';

/** Folder holding the adapter entrypoints, shipped as source and compiled into each bot build. */
export const entrypointsDir = fileURLToPath(new URL('../entrypoints/', import.meta.url)).replace(
  /\\/g,
  '/'
);
