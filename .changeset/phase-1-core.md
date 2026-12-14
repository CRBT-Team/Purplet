---
'purplet': minor
'@purplet/gateway': minor
'@purplet/rest': minor
'@purplet/utils': minor
'@purplet/serialize': patch
'create-purplet': patch
---

Gateway, REST and command deployment improvements.

- `@purplet/gateway`: new `ShardManager` with automatic sharding following `max_concurrency`. Sessions resume after disconnects, zombie connections (unacknowledged heartbeats) reconnect, and `zstd-stream` compression is used when the runtime supports it.
- `@purplet/rest`: routes regenerated from Discord's current docs, adding about 50 endpoints and 7 groups (`application`, `applicationRoleConnectionMetadata`, `entitlement`, `poll`, `sku`, `soundboard`, `subscription`). Renamed endpoints keep their old names as deprecated aliases. `createGuild`, `deleteGuild`, `createGuildFromGuildTemplate` and `modifyGuildMFALevel` are removed, as bots can no longer use them. Requests stop before hitting Discord's invalid request limit (`InvalidRequestLimitError`), and 429 retry delays are now correct. Routes whose options are all optional can be called without arguments.
- `purplet`: command hooks accept `installTypes`, `contexts` and `nsfw`, for user-installable apps. `allowInDM` is deprecated. Interactions have `context`, `authorizingInstalls` and `isUserInstallOnly`.
- `purplet`: `GatewayBot` options `shard` is replaced by `shardCount` and `shardIds`. In development mode, each guild's commands are only deployed when they change.
- `purplet guild-manager` lists the bot's guilds and lets you leave some.
- `@paperdave/*` dependencies are replaced by small helpers in `@purplet/utils` (logger, spinner, `CLIError`, `Emitter`).
