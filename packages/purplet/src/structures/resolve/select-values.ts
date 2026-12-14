import type { APIInteractionDataResolved } from 'purplet/types';
import { ComponentType } from 'purplet/types';
import { PartialUser } from '../user';

/**
 * Turns the snowflakes a select (or modal field) sends into objects, using the interaction's
 * `resolved` data. Users become `PartialUser`s; roles, channels and attachments stay raw for now.
 */
export function resolveSelectValues(
  type: ComponentType,
  values: readonly string[],
  resolved: APIInteractionDataResolved | undefined
): unknown[] {
  const user = (id: string) => resolved?.users?.[id] && new PartialUser(resolved.users[id]);
  switch (type) {
    case ComponentType.UserSelect:
      return values.map(user);
    case ComponentType.RoleSelect:
      return values.map(id => resolved?.roles?.[id]);
    case ComponentType.ChannelSelect:
      return values.map(id => resolved?.channels?.[id]);
    case ComponentType.MentionableSelect:
      return values.map(id => user(id) ?? resolved?.roles?.[id]);
    case ComponentType.FileUpload:
      return values.map(id => resolved?.attachments?.[id]);
    default:
      return [...values];
  }
}
