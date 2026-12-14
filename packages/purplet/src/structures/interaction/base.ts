import type { Awaitable } from '@purplet/utils';
import type { RawFile } from '@purplet/rest';
import type { APIInteraction, APIPingInteraction, InteractionResponseType } from 'purplet/types';
import { ApplicationIntegrationType, InteractionContextType } from 'discord-api-types/v10';
import type { CommandContext, CommandInstallType } from '../../utils/permissions';
import { PermissionsBitfield } from '../bit-field';
import { EmptyGuild } from '../guild';
import { InteractionExecutingUser } from '../user';
import { createInstanceofGuard } from '../../utils/class';

export type InteractionResponseHandler = (r: InteractionResponse) => Awaitable<void>;
export type APINonPingInteraction = Exclude<APIInteraction, APIPingInteraction>;

export interface InteractionResponse {
  type: InteractionResponseType;
  data: unknown;
  files?: RawFile[];
}

export abstract class Interaction<Data extends APINonPingInteraction = APINonPingInteraction> {
  static is = createInstanceofGuard<Interaction>(Interaction as any);

  #onRespond: InteractionResponseHandler | undefined;
  #replied = false;

  constructor(
    readonly raw: Data,
    onRespond?: InteractionResponseHandler
  ) {
    this.#onRespond = onRespond;
  }

  get applicationId() {
    return this.raw.application_id;
  }

  get appPermissions() {
    return new PermissionsBitfield(this.raw.app_permissions);
  }

  get guild() {
    return this.raw.guild_id ? new EmptyGuild({ id: this.raw.guild_id }) : null;
  }

  get guildLocale() {
    return this.raw.guild_locale ?? this.raw.locale;
  }

  get locale() {
    return this.raw.locale ?? this.raw.guild_locale;
  }

  get id() {
    return this.raw.id;
  }

  get member() {
    return this.raw.member;
  }

  get token() {
    return this.raw.token;
  }

  get type() {
    return this.raw.type;
  }

  /** Where the interaction was used: `'guild'`, `'botDM'` or `'privateChannel'`. */
  get context(): CommandContext | null {
    switch (this.raw.context) {
      case InteractionContextType.Guild:
        return 'guild';
      case InteractionContextType.BotDM:
        return 'botDM';
      case InteractionContextType.PrivateChannel:
        return 'privateChannel';
      default:
        return null;
    }
  }

  /**
   * Install types that authorized this interaction, with the id of who installed it: the guild id
   * for guild installs, the user id for user installs.
   */
  get authorizingInstalls(): Partial<Record<CommandInstallType, string>> {
    const owners = this.raw.authorizing_integration_owners ?? {};
    return {
      guild: owners[ApplicationIntegrationType.GuildInstall],
      user: owners[ApplicationIntegrationType.UserInstall],
    };
  }

  /**
   * Whether the app is only usable here because a user installed it. The bot is then not in the
   * guild, so guild resources (channels, roles...) cannot be fetched.
   */
  get isUserInstallOnly() {
    return !this.authorizingInstalls.guild && !!this.authorizingInstalls.user;
  }

  get user(): InteractionExecutingUser {
    return new InteractionExecutingUser(this.raw.user ?? this.raw.member!.user, this);
  }

  protected async respond(response: InteractionResponse) {
    if (this.#replied) {
      throw new Error('Cannot respond to an interaction twice');
    }
    this.#replied = true;

    if (this.#onRespond) {
      await this.#onRespond(response);
    } else {
      throw new Error(
        'This interaction cannot be responded to. (onRespond not set in constructor)'
      );
    }
  }

  get replied() {
    return this.#replied;
  }
}
