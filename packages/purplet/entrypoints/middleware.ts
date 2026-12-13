// Purplet adapter entrypoint for an Express middleware/server.

/// <reference path="../adapter-imports.d.ts" />

import { handleInteraction, setGlobalEnv, setRestOptions } from '$$adapter';
import opts from '$$options';
import type { Handler } from 'express';
import {
  errorNoPublicKey,
  errorNoToken,
  isDirectlyRun,
  loadDotEnv,
  Spinner,
} from 'purplet/internal';
import type { BotMiddlewareOptions } from './middleware.types';

loadDotEnv();
setGlobalEnv({ env: process.env });

export default function botMiddleware({ token, publicKey }: BotMiddlewareOptions): Handler {
  setRestOptions({ token });

  return async (req, res, next) => {
    if (req.method !== 'POST') {
      return next();
    }

    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }

    const request = new Request(new URL(req.originalUrl, `http://${req.headers.host}`), {
      method: 'POST',
      headers: req.headers as Record<string, string>,
      body: Buffer.concat(chunks),
    });
    const response = await handleInteraction(request, publicKey);

    res.status(response.status);
    response.headers.forEach((value: string, key: string) => res.setHeader(key, value));
    res.send(Buffer.from(await response.arrayBuffer()));
  };
}

if (isDirectlyRun(import.meta.url)) {
  let express: typeof import('express');
  try {
    express = (await import('express')).default;
  } catch {
    throw new Error('Running this file directly requires the `express` package to be installed.');
  }

  const token = process.env.DISCORD_TOKEN;
  if (!token) {
    throw errorNoToken();
  }
  const publicKey = process.env.DISCORD_PUBLIC_KEY;
  if (!publicKey) {
    throw errorNoPublicKey();
  }

  const spinner = new Spinner({ text: 'Starting server' });
  const app = express();
  app.use(botMiddleware({ token, publicKey }));
  app.listen(process.env.PORT ?? opts.port, () => {
    spinner.success('Server started');
  });
}
