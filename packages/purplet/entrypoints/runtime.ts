// HTTP interaction handler, compiled into bot builds and exposed as `handleInteraction` from `$$adapter`.

/// <reference path="../adapter-imports.d.ts" />

import interactionFeatures from '$$features/interaction';
import { toBlob } from 'purplet';
import { $interaction, createInteraction, runHook } from 'purplet/internal';

const te = new TextEncoder();

function hexToBytes(hex: string) {
  return Uint8Array.from(hex.match(/../g) ?? [], byte => parseInt(byte, 16));
}

const keys = new Map<string, Promise<CryptoKey>>();
function importPublicKey(hex: string) {
  let key = keys.get(hex);
  if (!key) {
    key = crypto.subtle.importKey('raw', hexToBytes(hex), 'Ed25519', false, ['verify']);
    keys.set(hex, key);
  }
  return key;
}

/** Checks Discord's Ed25519 request signature. */
export async function verifyRequest(request: Request, publicKey: string, body: string) {
  const signature = request.headers.get('X-Signature-Ed25519');
  const timestamp = request.headers.get('X-Signature-Timestamp');
  if (!signature || !timestamp) {
    return false;
  }
  return crypto.subtle.verify(
    'Ed25519',
    await importPublicKey(publicKey),
    hexToBytes(signature),
    te.encode(timestamp + body)
  );
}

/** Handles an HTTP interaction request. `publicKey` is the application's public key, in hex. */
export async function handleInteraction(request: Request, publicKey: string): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response('Method not allowed.', { status: 405 });
  }

  const body = await request.text();
  if (!(await verifyRequest(request, publicKey, body))) {
    return new Response('Bad request signature.', { status: 401 });
  }

  const raw = JSON.parse(body);

  // Discord checks the endpoint with PING interactions.
  if (raw.type === 1) {
    return Response.json({ type: 1 });
  }

  return new Promise((resolve, reject) => {
    let responded = false;
    const interaction = createInteraction(raw, async ({ data, type, files }) => {
      responded = true;

      if (!files?.length) {
        resolve(Response.json({ type, data }));
        return;
      }

      const form = new FormData();
      form.append('payload_json', JSON.stringify({ type, data }));
      for (const [index, file] of files.entries()) {
        form.append(file.key ?? `files[${index}]`, await toBlob(file.data), file.name);
      }
      resolve(new Response(form));
    });

    runHook(interactionFeatures, $interaction, interaction)
      .then(() => {
        if (!responded) {
          resolve(new Response('Interaction was not responded to.', { status: 500 }));
        }
      })
      .catch(reject);
  });
}
