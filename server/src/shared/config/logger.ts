type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/** Lowest to highest; a message is printed when its level is at or above LOG_LEVEL */
const LEVELS: readonly LogLevel[] = ['debug', 'info', 'warn', 'error'];
const DEFAULT_LEVEL: LogLevel = 'info';

/**
 * LOG_LEVEL is read on every call rather than once at import, so it also applies to code
 * (tests, scripts) that sets it after this module loads. config.ts validates the value.
 */
function threshold(): number {
  const configured = process.env['LOG_LEVEL'] as LogLevel | undefined;
  const index = configured ? LEVELS.indexOf(configured) : -1;
  return index === -1 ? LEVELS.indexOf(DEFAULT_LEVEL) : index;
}

const MAX_ERROR_FIELDS_LENGTH = 1000;

/**
 * Errors keep their own fields (code, errno, statusCode...) plus the stack, which a plain
 * JSON.stringify drops: it prints `{}` for an Error because name, message and stack are not
 * enumerable.
 */
function describeError(error: Error): string {
  const extra = Object.fromEntries(
    Object.entries(error).filter(([key]) => key !== 'stack' && key !== 'message'),
  );
  const head = error.stack ?? `${error.name}: ${error.message}`;
  if (Object.keys(extra).length === 0) return head;
  // Some fields are huge (the MongoDB driver attaches its whole cluster topology as `reason`)
  const fields = safeStringify(extra);
  return `${head}\n  ${fields.length > MAX_ERROR_FIELDS_LENGTH ? `${fields.slice(0, MAX_ERROR_FIELDS_LENGTH)}… (truncated)` : fields}`;
}

/** JSON that never throws: nested errors become { name, message }, cycles become "[Circular]" */
function safeStringify(value: unknown): string {
  const seen = new WeakSet<object>();
  try {
    return JSON.stringify(value, (_key, val: unknown) => {
      if (val instanceof Error) return { name: val.name, message: val.message };
      if (typeof val === 'bigint') return val.toString();
      if (typeof val === 'object' && val !== null) {
        if (seen.has(val)) return '[Circular]';
        seen.add(val);
      }
      return val;
    });
  } catch {
    return String(value);
  }
}

export function formatMeta(meta: unknown): string {
  if (meta instanceof Error) return describeError(meta);
  if (typeof meta === 'string') return meta;
  return safeStringify(meta);
}

class Logger {
  private log(level: LogLevel, message: string, meta?: unknown): void {
    if (LEVELS.indexOf(level) < threshold()) return;

    const output = `[${new Date().toISOString()}] [${level.toUpperCase()}] ${message}${
      meta !== undefined ? ` ${formatMeta(meta)}` : ''
    }`;

    switch (level) {
      case 'error':
        console.error(output);
        break;
      case 'warn':
        console.warn(output);
        break;
      default:
        console.info(output);
        break;
    }
  }

  public debug(message: string, meta?: unknown): void {
    this.log('debug', message, meta);
  }

  public info(message: string, meta?: unknown): void {
    this.log('info', message, meta);
  }

  public warn(message: string, meta?: unknown): void {
    this.log('warn', message, meta);
  }

  public error(message: string, meta?: unknown): void {
    this.log('error', message, meta);
  }
}

export const logger = new Logger();
