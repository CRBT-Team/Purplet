import Logger from '@paperdave/logger';
import type { GatewayIdentifyData } from 'discord-api-types/gateway';

export const debug = new Logger('gateway', { debug: true });

export const decoder = new TextDecoder();

export interface GatewayOptions extends Pick<
  GatewayIdentifyData,
  'token' | 'shard' | 'presence' | 'intents'
> {
  gatewayURL?: string;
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
