import { createLogger } from '@purplet/utils';
import type { GatewayIdentifyData } from 'discord-api-types/gateway';

export const debug = createLogger('gateway', { debug: true });

export const decoder = new TextDecoder();

export interface GatewayOptions extends Pick<
  GatewayIdentifyData,
  'token' | 'shard' | 'presence' | 'intents'
> {
  gatewayURL?: string;
  /** Use `zstd-stream` transport compression when the runtime supports it. Defaults to true. */
  compress?: boolean;
}

export function stripUndefined(obj: any): any {
  if (Array.isArray(obj)) {
    return obj.map(stripUndefined);
  }
  if (obj && typeof obj === 'object') {
    const out: Record<PropertyKey, any> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        out[key] = stripUndefined(value);
      }
    }
    return out;
  }
  return obj;
}
