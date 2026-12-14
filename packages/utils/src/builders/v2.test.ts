import { describe, expect, test } from 'vite-plus/test';
import { ComponentType, MessageFlags } from 'discord-api-types/v10';
import { container, gallery, section, separator, text, v2 } from './v2';

describe('components v2 builders', () => {
  test('container takes optional props, strings and skips falsy children', () => {
    expect(container({ accent: 0xff0000 }, '## Hi', false, [separator(), null])).toEqual({
      type: ComponentType.Container,
      accent_color: 0xff0000,
      spoiler: undefined,
      components: [
        { type: ComponentType.TextDisplay, content: '## Hi' },
        { type: ComponentType.Separator, divider: undefined, spacing: undefined },
      ],
    });
    expect(container(text('a')).components).toHaveLength(1);
  });

  test('section turns a url accessory into a thumbnail', () => {
    const s = section({ accessory: 'https://x/y.png' }, 'text');
    expect(s.accessory).toEqual({
      type: ComponentType.Thumbnail,
      media: { url: 'https://x/y.png' },
    });
  });

  test('gallery and v2 flag', () => {
    expect(gallery('a', { url: 'b', spoiler: true }).items).toEqual([
      { media: { url: 'a' } },
      { media: { url: 'b' }, spoiler: true },
    ]);
    expect(v2('hello').flags).toBe(MessageFlags.IsComponentsV2);
  });
});
