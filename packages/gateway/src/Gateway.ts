import { Emitter } from '@purplet/utils';
import { Logger } from '@purplet/utils';
import type {
  GatewayPresenceUpdateData,
  GatewayReceivePayload,
  GatewaySendPayload,
} from 'discord-api-types/gateway';
import {
  GatewayCloseCodes,
  GatewayDispatchEvents,
  GatewayOpcodes,
  GatewayVersion,
} from 'discord-api-types/gateway';
import { RouteBases, Routes } from 'discord-api-types/v10';
import { version } from '../package.json';
import type { GatewayEventMap } from './GatewayEventMap';
import { GatewayExitError } from './GatewayExitError';
import { Heartbeater } from './Heartbeater';
import { getWSCodeDisplayName } from './status-code';
import type { GatewayOptions } from './util';
import { debug, decoder, stripUndefined } from './util';
import { supportsZstd, ZstdStreamDecoder } from './zstd';

type GatewayState = 'connecting' | 'connected' | 'closed';

/**
 * Close code used when we close the socket ourselves to reconnect. Anything but 1000/1001 keeps
 * the session alive on Discord's side, so it can be resumed.
 */
const RECONNECT_CLOSE_CODE = 4900;

/** Close codes after which reconnecting is pointless. */
const FATAL_CLOSE_CODES = new Set<number>([
  1015, // Failed TLS handshake
  GatewayCloseCodes.AuthenticationFailed,
  GatewayCloseCodes.InvalidShard,
  GatewayCloseCodes.ShardingRequired,
  GatewayCloseCodes.InvalidAPIVersion,
  GatewayCloseCodes.InvalidIntents,
  GatewayCloseCodes.DisallowedIntents,
]);

/** Close codes after which the session cannot be resumed. */
const NEW_SESSION_CLOSE_CODES = new Set<number>([
  GatewayCloseCodes.InvalidSeq,
  GatewayCloseCodes.SessionTimedOut,
]);

/**
 * Discord gateway client for a single shard, using the standard `WebSocket` API.
 *
 * - Connects as soon as it is constructed.
 * - Emits gateway events by name, and `'*'` for every dispatch payload.
 * - Resumes after disconnects, and reconnects when heartbeats stop being acknowledged.
 * - Uses `zstd-stream` compression when the runtime supports it.
 */
export class Gateway extends Emitter<GatewayEventMap> {
  private seq: number | null = null;
  private ws?: WebSocket;
  private hb?: Heartbeater;
  private zstd?: ZstdStreamDecoder;
  private sessionId: string | undefined;
  private resumeURL?: string;
  private state: GatewayState = 'connecting';
  options: GatewayOptions;

  constructor(options: GatewayOptions) {
    super();
    this.options = options;
    if (!this.options.token) {
      throw new Error('Empty token passed to new Gateway()');
    }
    if (this.options.intents === undefined) {
      throw new Error('Empty intents passed to new Gateway()');
    }
    void this.connect();
  }

  /** Shard id of this connection, 0 when not sharded. */
  get shardId() {
    return this.options.shard?.[0] ?? 0;
  }

  /** Connects to the Gateway, resuming the previous session if there is one. */
  async connect() {
    let base = (this.sessionId && this.resumeURL) || this.options.gatewayURL;
    if (!base) {
      const res = (await fetch(RouteBases.api + Routes.gateway()).then(x => x.json())) as {
        url: string;
      };
      base = this.options.gatewayURL = res.url;
    }

    const compress = (this.options.compress ?? true) && supportsZstd;
    const url = new URL(base);
    url.searchParams.set('v', GatewayVersion);
    url.searchParams.set('encoding', 'json');
    if (compress) {
      url.searchParams.set('compress', 'zstd-stream');
      this.zstd = new ZstdStreamDecoder();
    }

    const ws = new WebSocket(url.toString());
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    ws.onmessage = event => {
      if (ws === this.ws) {
        void this.onRawPacket(
          typeof event.data === 'string' ? event.data : new Uint8Array(event.data)
        );
      }
    };
    ws.onclose = event => {
      if (ws === this.ws) {
        this.onClose(event.code);
      }
    };
    ws.onerror = () => {
      if (ws === this.ws) {
        this.emit('error', new Error(`WebSocket error on shard ${this.shardId}`));
      }
    };
  }

  /** Send a packet to the Gateway. */
  send(packet: GatewaySendPayload) {
    this.ws?.send(JSON.stringify(stripUndefined(packet)));
  }

  private sendIdentify() {
    if (this.sessionId) {
      debug('sending resume, seq=%s', this.seq);
      this.send({
        op: GatewayOpcodes.Resume,
        d: {
          seq: this.seq ?? 0,
          session_id: this.sessionId,
          token: this.options.token,
        },
      });
    } else {
      debug('sending identify, shard=%s intents=%s', this.options.shard, this.options.intents);
      this.send({
        op: GatewayOpcodes.Identify,
        d: {
          token: this.options.token,
          shard: this.options.shard,
          presence: this.options.presence,
          intents: this.options.intents,
          properties: {
            os: typeof process !== 'undefined' ? process.platform : 'web',
            browser: `@purplet/gateway ${version}`,
            device: `@purplet/gateway ${version}`,
          },
        },
      });
    }
  }

  /** @internal decodes raw messages. */
  private async onRawPacket(raw: string | Uint8Array) {
    let packet;
    try {
      if (this.zstd && typeof raw !== 'string') {
        raw = await this.zstd.decode(raw);
      }
      packet = JSON.parse(typeof raw === 'string' ? raw : decoder.decode(raw));
    } catch (error) {
      this.emit('error', error instanceof Error ? error : new Error(String(error)));
      return;
    }

    this.onPacket(packet as GatewayReceivePayload);
  }

  /** @internal handles the socket closing. */
  private onClose(code: number) {
    this.cleanupSocket();
    if (this.state === 'closed') {
      return;
    }

    debug(`WebSocket disconnected: ${getWSCodeDisplayName(code)} ${code}`);

    if (FATAL_CLOSE_CODES.has(code)) {
      this.state = 'closed';
      this.emit('error', new GatewayExitError(code));
      return;
    }
    if (NEW_SESSION_CLOSE_CODES.has(code)) {
      this.resetSession();
    }
    if (!getWSCodeDisplayName(code)) {
      Logger.warn(`purplet gateway: unknown close code ${code}, reconnecting`);
    }
    void this.connect();
  }

  private onHeartbeat() {
    if (!this.hb!.acked) {
      // Zombied connection: Discord stopped answering heartbeats. Reconnect and resume.
      debug('heartbeat was not acknowledged, reconnecting');
      this.reconnect();
      return;
    }
    this.send({ op: GatewayOpcodes.Heartbeat, d: this.seq });
  }

  /** @internal handles decoded payloads. */
  private onPacket(packet: GatewayReceivePayload) {
    if (packet.s) {
      this.seq = packet.s;
    }

    switch (packet.op) {
      case GatewayOpcodes.Hello:
        debug('Hello, heartbeat interval is %sms.', packet.d.heartbeat_interval);
        this.hb?.close();
        this.hb = new Heartbeater(packet.d.heartbeat_interval, () => this.onHeartbeat());
        this.sendIdentify();
        return;
      case GatewayOpcodes.HeartbeatAck:
        this.hb?.ack();
        return;
      case GatewayOpcodes.InvalidSession:
        debug('Session invalidated, resumable=%s', packet.d);
        if (!packet.d) {
          this.resetSession();
        }
        // Discord asks to wait 1-5 seconds before identifying again.
        setTimeout(() => this.sendIdentify(), 1000 + Math.random() * 4000);
        return;
      case GatewayOpcodes.Reconnect:
        this.reconnect();
        return;
      case GatewayOpcodes.Dispatch:
        if (packet.t === GatewayDispatchEvents.Ready) {
          this.sessionId = packet.d.session_id;
          this.resumeURL = packet.d.resume_gateway_url;
          this.state = 'connected';
        } else if (packet.t === GatewayDispatchEvents.Resumed) {
          this.state = 'connected';
        }
        this.emit('*', packet);
        (this.emit as (t: string, d: unknown) => void)(packet.t, packet.d);
        return;
      case GatewayOpcodes.Heartbeat:
        this.hb?.beat();
    }
  }

  private resetSession() {
    this.seq = null;
    this.sessionId = undefined;
    this.resumeURL = undefined;
  }

  private cleanupSocket() {
    this.hb?.close();
    this.hb = undefined;
    this.zstd?.close();
    this.zstd = undefined;
    const ws = this.ws;
    this.ws = undefined;
    return ws;
  }

  /** Closes the connection and opens a new one, resuming the session. */
  reconnect(newOptions: GatewayOptions = this.options) {
    this.options = newOptions;
    this.cleanupSocket()?.close(RECONNECT_CLOSE_CODE);
    void this.connect();
  }

  /** Closes the connection for good. */
  close() {
    this.state = 'closed';
    this.cleanupSocket()?.close(1000);
  }

  /** Update the bot's presence. */
  updatePresence(presence: GatewayPresenceUpdateData) {
    this.send({
      op: GatewayOpcodes.PresenceUpdate,
      d: presence,
    });
  }
}
