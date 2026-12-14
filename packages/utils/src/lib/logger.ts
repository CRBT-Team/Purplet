// Tiny console logger, replacing @paperdave/logger. Node-only bits are guarded so it also runs
// on Workers.
import { format, styleText } from 'node:util';

type Color = Parameters<typeof styleText>[0];
const env = (globalThis as any).process?.env ?? {};
const argv: string[] = (globalThis as any).process?.argv ?? [];
const stderr = (globalThis as any).process?.stderr;
const isTTY = !!stderr?.isTTY;

/** Whether debug logs are printed: `--verbose` or the `DEBUG` env variable. */
export const isDebug = !!env.DEBUG || argv.includes('--verbose');

/** Whether the terminal can show emoji and other non-ASCII symbols. */
export const isUnicodeSupported =
  (globalThis as any).process?.platform !== 'win32' || !!env.WT_SESSION || !!env.TERM_PROGRAM;

const paint = (color: Color, text: string) => (isTTY ? styleText(color, text) : text);

export const logSymbols = {
  info: paint('blueBright', 'i'),
  success: paint('greenBright', '✔'),
  warn: paint('yellowBright', '⚠'),
  error: paint('redBright', '✖'),
  debug: paint('gray', '•'),
};

let activeSpinner: Spinner | undefined;
// Kept before `injectLogger` replaces it.
const printError: (line: string) => void = (globalThis as any).console.error.bind(
  (globalThis as any).console
);

function write(line: string) {
  activeSpinner?.clear();
  printError(line);
  activeSpinner?.render();
}

export type LogFunction = (...data: unknown[]) => void;

function logWith(symbol: string, color?: Color): LogFunction {
  return (...data) => {
    const text = format(...data);
    write(`${symbol} ${color ? paint(color, text) : text}`);
  };
}

export const Logger = {
  info: logWith(logSymbols.info),
  success: logWith(logSymbols.success),
  warn: logWith(logSymbols.warn, 'yellowBright'),
  error: (...data: unknown[]) => {
    const err = data[0];
    if (err instanceof CLIError) return write(err.toString());
    logWith(logSymbols.error, 'redBright')(...data);
  },
  debug: ((...data) => isDebug && logWith(logSymbols.debug, 'gray')(...data)) as LogFunction,
};

/** Creates a log function with a `[name]` prefix. With `debug: true`, it only prints in debug mode. */
export function createLogger(
  name: string,
  { debug = false, color = 'magentaBright' as Color } = {}
) {
  const prefix = paint(color, name);
  return ((...data) => {
    if (!debug || isDebug) write(`${prefix} ${format(...data)}`);
  }) as LogFunction;
}

/** Error with a title and a longer explanation, printed nicely by `Logger.error`. */
export class CLIError extends Error {
  constructor(
    readonly title: string,
    readonly description: string
  ) {
    super(title);
  }

  override toString() {
    return `${logSymbols.error} ${paint('redBright', this.title)}\n${this.description}`;
  }
}

/** Makes `console.*` go through the logger. */
export function injectLogger() {
  const c = (globalThis as any).console;
  if (c.__purplet) return;
  c.__purplet = true;
  c.info = Logger.info;
  c.warn = Logger.warn;
  c.error = Logger.error;
  c.debug = Logger.debug;
}

const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

/** Terminal spinner. Falls back to plain log lines when not in a TTY. */
export class Spinner {
  #text: string;
  #frame = 0;
  #timer?: ReturnType<typeof setInterval>;

  constructor({ text = '' }: { text?: string } = {}) {
    this.#text = text;
    if (isTTY) {
      activeSpinner?.stop();
      // oxlint-disable-next-line typescript/no-this-alias
      activeSpinner = this;
      this.render();
      this.#timer = setInterval(() => {
        this.#frame = (this.#frame + 1) % frames.length;
        this.clear();
        this.render();
      }, 80);
      this.#timer.unref?.();
    }
  }

  get text() {
    return this.#text;
  }

  set text(text: string) {
    this.#text = text;
  }

  clear() {
    stderr?.clearLine?.(0);
    stderr?.cursorTo?.(0);
  }

  render() {
    stderr?.write(`${paint('cyanBright', frames[this.#frame]!)} ${this.#text}`);
  }

  /** Stops the spinner, optionally printing a final line. */
  stop(text?: string) {
    clearInterval(this.#timer);
    if (activeSpinner === this) {
      this.clear();
      activeSpinner = undefined;
    }
    if (text !== undefined) write(text);
  }

  success(text = this.#text) {
    this.stop();
    Logger.success(text);
  }

  error(error: unknown = this.#text) {
    this.stop();
    Logger.error(error);
  }
}
