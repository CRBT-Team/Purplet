import { capitalize } from '$lib/utils';
import { $slashCommand, OptionBuilder } from 'purplet';

const runtime = process.versions.bun ? 'bun' : process.versions.deno ? 'deno' : 'node';
const versionStr = `${runtime} ${process.versions[runtime]}`;

export default $slashCommand({
  name: 'hello',
  description: 'Say hello',
  options: new OptionBuilder() //
    .string('who', 'to who you are saying hello to'),
  async handle(options) {
    this.showMessage(`Hello ${capitalize(options.who ?? 'World')}! Running ${versionStr}!`);
  },
});
