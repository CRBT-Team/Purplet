import chalk from 'chalk';
import fs from 'fs/promises';
import path from 'path';
import { isUnicodeSupported, logSymbols, Spinner, createLogger } from '@purplet/utils';
import { existsSync } from 'node:fs';
import { buildPurpletBot } from '../build';
import { loadConfig } from '../config';
import { writeTSConfig } from '../config/tsconfig';

export interface BuildOptions {
  root: string;
}

export async function buildGateway(options: BuildOptions) {
  const spinner = new Spinner({ text: 'Building Purplet application' });
  const config = await loadConfig(options.root);
  await writeTSConfig(config);

  // Empty build folder
  if (existsSync(config.paths.build)) {
    await fs.rm(config.paths.build, { recursive: true });
  }
  await fs.mkdir(config.paths.build, { recursive: true });

  try {
    const { mainOutput } = await buildPurpletBot(config, spinner);
    const tada = isUnicodeSupported ? '🎉' : logSymbols.success;
    const out = './' + path.relative(process.cwd(), mainOutput);

    const text = spinner.text;
    createLogger('•', { color: 'gray' })(text);
    spinner.stop(chalk.green.bold(`${tada} built to ${out}`));
  } catch (error: any) {
    spinner.error(error);
  }
}
