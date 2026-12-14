import { asyncMap, Logger } from '@purplet/utils';
import type {
  APIGuild,
  RESTPutAPIApplicationCommandsJSONBody,
  RESTPutAPIApplicationGuildCommandsJSONBody,
} from 'discord-api-types/v10';
import { errorTooManyGuilds } from '../cli/errors';
import { rest } from './env';

export interface AllowedGuildRules {
  include?: string[];
  exclude?: string[];
}

type GuildInfo = Pick<APIGuild, 'name' | 'id'>;

/**
 * Deploys application commands per guild, for development mode: guild commands update instantly,
 * unlike global ones. Each guild is only updated when its commands actually changed, so READY and
 * the GUILD_CREATE burst that follows it don't deploy everything twice.
 */
export class GuildCommandManager {
  #commands: RESTPutAPIApplicationGuildCommandsJSONBody = [];
  #serialized = '[]';
  /** Serialized commands last deployed to each guild. */
  #deployed = new Map<string, string>();

  constructor(
    readonly applicationId: () => string,
    readonly rules: AllowedGuildRules = {}
  ) {}

  isGuildAllowed(id: string) {
    const { include = [], exclude = [] } = this.rules;
    if (include.length > 0 && !include.includes(id)) return false;
    return !exclude.includes(id);
  }

  /** Sets the commands and deploys them to every guild the bot is in. */
  async setCommands(commands: RESTPutAPIApplicationCommandsJSONBody) {
    // `integration_types` and `contexts` only exist on global commands.
    this.#commands = commands.map(
      ({ integration_types: _i, contexts: _c, ...command }) => command
    ) as RESTPutAPIApplicationGuildCommandsJSONBody;
    this.#serialized = JSON.stringify(commands);

    const guilds = (await rest.user.getCurrentUserGuilds()).filter(x => this.isGuildAllowed(x.id));
    if (guilds.length > 75) {
      throw errorTooManyGuilds();
    }
    if (guilds.length >= 5) {
      Logger.warn(
        `Your development bot is in ${guilds.length} guilds. Commands are deployed to each of them, which slows things down. Run "purplet guild-manager" to leave some.`
      );
    }

    await asyncMap(guilds, guild => this.deploy(guild));
  }

  /** Deploys the current commands to one guild, if they changed there. */
  async deploy(guild: GuildInfo) {
    if (!this.isGuildAllowed(guild.id) || this.#deployed.get(guild.id) === this.#serialized) {
      return;
    }
    // Set before the request, so concurrent calls for the same guild don't both deploy.
    this.#deployed.set(guild.id, this.#serialized);
    try {
      await rest.applicationCommand.bulkOverwriteGuildApplicationCommands({
        guildId: guild.id,
        applicationId: this.applicationId(),
        body: this.#commands,
      });
      Logger.info(`updated commands on ${guild.name}`);
    } catch {
      this.#deployed.delete(guild.id);
      Logger.warn(`could not update commands on ${guild.name} (${guild.id})`);
    }
  }

  /** Forgets a guild, e.g. when the bot leaves it. */
  forget(guildId: string) {
    this.#deployed.delete(guildId);
  }
}
