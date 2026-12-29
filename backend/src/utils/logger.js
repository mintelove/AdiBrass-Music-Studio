import { env } from '../config/env.js';

function getTimestamp() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: env.timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return new Date().toISOString();
  }
}

function log(level, message, meta) {
  const entry = `[${getTimestamp()} ${env.timezone}] [${level.toUpperCase()}] ${message}`;
  if (meta && Object.keys(meta).length > 0) {
    console[level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'log'](entry, meta);
  } else {
    console[level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'log'](entry);
  }
}

export const logger = {
  info: (message, meta) => log('info', message, meta),
  warn: (message, meta) => log('warn', message, meta),
  error: (message, meta) => log('error', message, meta),
};
