import type { BitSerializer } from '@purplet/serialize';
import type {
  APIButtonComponentWithCustomId,
  APIChannelSelectComponent,
  APIComponentInMessageActionRow,
  APIInteractionDataResolvedChannel,
  APIMentionableSelectComponent,
  APIRole,
  APIRoleSelectComponent,
  APIStringSelectComponent,
  APIUserSelectComponent,
} from 'purplet/types';
import { ComponentType } from 'purplet/types';
import { createCustomIdCodec } from './custom-id';
import { $interaction } from '../lib/hook-core';
import { $merge } from '../lib/hook-merge';
import type { ButtonInteraction } from '../structures';
import { ComponentInteraction, SelectMenuInteraction } from '../structures';
import { resolveSelectValues } from '../structures/resolve/select-values';
import type { PartialUser } from '../structures/user';
import type { JSONResolvable } from '../utils/json';
import { toJSONValue } from '../utils/json';
import type { IsUnknown } from '../utils/types';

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

/** @internal Removes the parameters of `create` that are not needed. */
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
  // Filled once the feature exists; Purplet writes `featureId` on it when loading features.
  const self: { feature?: { featureId?: string } } = {};
  const customId = createCustomIdCodec(() => self.feature?.featureId, options.serializer);

  const feature = $merge(
    [
      $interaction(i => {
        if (!ComponentInteraction.is(i)) return;
        const decoded = customId.decode(i.customId);
        if (decoded) options.handle.call(i, decoded.context);
      }),
    ],
    {
      create(context: Context, createProps: CreateProps) {
        const template = toJSONValue(
          typeof options.template === 'function'
            ? options.template(context, createProps)
            : options.template
        );
        return { ...template, type: options.type, custom_id: customId.encode(context) };
      },
      getCustomId: customId.encode,
      // This cast makes the two parameters optional if the context is `unknown`.
    } as MessageComponentStaticProps<Context, CreateProps, ComponentType>
  );
  self.feature = feature as { featureId?: string };
  return feature;
}

// Specific component types, they mostly narrow the types.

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

interface SelectOptions<Context, CreateProps, Component, Value> {
  serializer?: BitSerializer<Context>;
  /** The select menu, without `type` and `custom_id`. */
  template:
    | ((ctx: Context, createProps: CreateProps) => ComponentResolvable<Component>)
    | ComponentResolvable<Component>;
  /** Runs when someone picks values. `values` are resolved: users are `PartialUser`s, etc. */
  handle(this: SelectMenuInteraction, values: Value[], context: Context): void;
}

function $select<Context, CreateProps, Component extends APIComponentInMessageActionRow, Value>(
  type: Component['type'],
  options: SelectOptions<Context, CreateProps, Component, Value>
) {
  return $messageComponent<Context, CreateProps, Component>({
    type,
    serializer: options.serializer,
    template: options.template,
    handle(this: ComponentInteraction, context) {
      if (!SelectMenuInteraction.is(this)) return;
      const values = resolveSelectValues(type, this.values, (this.raw.data as any).resolved);
      options.handle.call(this, values as Value[], context);
    },
  });
}

/** A select menu with your own options. `values` are the picked options' `value`s. */
export function $stringSelect<Context, CreateProps, Value extends string = string>(
  options: SelectOptions<Context, CreateProps, APIStringSelectComponent, Value>
) {
  return $select(ComponentType.StringSelect, options);
}

/** A select menu of users. */
export function $userSelect<Context, CreateProps>(
  options: SelectOptions<Context, CreateProps, APIUserSelectComponent, PartialUser>
) {
  return $select(ComponentType.UserSelect, options);
}

/** A select menu of roles. */
export function $roleSelect<Context, CreateProps>(
  options: SelectOptions<Context, CreateProps, APIRoleSelectComponent, APIRole>
) {
  return $select(ComponentType.RoleSelect, options);
}

/** A select menu of channels. Narrow it down with `channel_types` in the template. */
export function $channelSelect<Context, CreateProps>(
  options: SelectOptions<
    Context,
    CreateProps,
    APIChannelSelectComponent,
    APIInteractionDataResolvedChannel
  >
) {
  return $select(ComponentType.ChannelSelect, options);
}

/** A select menu of users and roles. */
export function $mentionableSelect<Context, CreateProps>(
  options: SelectOptions<Context, CreateProps, APIMentionableSelectComponent, PartialUser | APIRole>
) {
  return $select(ComponentType.MentionableSelect, options);
}

interface LegacySelectMenuOptions<Context, CreateProps> extends Omit<
  MessageComponentOptions<Context, CreateProps, APIStringSelectComponent>,
  'handle' | 'type'
> {
  handle(this: ComponentInteraction, context: Context & { values: string[] }): void;
}

/** @deprecated Use `$stringSelect`, which passes `values` separately from the context. */
export function $selectMenuComponent<Context, CreateProps>(
  options: LegacySelectMenuOptions<Context, CreateProps>
) {
  return $messageComponent({
    ...options,
    type: ComponentType.StringSelect,
    handle(this: SelectMenuInteraction, context) {
      options.handle.call(this, { ...context, values: this.values });
    },
  });
}
