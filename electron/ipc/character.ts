import { ipcMain } from 'electron'
import { getDatabase } from '../services/database'
import { logInfo, logError } from '../utils/logger'

interface IpcResult<T = any> {
  success: boolean
  data?: T
  error?: string
}

export function registerCharacterHandlers(): void {
  ipcMain.handle('character:list', async (_event, projectId: number): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const characters = db.prepare(
        'SELECT * FROM characters WHERE project_id = ? ORDER BY name',
      ).all(projectId)

      return { success: true, data: characters }
    } catch (err: any) {
      logError(err.message, 'character:list')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('character:update', async (_event, id: number, data: { name?: string; alias?: string; photo_path?: string; voice_actor?: string }): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const fields: string[] = []
      const values: any[] = []

      if (data.name !== undefined) { fields.push('name = ?'); values.push(data.name) }
      if (data.alias !== undefined) { fields.push('alias = ?'); values.push(data.alias) }
      if (data.photo_path !== undefined) { fields.push('photo_path = ?'); values.push(data.photo_path) }
      if (data.voice_actor !== undefined) { fields.push('voice_actor = ?'); values.push(data.voice_actor) }

      if (fields.length === 0) {
        return { success: false, error: 'No fields to update' }
      }

      values.push(id)
      db.prepare(`UPDATE characters SET ${fields.join(', ')} WHERE id = ?`).run(...values)

      const character = db.prepare('SELECT * FROM characters WHERE id = ?').get(id)
      logInfo(`Updated character ${id}`, 'character')
      return { success: true, data: character }
    } catch (err: any) {
      logError(err.message, 'character:update')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('character:merge', async (_event, sourceId: number, targetId: number): Promise<IpcResult> => {
    try {
      const db = getDatabase()

      // Move all segments from source character to target character
      const moveResult = db.prepare(
        'UPDATE segments SET character_id = ? WHERE character_id = ?',
      ).run(targetId, sourceId)

      // Delete the source character
      db.prepare('DELETE FROM characters WHERE id = ?').run(sourceId)

      const target = db.prepare('SELECT * FROM characters WHERE id = ?').get(targetId)
      logInfo(`Merged character ${sourceId} into ${targetId} (${moveResult.changes} segments moved)`, 'character')
      return { success: true, data: target }
    } catch (err: any) {
      logError(err.message, 'character:merge')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('character:delete', async (_event, id: number): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      db.prepare('DELETE FROM characters WHERE id = ?').run(id)
      logInfo(`Deleted character ${id}`, 'character')
      return { success: true, data: { id } }
    } catch (err: any) {
      logError(err.message, 'character:delete')
      return { success: false, error: err.message }
    }
  })
}
