import { BrowserWindow } from 'electron'

type LogLevel = 'debug' | 'info' | 'warn' | 'error'

interface LogEntry {
  id: string
  timestamp: string
  level: LogLevel
  message: string
  context?: string
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function sendToRenderer(entry: LogEntry): void {
  const windows = BrowserWindow.getAllWindows()
  for (const win of windows) {
    if (!win.isDestroyed()) {
      win.webContents.send('log:entry', entry)
    }
  }
}

function log(level: LogLevel, message: string, context?: string): void {
  const entry: LogEntry = {
    id: generateId(),
    timestamp: new Date().toISOString(),
    level,
    message,
    context,
  }

  // Write to console
  const prefix = context ? `[${context}]` : ''
  const formatted = `[${entry.timestamp}] [${level.toUpperCase()}] ${prefix} ${message}`

  switch (level) {
    case 'debug':
      console.debug(formatted)
      break
    case 'info':
      console.info(formatted)
      break
    case 'warn':
      console.warn(formatted)
      break
    case 'error':
      console.error(formatted)
      break
  }

  // Send to renderer
  sendToRenderer(entry)
}

export function logDebug(message: string, context?: string): void {
  log('debug', message, context)
}

export function logInfo(message: string, context?: string): void {
  log('info', message, context)
}

export function logWarn(message: string, context?: string): void {
  log('warn', message, context)
}

export function logError(message: string, context?: string): void {
  log('error', message, context)
}
