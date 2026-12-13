import { describe, expect, test } from 'vite-plus/test';
import { GatewayIntentBits, PermissionFlagsBits } from 'purplet/types';
import { IntentsBitfield, PermissionsBitfield } from './bit-field';

describe('number bitfields', () => {
  test('add, has, remove', () => {
    const intents = new IntentsBitfield(GatewayIntentBits.Guilds);
    intents.add(GatewayIntentBits.GuildMessages);
    expect(intents.has(GatewayIntentBits.GuildMessages)).toBe(true);
    intents.remove(GatewayIntentBits.Guilds);
    expect(intents.has(GatewayIntentBits.Guilds)).toBe(false);
    expect(intents.toJSON()).toBe(GatewayIntentBits.GuildMessages);
  });
});

describe('bigint bitfields', () => {
  test('serializes to a string', () => {
    const perms = new PermissionsBitfield(PermissionFlagsBits.Administrator);
    expect(perms.has(PermissionFlagsBits.Administrator)).toBe(true);
    expect(perms.toJSON()).toBe(String(PermissionFlagsBits.Administrator));
  });

  test('freeze makes it readonly', () => {
    const frozen = new PermissionsBitfield(PermissionFlagsBits.SendMessages).freeze();
    expect(() => (frozen as any).add(PermissionFlagsBits.Administrator)).toThrow();
  });
});
