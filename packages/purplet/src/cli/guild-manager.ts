import { createInterface } from 'node:readline/promises';
import { Rest } from '@purplet/rest';
import { Logger } from '@purplet/utils';
import chalk from 'chalk';
import { errorNoToken } from './errors';

export interface GuildManagerOptions {
  root: string;
}

/** Lists the bot's guilds and lets you leave some, to stay under dev mode's 75 guild limit. */
export async function guildManager(_options: GuildManagerOptions) {
  const token = process.env.DISCORD_TOKEN;
  if (!token) throw errorNoToken();

  const rest = new Rest({ token });
  const rl = createInterface({ input: process.stdin, output: process.stdout });

  try {
    while (true) {
      const guilds = await rest.user.getCurrentUserGuilds({ query: { with_counts: true } });
      console.log();
      console.log(chalk.magentaBright(`The bot is in ${guilds.length} guilds:`));
      guilds.forEach((guild, i) => {
        const members = guild.approximate_member_count;
        console.log(
          `${chalk.gray(String(i + 1).padStart(3))}  ${guild.name} ${chalk.gray(`(${guild.id}${members ? `, ${members} members` : ''})`)}`
        );
      });
      console.log();

      const answer = await rl.question(
        `Guilds to leave (numbers separated by spaces, empty to quit): `
      );
      const picked = [
        ...new Set(
          answer
            .split(/[\s,]+/)
            .filter(Boolean)
            .map(x => guilds[Number(x) - 1])
        ),
      ].filter(x => !!x);
      if (picked.length === 0) return;

      console.log(picked.map(x => `  - ${x.name}`).join('\n'));
      const confirm = await rl.question(
        chalk.yellow(`Leave these ${picked.length} guilds? [y/N] `)
      );
      if (confirm.trim().toLowerCase() !== 'y') continue;

      for (const guild of picked) {
        await rest.user.leaveGuild({ guildId: guild.id });
        Logger.success(`Left ${guild.name}`);
      }
    }
  } finally {
    rl.close();
  }
}
