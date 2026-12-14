import { Emitter } from '@purplet/utils';
import type { GatewayPresenceUpdateData, GatewaySendPayload } from 'discord-api-types/gateway';
import { GatewayDispatchEvents } from 'discord-api-types/gateway';
import type { RESTGetAPIGatewayBotResult } from 'discord-api-types/v10';
import { RouteBases, Routes } from 'discord-api-types/v10';
import { Gateway } from './Gateway';
import type { GatewayEventMap } from './GatewayEventMap';
import type { GatewayOptions } from './util';
import { debug } from './util';

export interface ShardManagerOptions extends Omit<GatewayOptions, 'shard' | 'gatewayURL'> {
  /** Number of shards. Defaults to Discord's recommendation from `/gateway/bot`. */
  shardCount?: number;
  /** Which shard ids this process runs. Defaults to all of them. */
  shardIds?: number[];
}

/**
 * Runs several `Gateway` shards and re-emits all their events, so it can be used like a single
 * `Gateway`. Shards are started following Discord's `max_concurrency` identify rate limit.
 */
export class ShardManager extends Emitter<GatewayEventMap> {
  readonly shards = new Map<number, Gateway>();
  shardCount = 1;
  #closed = false;

  constructor(readonly options: ShardManagerOptions) {
    super();
  }

  /** Starts all shards. Resolves when every shard has received its READY. */
  async connect() {
    const info = (await fetch(RouteBases.api + Routes.gatewayBot(), {
      headers: { Authorization: `Bot ${this.options.token}` },
    }).then(x => x.json())) as RESTGetAPIGatewayBotResult;

    if (!info.url) {
      throw new Error('Could not fetch /gateway/bot, is the token valid?');
    }

    this.shardCount = this.options.shardCount ?? info.shards;
    const ids = this.options.shardIds ?? [...Array(this.shardCount).keys()];
    const concurrency = info.session_start_limit.max_concurrency;
    debug(`starting ${ids.length}/${this.shardCount} shards, max_concurrency=${concurrency}`);

    if (info.session_start_limit.remaining < ids.length) {
      throw new Error(
        `Not enough session starts left (${info.session_start_limit.remaining}), they reset in ${Math.ceil(info.session_start_limit.reset_after / 60000)} minutes.`
      );
    }

    // Shards in the same rate limit bucket (id % max_concurrency) must identify 5s apart.
    for (let i = 0; i < ids.length; i += concurrency) {
      if (this.#closed) return;
      if (i > 0) await new Promise(r => setTimeout(r, 5000));
      await Promise.all(ids.slice(i, i + concurrency).map(id => this.spawn(id, info.url)));
    }
  }

  private spawn(id: number, gatewayURL: string) {
    const shard = new Gateway({ ...this.options, gatewayURL, shard: [id, this.shardCount] });
    this.shards.set(id, shard);

    shard.on('*', packet => {
      this.emit('*', packet);
      (this.emit as (t: string, d: unknown) => void)(packet.t, packet.d);
    });
    shard.on('error', error => this.emit('error', error));

    return new Promise<void>((resolve, reject) => {
      const off = shard.on(GatewayDispatchEvents.Ready, () => {
        off();
        offError();
        resolve();
      });
      const offError = shard.on('error', error => {
        off();
        offError();
        reject(error);
      });
    });
  }

  /** Shard that receives events of the given guild. */
  shardForGuild(guildId: string) {
    return this.shards.get(Number((BigInt(guildId) >> 22n) % BigInt(this.shardCount)));
  }

  /** Sends a packet on every shard. */
  broadcast(packet: GatewaySendPayload) {
    for (const shard of this.shards.values()) shard.send(packet);
  }

  updatePresence(presence: GatewayPresenceUpdateData) {
    for (const shard of this.shards.values()) shard.updatePresence(presence);
  }

  close() {
    this.#closed = true;
    for (const shard of this.shards.values()) shard.close();
  }
}
