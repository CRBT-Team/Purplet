import type { BitSerializer } from '@purplet/serialize';
import { BitBuffer, decodeCustomId, encodeCustomId, serializers as S } from '@purplet/serialize';

/** Every custom id made by Purplet starts with this, so other custom ids are left alone. */
const trigger = '🟣';

/**
 * Packs a feature id and a context value into a `custom_id`, so a component or modal can find
 * its handler (and its context) again when it's used. Shared by components and modals.
 *
 * `getFeatureId` reads the id Purplet writes on the feature when loading it. This works in every
 * mode, unlike `$initialize`, which HTTP bots never run.
 */
export function createCustomIdCodec<Context>(
  getFeatureId: () => string | undefined,
  serializer: BitSerializer<Context> = S.generic as BitSerializer<any>
) {
  return {
    encode(context: Context) {
      const featureId = getFeatureId();
      if (!featureId) {
        throw new Error(`Cannot generate a custom id for an unregistered hook.`);
      }
      if (featureId.length > 50) {
        throw new Error(`Feature id is too long: \`${featureId}\``);
      }
      const buffer = new BitBuffer();
      S.string.write(featureId, buffer);
      if (context !== undefined) {
        serializer.write(context as any, buffer);
      }
      const id =
        trigger +
        encodeCustomId(new Uint8Array(buffer.buffer.slice(0, Math.ceil(buffer.index / 8))));
      if ([...id].length > 100) {
        throw new Error(`custom_id is too long, reduce the context size of \`${featureId}\``);
      }
      return id;
    },

    /** Returns the context if the custom id belongs to this hook, `undefined` otherwise. */
    decode(customId: string): { context: Context } | undefined {
      const featureId = getFeatureId();
      if (!featureId || !customId.startsWith(trigger)) {
        return undefined;
      }
      const buffer = new BitBuffer(decodeCustomId(customId.slice(trigger.length)));
      if (S.string.read(buffer) !== featureId) {
        return undefined;
      }
      return { context: serializer.read(buffer) as Context };
    },
  };
}
