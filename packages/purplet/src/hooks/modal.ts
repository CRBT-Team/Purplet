import type { BitSerializer } from '@purplet/serialize';
import type { APIModalInteractionResponseCallbackData } from 'purplet/types';
import { createCustomIdCodec } from './custom-id';
import type { FieldBuilder } from '../lib/FieldBuilder';
import { $interaction } from '../lib/hook-core';
import { $merge } from '../lib/hook-merge';
import { ModalSubmitInteraction } from '../structures';
import type { IsUnknown } from '../utils/types';

export interface ModalOptions<Context, Values> {
  /** Modal title. A function gets the context passed to `create`. */
  title: string | ((context: Context) => string);
  /** The fields, built with a `FieldBuilder`. */
  fields: FieldBuilder<Values> | ((context: Context) => FieldBuilder<Values>);
  /** Serializes the context into the modal's custom id. Defaults to a generic serializer. */
  serializer?: BitSerializer<Context>;
  /** Runs when the modal is submitted, with the typed values of its fields. */
  handle(this: ModalSubmitInteraction, values: Values, context: Context): void;
}

type ModalStaticProps<Context> =
  IsUnknown<Context> extends true
    ? { create(): APIModalInteractionResponseCallbackData }
    : { create(context: Context): APIModalInteractionResponseCallbackData };

/**
 * A modal (form popup). Show it with `this.showModal(myModal.create(context))` from a command or
 * component handler, and get its values in `handle`.
 */
export function $modal<Context, Values>(options: ModalOptions<Context, Values>) {
  // Filled once the feature exists; Purplet writes `featureId` on it when loading features.
  const self: { feature?: { featureId?: string } } = {};
  const customId = createCustomIdCodec(() => self.feature?.featureId, options.serializer);
  const getFields = (context: Context) =>
    typeof options.fields === 'function' ? options.fields(context) : options.fields;

  const feature = $merge(
    [
      $interaction(i => {
        if (!ModalSubmitInteraction.is(i)) return;
        const decoded = customId.decode(i.customId);
        if (!decoded) return;
        const values = getFields(decoded.context).resolveValues(i.components, i.raw.data.resolved);
        options.handle.call(i, values, decoded.context);
      }),
    ],
    {
      create(context: Context): APIModalInteractionResponseCallbackData {
        return {
          title: typeof options.title === 'function' ? options.title(context) : options.title,
          custom_id: customId.encode(context),
          components: getFields(context).toJSON(),
        };
      },
    } as ModalStaticProps<Context>
  );
  self.feature = feature as { featureId?: string };
  return feature;
}
