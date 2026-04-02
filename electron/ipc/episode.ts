import { ipcMain, dialog, BrowserWindow } from 'electron'
import { getDatabase } from '../services/database'
import { logInfo, logError } from '../utils/logger'

interface IpcResult<T = any> {
  success: boolean
  data?: T
  error?: string
}

export function registerEpisodeHandlers(): void {
  ipcMain.handle('episode:list', async (_event, projectId: number): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const episodes = db.prepare(
        'SELECT * FROM episodes WHERE project_id = ? ORDER BY episode_number',
      ).all(projectId)

      return { success: true, data: episodes }
    } catch (err: any) {
      logError(err.message, 'episode:list')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('episode:get', async (_event, id: number): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const episode = db.prepare('SELECT * FROM episodes WHERE id = ?').get(id)
      if (!episode) {
        return { success: false, error: `Episode ${id} not found` }
      }
      return { success: true, data: episode }
    } catch (err: any) {
      logError(err.message, 'episode:get')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('episode:create', async (_event, data: { project_id: number; episode_number: number; video_path?: string }): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const result = db.prepare(
        'INSERT INTO episodes (project_id, episode_number, video_path) VALUES (?, ?, ?)',
      ).run(data.project_id, data.episode_number, data.video_path ?? null)

      const episode = db.prepare('SELECT * FROM episodes WHERE id = ?').get(result.lastInsertRowid)

      logInfo(`Created episode ${data.episode_number} for project ${data.project_id}`, 'episode')
      return { success: true, data: episode }
    } catch (err: any) {
      logError(err.message, 'episode:create')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('episode:update', async (_event, id: number, data: Record<string, any>): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const allowedFields = [
        'episode_number', 'video_path', 'script_text', 'status',
        'compressed_video_path', 'gemini_file_uri', 'raw_result',
        'total_duration_seconds', 'cost_input_tokens', 'cost_output_tokens',
        'error_message',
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

      fields.push('updated_at = CURRENT_TIMESTAMP')
      values.push(id)

      db.prepare(`UPDATE episodes SET ${fields.join(', ')} WHERE id = ?`).run(...values)

      const episode = db.prepare('SELECT * FROM episodes WHERE id = ?').get(id)
      logInfo(`Updated episode ${id}`, 'episode')
      return { success: true, data: episode }
    } catch (err: any) {
      logError(err.message, 'episode:update')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('episode:delete', async (_event, id: number): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      db.prepare('DELETE FROM episodes WHERE id = ?').run(id)
      logInfo(`Deleted episode ${id}`, 'episode')
      return { success: true, data: { id } }
    } catch (err: any) {
      logError(err.message, 'episode:delete')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('episode:set-video', async (_event, episodeId: number): Promise<IpcResult> => {
    try {
      const win = BrowserWindow.getFocusedWindow()
      const result = await dialog.showOpenDialog(win!, {
        title: '选择视频文件',
        filters: [
          { name: '视频文件', extensions: ['mp4', 'mkv', 'avi', 'mov', 'wmv', 'flv', 'webm'] },
          { name: '所有文件', extensions: ['*'] },
        ],
        properties: ['openFile'],
      })

      if (result.canceled || result.filePaths.length === 0) {
        return { success: true, data: null }
      }

      const videoPath = result.filePaths[0]
      const db = getDatabase()

      db.prepare(
        'UPDATE episodes SET video_path = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      ).run(videoPath, episodeId)

      const episode = db.prepare('SELECT * FROM episodes WHERE id = ?').get(episodeId)
      logInfo(`Set video for episode ${episodeId}: ${videoPath}`, 'episode')
      return { success: true, data: episode }
    } catch (err: any) {
      logError(err.message, 'episode:set-video')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('episode:set-script', async (_event, episodeId: number, text: string): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      db.prepare(
        'UPDATE episodes SET script_text = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      ).run(text, episodeId)

      const episode = db.prepare('SELECT * FROM episodes WHERE id = ?').get(episodeId)
      logInfo(`Set script for episode ${episodeId}`, 'episode')
      return { success: true, data: episode }
    } catch (err: any) {
      logError(err.message, 'episode:set-script')
      return { success: false, error: err.message }
    }
  })
}
