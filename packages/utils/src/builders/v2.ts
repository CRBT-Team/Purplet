// Components V2 builders: messages made of containers, text, sections, galleries...
// https://discord.com/developers/docs/components/overview
//
// Every builder takes `(props?, ...children)`, the shape a JSX runtime calls, so a later TSX
// version (`<Container accent={0xff0000}>`) can be a thin layer over these functions.
import type {
  APIActionRowComponent,
  APIComponentInContainer,
  APIComponentInMessageActionRow,
  APIContainerComponent,
  APIFileComponent,
  APIMediaGalleryComponent,
  APIMediaGalleryItem,
  APIMessageTopLevelComponent,
  APISectionAccessoryComponent,
  APISectionComponent,
  APISeparatorComponent,
  APITextDisplayComponent,
  APIThumbnailComponent,
} from 'discord-api-types/v10';
import { ComponentType, MessageFlags, SeparatorSpacingSize } from 'discord-api-types/v10';
import type { JSONResolvable } from '../json';
import { toJSONValue } from '../json';

/** A child: a component, a string (becomes a text display), or nothing (skipped). */
export type Child<T> = JSONResolvable<T> | string | null | undefined | false | Child<T>[];

function isProps(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !('type' in value) &&
    !('toJSON' in value)
  );
}

/** Splits `(props?, ...children)` arguments. */
function args<P extends object, C>(input: unknown[]): [Partial<P>, Child<C>[]] {
  return isProps(input[0])
    ? [input[0] as Partial<P>, input.slice(1) as Child<C>[]]
    : [{}, input as Child<C>[]];
}

function resolveChildren<T>(list: Child<T>[]): T[] {
  return list.flat(Infinity as 1).flatMap(child => {
    if (child === null || child === undefined || child === false) return [];
    if (typeof child === 'string') return [text(child) as T];
    return [toJSONValue(child as JSONResolvable<T>)];
  });
}

type Media = string | { url: string; description?: string; spoiler?: boolean };
const media = (m: Media) => (typeof m === 'string' ? { url: m } : m);

/** Markdown text. Several strings are joined with line breaks. */
export function text(...lines: string[]): APITextDisplayComponent {
  return { type: ComponentType.TextDisplay, content: lines.join('\n') };
}

export interface ContainerProps {
  /** Color of the bar on the left, like `0x9b59b6`. */
  accent?: number | null;
  spoiler?: boolean;
}

/** A box grouping other components, like an embed. */
export function container(...children: Child<APIComponentInContainer>[]): APIContainerComponent;
export function container(
  props: ContainerProps,
  ...children: Child<APIComponentInContainer>[]
): APIContainerComponent;
export function container(...input: unknown[]): APIContainerComponent {
  const [props, rest] = args<ContainerProps, APIComponentInContainer>(input);
  return {
    type: ComponentType.Container,
    accent_color: props.accent,
    spoiler: props.spoiler,
    components: resolveChildren(rest),
  };
}

export interface SectionProps {
  /** A button, or a thumbnail (a URL string works too) shown on the right. */
  accessory: JSONResolvable<APISectionAccessoryComponent> | string;
}

/** Up to 3 text displays with a button or thumbnail next to them. */
export function section(
  props: SectionProps,
  ...children: Child<APITextDisplayComponent>[]
): APISectionComponent {
  return {
    type: ComponentType.Section,
    accessory:
      typeof props.accessory === 'string'
        ? thumbnail(props.accessory)
        : toJSONValue(props.accessory),
    components: resolveChildren(children),
  };
}

export interface SeparatorProps {
  /** Show a line. Defaults to `true`. */
  divider?: boolean;
  spacing?: 'small' | 'large';
}

/** Vertical space, with or without a line. */
export function separator(props: SeparatorProps = {}): APISeparatorComponent {
  return {
    type: ComponentType.Separator,
    divider: props.divider,
    spacing:
      props.spacing === 'large'
        ? SeparatorSpacingSize.Large
        : props.spacing === 'small'
          ? SeparatorSpacingSize.Small
          : undefined,
  };
}

/** A small image, used as a section's accessory. */
export function thumbnail(image: Media): APIThumbnailComponent {
  const { url, ...rest } = media(image);
  return { type: ComponentType.Thumbnail, media: { url }, ...rest };
}

/** A grid of up to 10 images or videos. */
export function gallery(...items: Media[]): APIMediaGalleryComponent {
  return {
    type: ComponentType.MediaGallery,
    items: items.map((item): APIMediaGalleryItem => {
      const { url, ...rest } = media(item);
      return { media: { url }, ...rest };
    }),
  };
}

/** An uploaded file, referenced as `attachment://name.ext`. */
export function file(url: string, props: { spoiler?: boolean } = {}): APIFileComponent {
  return { type: ComponentType.File, file: { url }, spoiler: props.spoiler };
}

/** A row of up to 5 buttons, or one select menu. */
export function row(
  ...components: Child<APIComponentInMessageActionRow>[]
): APIActionRowComponent<APIComponentInMessageActionRow> {
  return { type: ComponentType.ActionRow, components: resolveChildren(components) };
}

/**
 * Makes message data out of V2 components, with the `IS_COMPONENTS_V2` flag set. Such messages
 * can't have `content` or `embeds`. Pass it to `showMessage`, `reply`, etc.
 */
export function v2(...components: Child<APIMessageTopLevelComponent>[]) {
  return {
    flags: MessageFlags.IsComponentsV2,
    components: resolveChildren(components),
  };
}
