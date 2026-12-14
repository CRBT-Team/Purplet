import { Logger } from '@purplet/utils';
import { asyncMap } from '@purplet/utils';
import type { ShardManagerOptions } from '@purplet/gateway';
import { GatewayExitError, ShardManager } from '@purplet/gateway';
import { deepEqual } from 'fast-equals';
import type {
  GatewayDispatchPayload,
  GatewayIntentBits,
  GatewayPresenceUpdateData,
  GatewayReadyDispatchData,
  RESTPutAPIApplicationCommandsJSONBody,
} from 'purplet/types';
import { GatewayDispatchEvents } from 'purplet/types';
import { rest, setGlobalEnv } from './env';
import { FeatureLoader } from './FeatureLoader';
import type { Feature } from './hook';
import { FEATURE } from './hook';
import {
  $applicationCommands,
  $dispatch,
  $initialize,
  $intents,
  $interaction,
  $presence,
} from './hook-core';
import { mergeCommands, mergeIntents, mergePresence } from './hook-core-merge';
import { runHook } from './hook-run';
import { errorFromGatewayClientExitError } from '../cli/errors';
import { GuildCommandManager, type AllowedGuildRules } from './GuildCommandManager';
import { $gatewayEvent } from '../hooks';
import { markFeatureInternal } from '../internal';
import type { InteractionResponse } from '../structures';
import { ApplicationFlagsBitfield, createInteraction, User } from '../structures';
import type { Cleanup } from '../utils/types';

export interface GatewayBotOptions {
  /** Bot Token. */
  token: string;
  /** Initial list of features that this bot has. */
  features?: Feature[];
  /**
   * If set to true, assumes a development-mode style where commands are deployed per-guild. Do not
   * set while in production.
   */
  deployGuildCommands?: boolean;
  /**
   * If set to true alongside `deployGuildCommands`, will also clear all commands. Do not set while
   * in production.
   */
  deployGuildCommandsCleanup?: boolean;
  /** Rules for command deployment if `deployGuildCommands` is enabled. */
  guildRules?: AllowedGuildRules;
  /** Number of shards. Defaults to Discord's recommendation. */
  shardCount?: number;
  /** Which shard ids this process runs. Defaults to all of them. */
  shardIds?: number[];
}

export interface PatchFeatureInput {
  add?: Feature[];
  remove?: Feature[];
}

/** Starts every shard, and resolves with the manager and the first READY payload. */
async function createGatewayClient(options: ShardManagerOptions) {
  const client = new ShardManager(options);
  let ready: GatewayReadyDispatchData | undefined;
  const off = client.on(GatewayDispatchEvents.Ready, data => {
    ready ??= data;
  });

  try {
    await client.connect();
  } catch (e) {
    client.close();
    throw e instanceof GatewayExitError ? errorFromGatewayClientExitError(e, client) : e;
  } finally {
    off();
  }
  return [client, ready!] as const;
}

/**
 * GatewayBot is a class that contains a feature loader and a gateway client, and properly
 * implements the 6 core hooks.
 */
// TODO: Rename this class to avoid confusion with `Gateway`
// TODO: split off command deploying logic to a `GuildCommandManager` class
export class GatewayBot {
  features = new FeatureLoader();
  gateway: ShardManager | null = null;

  #application?: { id: string; flags: ApplicationFlagsBitfield };
  #user?: User;
  #running = false;
  /** Cleanup functions of running `$initialize` features, so they can be stopped on removal. */
  #cleanups = new Map<Feature, Cleanup>();
  #cachedIntents?: GatewayIntentBits;
  #cachedPresence?: GatewayPresenceUpdateData;
  #cachedCommandData?: RESTPutAPIApplicationCommandsJSONBody;
  /** Deploys commands per guild, in development mode. */
  guildCommands?: GuildCommandManager;

  get application() {
    if (!this.#application) {
      throw new Error('GatewayBot.application is not yet ready');
    }
    return this.#application;
  }

  get user() {
    if (!this.#user) {
      throw new Error('GatewayBot.user is not yet ready');
    }
    return this.#user;
  }

  get id() {
    return this.user.id;
  }

  constructor(readonly options: GatewayBotOptions) {
    if (this.options.features) {
      this.features.add(this.options.features);
    }
    if (this.options.deployGuildCommands) {
      this.guildCommands = new GuildCommandManager(() => this.application.id, options.guildRules);
      this.features.add([
        markFeatureInternal(
          'dev.deployGuildCommands',
          $gatewayEvent('GUILD_CREATE', guild => this.guildCommands?.deploy(guild))
        ),
        markFeatureInternal(
          'dev.forgetGuildCommands',
          $gatewayEvent('GUILD_DELETE', guild => {
            if (!guild.unavailable) this.guildCommands?.forget(guild.id);
          })
        ),
      ]);
    }
  }

  async start() {
    if (this.#running) {
      throw new Error('GatewayBot is already running');
    }
    this.#running = true;

    Logger.debug(`starting gateway bot, guildCommands=${this.options.deployGuildCommands}`);
    await this.initializeFeatures(this.features.features);
    await this.startClient();
  }

  private async startClient() {
    // Get gateway configuration
    const [intents, presence] = await Promise.all([
      this.#cachedIntents ?? runHook(this.features, $intents, mergeIntents),
      this.#cachedPresence ?? runHook(this.features, $presence, mergePresence),
    ]);

    this.#cachedIntents = intents;
    this.#cachedPresence = presence;

    // Create gateway client
    const [gateway, readyData] = await createGatewayClient({
      token: this.options.token,
      shardCount: this.options.shardCount,
      shardIds: this.options.shardIds,
      intents,
      presence,
    });
    this.gateway = gateway;
    this.#user = new User(readyData.user);

    // TODO: implement Application class
    this.#application = {
      id: readyData.application.id,
      flags: new ApplicationFlagsBitfield(readyData.application.flags),
    };

    setGlobalEnv({
      application: this.#application,
      botUser: this.#user,
      gateway,
    });

    // Dispatch Hooks
    this.gateway.on('*', (payload: GatewayDispatchPayload) => {
      runHook(this.features, $dispatch, payload);
    });

    // Interaction hooks
    this.gateway.on(GatewayDispatchEvents.InteractionCreate, i => {
      const responseHandler = async (response: InteractionResponse) => {
        await rest.interactionResponse.createInteractionResponse({
          interactionId: i.id,
          interactionToken: i.token,
          body: {
            type: response.type,
            // @ts-expect-error casting from unknown to interaction response data
            data: response.data,
          },
          files: response.files,
        });
      };

      const interaction = createInteraction(i, responseHandler);
      runHook(this.features, $interaction, interaction);
    });

    if (this.options.deployGuildCommands) {
      this.#cachedCommandData = await runHook(this.features, $applicationCommands, mergeCommands);
      await this.updateCommands(this.#cachedCommandData);
    }
  }

  private async updateCommands(commands: RESTPutAPIApplicationCommandsJSONBody) {
    this.#cachedCommandData = commands;
    if (commands.length === 0) {
      Logger.debug('there are no application commands');
    }
    await this.guildCommands?.setCommands(commands);
  }

  private async initializeFeatures(features: readonly Feature[]) {
    await asyncMap(
      features.filter(feature => feature[FEATURE].hook.id === $initialize.id),
      async feature => {
        this.#cleanups.set(feature, await runHook([feature], $initialize, undefined));
      }
    );
  }

  private async cleanupFeatures(features: readonly Feature[]) {
    await asyncMap(features, async feature => {
      await this.#cleanups.get(feature)?.();
      this.#cleanups.delete(feature);
    });
  }

  async close() {
    await Promise.all([this.cleanupFeatures([...this.#cleanups.keys()]), this.gateway?.close()]);
  }

  async patchFeatures({ add = [], remove = [] }: PatchFeatureInput) {
    const coreFeaturesRemoved = this.features.remove(remove);
    const coreFeaturesAdded = this.features.add(add);

    Logger.debug(`patching features, ${add.length} add, ${remove.length} remove.`);

    if (!this.#running) {
      return;
    }

    await this.cleanupFeatures(coreFeaturesRemoved);
    await this.initializeFeatures(coreFeaturesAdded);

    const newIntents = await runHook(this.features, $intents, mergeIntents);
    const newPresence = await runHook(this.features, $presence, mergePresence);
    const newCommandData = await runHook(this.features, $applicationCommands, mergeCommands);

    if (newIntents !== this.#cachedIntents) {
      this.#cachedIntents = newIntents;
      this.gateway?.close();
      await this.startClient();
    } else if (!deepEqual(newPresence, this.#cachedPresence)) {
      this.#cachedPresence = newPresence;
      this.gateway?.updatePresence(newPresence);
    }

    if (this.options.deployGuildCommands) {
      if (!deepEqual(newCommandData, this.#cachedCommandData)) {
        this.#cachedCommandData = newCommandData;
        this.updateCommands(newCommandData);
      }
    }
  }
}
