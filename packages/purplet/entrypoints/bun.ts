// Purplet adapter entrypoint for Bun's HTTP server. Running the built file with `bun` serves it,
// since Bun serves any default export that has a `fetch` method.

/// <reference path="../adapter-imports.d.ts" />

import { handleInteraction, setGlobalEnv, setRestOptions } from '$$adapter';
import opts from '$$options';
import { errorNoPublicKey, errorNoToken } from 'purplet/internal';

setGlobalEnv({ env: process.env });

const token = process.env.DISCORD_TOKEN;
if (!token) {
  throw errorNoToken();
}
const publicKey = process.env.DISCORD_PUBLIC_KEY;
if (!publicKey) {
  throw errorNoPublicKey();
}

setRestOptions({ token });

export default {
  port: process.env.PORT ?? opts.port,
  fetch(request: Request) {
    return handleInteraction(request, publicKey);
  },
};
