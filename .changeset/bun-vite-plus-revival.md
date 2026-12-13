---
'purplet': patch
'@purplet/gateway': major
'@purplet/rest': major
'@purplet/serialize': major
'@purplet/utils': major
'create-purplet': patch
---

Modernize the toolchain: Bun workspaces, Vite+ (Oxlint, Oxfmt, Vitest, tsdown), TypeScript 7, Vite 8 and Rolldown.

- All packages are now ESM-only and require Node.js 24 or later (Bun and Deno work too).
- `@purplet/polyfill` is removed: `fetch`, `WebSocket` and `FormData` are native, and `.env` files are loaded with `process.loadEnvFile`.
- `@purplet/gateway` no longer supports `zlib-sync` and `erlpack`; payloads are uncompressed JSON for now.
- HTTP interactions are verified with WebCrypto Ed25519 (`tweetnacl` is gone), and `handleInteraction` is now actually exposed to adapters. A `bun()` adapter is exported from `purplet/adapters`.
- Bot builds use Rolldown; adapter `config()` hooks now receive a proper event object.
- Fix: features removed during hot reload now run their `$initialize` cleanup.
- Fix: dev mode hot reload with Vite 8's environment API.
