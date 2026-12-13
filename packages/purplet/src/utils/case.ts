import type { APIApplicationCommandOptionChoice } from 'purplet/types';
import type { Choice } from '../lib/OptionBuilder';

export function camelChoiceToSnake<T extends string | number>(
  choice: Choice<T>
): APIApplicationCommandOptionChoice<T> {
  return {
    name: choice.name,
    value: choice.value,
    name_localizations: choice.nameLocalizations,
  };
}

export function camelCaseToEnumCase(str: string): string {
  return str.replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase();
}
