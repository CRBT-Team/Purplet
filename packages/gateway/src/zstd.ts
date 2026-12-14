// `zstd-stream` transport compression: the whole connection is one zstd stream, and every
// WebSocket message is a flushed chunk of it that decodes to exactly one payload.
// https://discord.com/developers/docs/events/gateway#zstdstream

type ZlibModule = typeof import('node:zlib');

let zlib: ZlibModule | undefined;
try {
  zlib = await import('node:zlib');
} catch {}

/** Whether this runtime can decompress zstd-stream (Node.js 23.8+, Bun, Deno). */
export const supportsZstd = typeof zlib?.createZstdDecompress === 'function';

export class ZstdStreamDecoder {
  #stream = zlib!.createZstdDecompress();
  #chunks: Buffer[] = [];
  #queue = Promise.resolve();

  constructor() {
    this.#stream.on('data', (chunk: Buffer) => this.#chunks.push(chunk));
  }

  /** Decodes one message. Calls are queued, so payloads come out in order. */
  decode(data: Uint8Array): Promise<Uint8Array> {
    const result = this.#queue.then(
      () =>
        new Promise<Uint8Array>((resolve, reject) => {
          this.#stream.write(data, error => {
            if (error) return reject(error);
            this.#stream.flush(() => {
              const out = Buffer.concat(this.#chunks);
              this.#chunks = [];
              resolve(out);
            });
          });
        })
    );
    this.#queue = result.then(
      () => {},
      () => {}
    );
    return result;
  }

  close() {
    this.#stream.destroy();
  }
}
