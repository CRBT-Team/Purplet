import { ApplicationIntegrationType, InteractionContextType } from 'discord-api-types/v10';
import type { PermissionFlagsBits } from 'purplet/types';
import type { BitfieldResolvable } from '../structures';
import { PermissionsBitfield } from '../structures';

/** Where an app can be installed: to a server, or to a user's account. */
export type CommandInstallType = 'guild' | 'user';
/** Where a command shows up: servers, the bot's DMs, or other DMs and group DMs. */
export type CommandContext = 'guild' | 'botDM' | 'privateChannel';

const installTypes = {
  guild: ApplicationIntegrationType.GuildInstall,
  user: ApplicationIntegrationType.UserInstall,
};

const contexts = {
  guild: InteractionContextType.Guild,
  botDM: InteractionContextType.BotDM,
  privateChannel: InteractionContextType.PrivateChannel,
};

export interface CommandPermissionsInput {
  /** Permissions a member needs to see the command by default. Admins can change them. */
  permissions?: BitfieldResolvable<typeof PermissionFlagsBits>;
  /** @deprecated Use `contexts` instead. `false` means `contexts: ['guild']`. */
  allowInDM?: boolean;
  /**
   * Install types the command is available for. Add `'user'` for a user-installable command.
   * Defaults to the app's default install types.
   */
  installTypes?: CommandInstallType[];
  /** Where the command can be used. Defaults to everywhere the install type allows. */
  contexts?: CommandContext[];
  /** Restricts the command to age-restricted channels. */
  nsfw?: boolean;
}

export function resolveCommandPermissions(input: CommandPermissionsInput) {
  const context = input.contexts ?? (input.allowInDM === false ? ['guild'] : undefined);
  return {
    default_member_permissions: input.permissions
      ? PermissionsBitfield.resolve(input.permissions).toString()
      : null,
    integration_types: input.installTypes?.map(x => installTypes[x]),
    contexts: context?.map(x => contexts[x as CommandContext]),
    nsfw: input.nsfw,
  };
}
