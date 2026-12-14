import type {
  APIAttachment,
  APIComponentInLabel,
  APIInteractionDataResolved,
  APIInteractionDataResolvedChannel,
  APILabelComponent,
  APIModalSubmissionComponent,
  APIRole,
  ChannelType,
  FileUploadType,
} from 'purplet/types';
import { ComponentType, TextInputStyle } from 'purplet/types';
import { resolveSelectValues } from '../structures/resolve/select-values';
import type { PartialUser } from '../structures/user';
import type { ForceSimplify } from '@purplet/utils';

/**
 * Adds field `K` to the values object. Optional fields (`required: false`) may be missing.
 * Multi-value fields are always there, as an empty array when nothing was picked.
 */
type AddField<Values, K extends string, V, Required> = ForceSimplify<
  Values & (false extends Required ? { [P in K]?: V } : { [P in K]: V })
>;

/** `multiple: true` turns a single value into an array of them. */
type Multi<V, Multiple> = true extends Multiple ? V[] : V;

interface BaseField<Required extends boolean> {
  /** Smaller text shown under the label. */
  description?: string;
  /** Defaults to `true`. */
  required?: Required;
}

interface TextField<R extends boolean> extends BaseField<R> {
  /** `'short'` (one line, default) or `'paragraph'`. */
  style?: 'short' | 'paragraph';
  placeholder?: string;
  /** Pre-filled text. */
  value?: string;
  minLength?: number;
  maxLength?: number;
}

interface SelectField<R extends boolean, M extends boolean> extends BaseField<R> {
  placeholder?: string;
  /** Allow picking several values. Use `minValues`/`maxValues` to tune it. */
  multiple?: M;
  minValues?: number;
  maxValues?: number;
}

interface ChoicesField<C extends string> {
  /** Map of value to display label, like `OptionBuilder`'s `choices`. */
  choices: Record<C, string>;
  /** Value(s) picked by default. */
  default?: C | C[];
}

/** What kind of value each field produces, to resolve it on submit. */
type FieldKind = { type: ComponentType; multiple: boolean };

/**
 * Builds the fields of a modal, keeping track of their types in `Values`, which `$modal` uses to
 * type the submitted values. Works like `OptionBuilder`: `.text('name', 'Label', {...})`.
 */
export class FieldBuilder<Values = {}> {
  readonly fields: APILabelComponent[] = [];
  readonly kinds = new Map<string, FieldKind>();

  #add(
    id: string,
    label: string,
    options: BaseField<boolean> & { multiple?: boolean },
    component: APIComponentInLabel
  ): any {
    this.kinds.set(id, { type: component.type, multiple: !!options.multiple });
    this.fields.push({
      type: ComponentType.Label,
      label,
      description: options.description,
      component,
    });
    return this;
  }

  #select(options: SelectField<boolean, boolean>) {
    return {
      placeholder: options.placeholder,
      min_values: options.minValues ?? (options.required === false ? 0 : undefined),
      max_values: options.maxValues ?? (options.multiple ? 25 : 1),
      required: options.required,
    };
  }

  /** A text input. */
  text<K extends string, R extends boolean = true>(
    id: K,
    label: string,
    options: TextField<R> = {}
  ): FieldBuilder<AddField<Values, K, string, R>> {
    return this.#add(id, label, options, {
      type: ComponentType.TextInput,
      custom_id: id,
      style: options.style === 'paragraph' ? TextInputStyle.Paragraph : TextInputStyle.Short,
      placeholder: options.placeholder,
      value: options.value,
      min_length: options.minLength,
      max_length: options.maxLength,
      required: options.required,
    });
  }

  /** A select menu with your own choices. */
  stringSelect<
    K extends string,
    C extends string,
    R extends boolean = true,
    M extends boolean = false,
  >(
    id: K,
    label: string,
    options: SelectField<R, M> & ChoicesField<C>
  ): FieldBuilder<AddField<Values, K, Multi<C, M>, M extends true ? true : R>> {
    const defaults = [options.default ?? []].flat();
    return this.#add(id, label, options, {
      type: ComponentType.StringSelect,
      custom_id: id,
      ...this.#select(options),
      options: Object.entries<string>(options.choices).map(([value, text]) => ({
        value,
        label: text,
        default: defaults.includes(value as C) || undefined,
      })),
    });
  }

  /** A select menu of users. */
  userSelect<K extends string, R extends boolean = true, M extends boolean = false>(
    id: K,
    label: string,
    options: SelectField<R, M> = {}
  ): FieldBuilder<AddField<Values, K, Multi<PartialUser, M>, M extends true ? true : R>> {
    return this.#add(id, label, options, {
      type: ComponentType.UserSelect,
      custom_id: id,
      ...this.#select(options),
    });
  }

  /** A select menu of roles. */
  roleSelect<K extends string, R extends boolean = true, M extends boolean = false>(
    id: K,
    label: string,
    options: SelectField<R, M> = {}
  ): FieldBuilder<AddField<Values, K, Multi<APIRole, M>, M extends true ? true : R>> {
    return this.#add(id, label, options, {
      type: ComponentType.RoleSelect,
      custom_id: id,
      ...this.#select(options),
    });
  }

  /** A select menu of channels. */
  channelSelect<K extends string, R extends boolean = true, M extends boolean = false>(
    id: K,
    label: string,
    options: SelectField<R, M> & { channelTypes?: ChannelType[] } = {}
  ): FieldBuilder<
    AddField<Values, K, Multi<APIInteractionDataResolvedChannel, M>, M extends true ? true : R>
  > {
    return this.#add(id, label, options, {
      type: ComponentType.ChannelSelect,
      custom_id: id,
      channel_types: options.channelTypes,
      ...this.#select(options),
    });
  }

  /** A select menu of users and roles. */
  mentionableSelect<K extends string, R extends boolean = true, M extends boolean = false>(
    id: K,
    label: string,
    options: SelectField<R, M> = {}
  ): FieldBuilder<AddField<Values, K, Multi<PartialUser | APIRole, M>, M extends true ? true : R>> {
    return this.#add(id, label, options, {
      type: ComponentType.MentionableSelect,
      custom_id: id,
      ...this.#select(options),
    });
  }

  /** A file upload. Always gives an array of attachments. */
  fileUpload<K extends string>(
    id: K,
    label: string,
    options: BaseField<boolean> & {
      minFiles?: number;
      maxFiles?: number;
      fileTypes?: FileUploadType[];
    } = {}
  ): FieldBuilder<AddField<Values, K, APIAttachment[], true>> {
    return this.#add(
      id,
      label,
      { ...options, multiple: true },
      {
        type: ComponentType.FileUpload,
        custom_id: id,
        min_values: options.minFiles,
        max_values: options.maxFiles,
        file_types: options.fileTypes,
        required: options.required,
      }
    );
  }

  /** Radio buttons: pick one of the choices. */
  radio<K extends string, C extends string, R extends boolean = true>(
    id: K,
    label: string,
    options: BaseField<R> & ChoicesField<C>
  ): FieldBuilder<AddField<Values, K, C, R>> {
    return this.#add(id, label, options, {
      type: ComponentType.RadioGroup,
      custom_id: id,
      required: options.required,
      options: Object.entries<string>(options.choices).map(([value, text]) => ({
        value,
        label: text,
        default: options.default === value || undefined,
      })),
    });
  }

  /** Checkboxes: pick any of the choices. Always gives an array. */
  checkboxes<K extends string, C extends string>(
    id: K,
    label: string,
    options: BaseField<boolean> & ChoicesField<C> & { minValues?: number; maxValues?: number }
  ): FieldBuilder<AddField<Values, K, C[], true>> {
    const defaults = [options.default ?? []].flat();
    return this.#add(
      id,
      label,
      { ...options, multiple: true },
      {
        type: ComponentType.CheckboxGroup,
        custom_id: id,
        required: options.required,
        min_values: options.minValues,
        max_values: options.maxValues,
        options: Object.entries<string>(options.choices).map(([value, text]) => ({
          value,
          label: text,
          default: defaults.includes(value as C) || undefined,
        })),
      }
    );
  }

  /** A single checkbox. */
  checkbox<K extends string>(
    id: K,
    label: string,
    options: Omit<BaseField<boolean>, 'required'> & { default?: boolean } = {}
  ): FieldBuilder<AddField<Values, K, boolean, true>> {
    return this.#add(id, label, options, {
      type: ComponentType.Checkbox,
      custom_id: id,
      default: options.default,
    });
  }

  toJSON() {
    return this.fields;
  }

  /** @internal Reads the submitted values of a modal built with this builder. */
  resolveValues(
    components: readonly APIModalSubmissionComponent[],
    resolved: APIInteractionDataResolved | undefined
  ): Values {
    const out: Record<string, unknown> = {};
    for (const row of components) {
      const submitted =
        row.type === ComponentType.Label
          ? [row.component]
          : row.type === ComponentType.ActionRow
            ? row.components
            : [];
      for (const component of submitted) {
        const kind = this.kinds.get(component.custom_id);
        if (!kind) continue;

        if ('values' in component) {
          const values = resolveSelectValues(kind.type, component.values, resolved);
          out[component.custom_id] = kind.multiple ? values : values[0];
        } else if (component.type === ComponentType.TextInput) {
          // Optional text inputs come back as "" when left empty.
          if (component.value !== '') out[component.custom_id] = component.value;
        } else if (component.value !== null) {
          out[component.custom_id] = component.value;
        }
      }
    }
    return out as Values;
  }
}
