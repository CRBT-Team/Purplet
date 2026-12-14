---
'purplet': minor
'@purplet/utils': minor
---

Modals, typed select menus and Components V2.

- `$modal` with a `FieldBuilder` (text, selects, file upload, radio, checkboxes, checkbox): `handle` gets typed values, like `OptionBuilder` options.
- `$stringSelect`, `$userSelect`, `$roleSelect`, `$channelSelect` and `$mentionableSelect` pass resolved values to `handle`. `$selectMenuComponent` is deprecated.
- Components V2 builders in `@purplet/utils` (re-exported by `purplet`): `container`, `text`, `section`, `separator`, `thumbnail`, `gallery`, `file`, `row` and `v2`.
- Fix: component custom ids now work in HTTP mode, where `$initialize` never runs. Custom ids no longer end with `[0]`, so components on messages sent by older versions stop working.
- Fix: `SelectMenuInteraction` now matches user, role, channel and mentionable selects.
