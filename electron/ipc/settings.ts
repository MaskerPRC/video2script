import { ipcMain } from 'electron'
import { getDatabase } from '../services/database'
import { logInfo, logError } from '../utils/logger'

interface IpcResult<T = any> {
  success: boolean
  data?: T
  error?: string
}

export function registerSettingsHandlers(): void {
  ipcMain.handle('settings:get', async (_event, key: string): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined

      return { success: true, data: row?.value ?? null }
    } catch (err: any) {
      logError(err.message, 'settings:get')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('settings:set', async (_event, key: string, value: string): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value)

      logInfo(`Set setting: ${key}`, 'settings')
      return { success: true, data: { key, value } }
    } catch (err: any) {
      logError(err.message, 'settings:set')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('settings:get-all', async (): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[]

      const result: Record<string, string> = {}
      for (const row of rows) {
        result[row.key] = row.value
      }

      return { success: true, data: result }
    } catch (err: any) {
      logError(err.message, 'settings:get-all')
      return { success: false, error: err.message }
    }
  })
}
