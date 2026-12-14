import { describe, expect, test } from 'vite-plus/test';
import { ComponentType } from 'discord-api-types/v10';
import { FieldBuilder } from './FieldBuilder';
import { PartialUser } from '../structures/user';

describe('FieldBuilder', () => {
  const fields = new FieldBuilder()
    .text('body', 'Body')
    .text('contact', 'Contact', { required: false })
    .stringSelect('topic', 'Topic', { choices: { bug: 'Bug', idea: 'Idea' } })
    .userSelect('people', 'People', { multiple: true })
    .checkbox('agree', 'Agree');

  test('builds label components', () => {
    const json = fields.toJSON();
    expect(json).toHaveLength(5);
    expect(json[0]).toMatchObject({
      type: ComponentType.Label,
      label: 'Body',
      component: { type: ComponentType.TextInput, custom_id: 'body' },
    });
    expect(json[3].component).toMatchObject({ max_values: 25 });
  });

  test('resolves submitted values', () => {
    const label = (component: any) => ({ type: ComponentType.Label, id: 0, component });
    const values = fields.resolveValues(
      [
        label({ type: ComponentType.TextInput, custom_id: 'body', value: 'hi' }),
        label({ type: ComponentType.TextInput, custom_id: 'contact', value: '' }),
        label({ type: ComponentType.StringSelect, custom_id: 'topic', values: ['bug'] }),
        label({ type: ComponentType.UserSelect, custom_id: 'people', values: ['1'] }),
        label({ type: ComponentType.Checkbox, custom_id: 'agree', value: true }),
      ] as any,
      { users: { '1': { id: '1', username: 'clem' } as any } }
    );
    expect(values.body).toBe('hi');
    expect('contact' in values).toBe(false);
    expect(values.topic).toBe('bug');
    expect(values.people[0]).toBeInstanceOf(PartialUser);
    expect(values.agree).toBe(true);
  });
});
