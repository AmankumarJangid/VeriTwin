// VeriTwin Frontend Communication Logger
// Tracks all HTTP requests/responses, auth state changes, and errors for debugging

export type LogLevel = 'info' | 'warn' | 'error' | 'debug';
export type LogCategory = 'API_REQ' | 'API_RES' | 'API_ERR' | 'AUTH' | 'ROUTER';

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  category: LogCategory;
  message: string;
  data?: unknown;
}

const MAX_STORED_LOGS = 150;
const logStore: LogEntry[] = [];
const listeners: ((logs: LogEntry[]) => void)[] = [];

function notifyListeners() {
  const snapshot = [...logStore];
  listeners.forEach((fn) => fn(snapshot));
}

function pushLog(level: LogLevel, category: LogCategory, message: string, data?: unknown) {
  const entry: LogEntry = {
    id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    timestamp: new Date().toISOString(),
    level,
    category,
    message,
    data,
  };

  logStore.unshift(entry);
  if (logStore.length > MAX_STORED_LOGS) {
    logStore.pop();
  }

  // Console output formatted with category tags
  const prefix = `[VeriTwin:${category}]`;
  const timeStr = entry.timestamp.split('T')[1].replace('Z', '');

  if (level === 'error' && category !== 'API_ERR') {
    console.error(`${prefix} [${timeStr}] ${message}`, data !== undefined ? data : '');
  } else if (level === 'warn' || (level === 'error' && category === 'API_ERR')) {
    console.warn(`${prefix} [${timeStr}] ${message}`, data !== undefined ? data : '');
  } else {
    console.log(`${prefix} [${timeStr}] ${message}`, data !== undefined ? data : '');
  }

  notifyListeners();
}

export const logger = {
  // API Request logging
  apiReq: (method: string, url: string, data?: unknown) => {
    // Mask sensitive passwords in logs
    let sanitizedData = data;
    if (data && typeof data === 'object') {
      const copy = { ...(data as Record<string, unknown>) };
      if ('password' in copy) copy.password = '••••••••';
      sanitizedData = copy;
    }
    pushLog('info', 'API_REQ', `➔ ${method.toUpperCase()} ${url}`, sanitizedData);
  },

  // API Success response logging
  apiRes: (
    status: number,
    durationMs: number,
    method: string,
    url: string,
    data?: unknown,
    requestId?: string
  ) => {
    const reqTag = requestId ? ` [req:${requestId.slice(0, 8)}]` : '';
    pushLog(
      'info',
      'API_RES',
      `✔ ${status} (${durationMs}ms)${reqTag} ${method.toUpperCase()} ${url}`,
      data
    );
  },

  // API Error response logging
  apiErr: (
    status: number | undefined,
    durationMs: number,
    method: string,
    url: string,
    err: unknown,
    requestId?: string
  ) => {
    const reqTag = requestId ? ` [req:${requestId.slice(0, 8)}]` : '';
    pushLog(
      'error',
      'API_ERR',
      `✖ ${status || 'NET_ERR'} (${durationMs}ms)${reqTag} ${method.toUpperCase()} ${url}`,
      err
    );
  },

  // Auth lifecycle logging
  auth: (event: string, details?: unknown) => {
    pushLog('info', 'AUTH', `🔐 ${event}`, details);
  },

  // General debug & info
  info: (message: string, data?: unknown) => pushLog('info', 'ROUTER', message, data),
  warn: (message: string, data?: unknown) => pushLog('warn', 'ROUTER', message, data),
  error: (message: string, data?: unknown) => pushLog('error', 'ROUTER', message, data),

  // Log store subscriptions
  getLogs: () => [...logStore],
  clearLogs: () => {
    logStore.length = 0;
    notifyListeners();
  },
  subscribe: (listener: (logs: LogEntry[]) => void) => {
    listeners.push(listener);
    listener([...logStore]);
    return () => {
      const idx = listeners.indexOf(listener);
      if (idx !== -1) listeners.splice(idx, 1);
    };
  },
};
