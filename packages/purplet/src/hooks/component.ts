import type { BitSerializer } from '@purplet/serialize';
import { BitBuffer, decodeCustomId, encodeCustomId, serializers as S } from '@purplet/serialize';
import type {
  APIButtonComponentWithCustomId,
  APIComponentInMessageActionRow,
  APISelectMenuComponent,
} from 'purplet/types';
import { ComponentType } from 'purplet/types';
import { $initialize, $interaction } from '../lib/hook-core';
import { $merge } from '../lib/hook-merge';
import type { ButtonInteraction, SelectMenuInteraction } from '../structures';
import { ComponentInteraction } from '../structures';
import type { JSONResolvable } from '../utils/json';
import { toJSONValue } from '../utils/json';
import type { IsUnknown } from '../utils/types';

const purpletCustomIdTrigger = '🟣';

type ComponentResolvable<Component> = JSONResolvable<Omit<Component, 'type' | 'custom_id'>>;

interface MessageComponentOptions<
  Context,
  CreateProps,
  ComponentType extends APIComponentInMessageActionRow,
> {
  type: ComponentType['type'];
  serializer?: BitSerializer<Context>;
  template:
    | ((ctx: Context, createProps: CreateProps) => ComponentResolvable<ComponentType>)
    | ComponentResolvable<ComponentType>;
  handle(this: ComponentInteraction, context: Context): void;
}

/** @internal This type is used to remove properties of the `create` function if they are not needed. */
type MessageComponentStaticProps<
  Context,
  CreateProps,
  ComponentType extends APIComponentInMessageActionRow,
> =
  IsUnknown<CreateProps> extends true
    ? IsUnknown<Context> extends true
      ? { create(): ComponentType; getCustomId(): string }
      : { create(context: Context): ComponentType; getCustomId(context: Context): string }
    : {
        create(context: Context, props: CreateProps): ComponentType;
        getCustomId(context: Context): string;
      };

function $messageComponent<
  Context,
  CreateProps,
  ComponentType extends APIComponentInMessageActionRow,
>(options: MessageComponentOptions<Context, CreateProps, ComponentType>) {
  let featureId: string;

  const serializer = options.serializer ?? S.generic;

  function getCustomId(context: Context) {
    if (!featureId) {
      throw new Error(`Cannot generate ID for unregistered component hook.`);
    }
    if (featureId.length > 50) {
      throw new Error(`Feature ID is too long: \`${featureId}\``);
    }
    const buffer = new BitBuffer();
    S.string.write(featureId, buffer);
    if (context !== undefined) {
      serializer.write(context as any, buffer);
    }
    const id =
      purpletCustomIdTrigger +
      encodeCustomId(new Uint8Array(buffer.buffer.slice(0, Math.ceil(buffer.index / 8))));

    if ([...id].length > 100) {
      throw new Error(
        `Component custom_id is too long. Please reduce the context size of: \`${featureId}\``
      );
    }

    return id;
  }

  return $merge(
    [
      $initialize(function () {
        // Extract the feature ID, as it is passed when the feature is created.
        featureId = this.featureId;
      }),
      $interaction(i => {
        if (!ComponentInteraction.is(i)) {
          return;
        }
        if (!i.customId.startsWith(purpletCustomIdTrigger)) {
          return;
        }

        const buffer = new BitBuffer(decodeCustomId(i.customId.slice(2)));
        const encodedId = S.string.read(buffer);

        if (encodedId !== featureId) {
          return;
        }

        const context = serializer.read(buffer) as Context;
        options.handle.call(i, context);
      }),
    ],
    // Static Props
    {
      create(context: Context, createProps: CreateProps) {
        const template = toJSONValue(
          typeof options.template === 'function'
            ? options.template(context, createProps)
            : options.template
        );
        return {
          ...template,
          type: options.type,
          custom_id: getCustomId(context),
        };
      },
      getCustomId,
      // This cast makes the two parameters optional if the context is `unknown`.
    } as MessageComponentStaticProps<Context, CreateProps, ComponentType>
  );
}

// specific component types. mainly just alter/restrict types.

interface ButtonMessageComponentOptions<Context, CreateProps> extends Omit<
  MessageComponentOptions<Context, CreateProps, APIButtonComponentWithCustomId>,
  'handle' | 'type'
> {
  handle(this: ButtonInteraction, context: Context): void;
}

export function $buttonComponent<Context, CreateProps>(
  options: ButtonMessageComponentOptions<Context, CreateProps>
) {
  return $messageComponent({
    ...options,
    type: ComponentType.Button,
    handle(this: ButtonInteraction, context: Context) {
      options.handle.call(this, context);
    },
  });
}

interface SelectMenuMessageComponentOptions<Context, CreateProps> extends Omit<
  MessageComponentOptions<Context, CreateProps, APISelectMenuComponent>,
  'handle'
> {
  handle(this: ComponentInteraction, context: Context & { values: string[] }): void;
}

export function $selectMenuComponent<Context, CreateProps>(
  options: SelectMenuMessageComponentOptions<Context, CreateProps>
) {
  return $messageComponent({
    ...options,
    handle(this: SelectMenuInteraction, context) {
      options.handle.call(this, {
        ...context,
        type: ComponentType.SelectMenu,
        values: this.values,
      });
    },
  });
}
