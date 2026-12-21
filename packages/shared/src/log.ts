export type Level = 'debug' | 'info' | 'warn' | 'error';
const ORDER: Record<Level, number> = { debug: 0, info: 1, warn: 2, error: 3 };
export interface Logger { log(level: Level, message: string, data?: Record<string, unknown>): void }

/** One JSON object per line, so logs can be searched and compared. */
export function createLogger(min: Level, write: (line: string) => void, now: () => Date = () => new Date()): Logger {
  return {
    log(level, message, data) {
      if (ORDER[level] >= ORDER[min]) write(JSON.stringify({ at: now().toISOString(), level, message, ...data }));
    },
  };
}
