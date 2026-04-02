import { ipcMain } from 'electron'
import { getDatabase } from '../services/database'
import { logInfo, logError } from '../utils/logger'

interface IpcResult<T = any> {
  success: boolean
  data?: T
  error?: string
}

export function registerSegmentHandlers(): void {
  ipcMain.handle('segment:list', async (_event, episodeId: number): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const segments = db.prepare(`
        SELECT
          s.*,
          c.name AS character_name
        FROM segments s
        JOIN characters c ON c.id = s.character_id
        WHERE s.episode_id = ?
        ORDER BY s.start_time
      `).all(episodeId)

      return { success: true, data: segments }
    } catch (err: any) {
      logError(err.message, 'segment:list')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('segment:update', async (_event, id: number, data: Record<string, any>): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const allowedFields = [
        'character_id', 'start_time', 'end_time', 'dialogue',
        'segment_type', 'dubbing_hint',
      ]

      const fields: string[] = []
      const values: any[] = []

      for (const key of allowedFields) {
        if (data[key] !== undefined) {
          fields.push(`${key} = ?`)
          values.push(data[key])
        }
      }

      if (fields.length === 0) {
        return { success: false, error: 'No fields to update' }
      }

      values.push(id)
      db.prepare(`UPDATE segments SET ${fields.join(', ')} WHERE id = ?`).run(...values)

      const segment = db.prepare(`
        SELECT s.*, c.name AS character_name
        FROM segments s
        JOIN characters c ON c.id = s.character_id
        WHERE s.id = ?
      `).get(id)

      logInfo(`Updated segment ${id}`, 'segment')
      return { success: true, data: segment }
    } catch (err: any) {
      logError(err.message, 'segment:update')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('segment:create', async (_event, data: {
    episode_id: number
    character_id: number
    start_time: number
    end_time: number
    dialogue?: string
    segment_type?: string
    dubbing_hint?: string
  }): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const result = db.prepare(`
        INSERT INTO segments (episode_id, character_id, start_time, end_time, dialogue, segment_type, dubbing_hint)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        data.episode_id,
        data.character_id,
        data.start_time,
        data.end_time,
        data.dialogue ?? null,
        data.segment_type ?? 'dialogue',
        data.dubbing_hint ?? null,
      )

      const segment = db.prepare(`
        SELECT s.*, c.name AS character_name
        FROM segments s
        JOIN characters c ON c.id = s.character_id
        WHERE s.id = ?
      `).get(result.lastInsertRowid)

      logInfo(`Created segment for episode ${data.episode_id}`, 'segment')
      return { success: true, data: segment }
    } catch (err: any) {
      logError(err.message, 'segment:create')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('segment:delete', async (_event, id: number): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      db.prepare('DELETE FROM segments WHERE id = ?').run(id)
      logInfo(`Deleted segment ${id}`, 'segment')
      return { success: true, data: { id } }
    } catch (err: any) {
      logError(err.message, 'segment:delete')
      return { success: false, error: err.message }
    }
  })
}
