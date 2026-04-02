import { ipcMain, BrowserWindow } from 'electron'
import { getDatabase } from '../services/database'
import {
  getVideoInfo,
  needsCompression,
  compressVideo,
  generateOutputPath,
} from '../services/video-processor'
import { logInfo, logError } from '../utils/logger'

interface IpcResult<T = any> {
  success: boolean
  data?: T
  error?: string
}

export function registerVideoHandlers(): void {
  ipcMain.handle('video:get-info', async (_event, filePath: string): Promise<IpcResult> => {
    try {
      const info = await getVideoInfo(filePath)
      return { success: true, data: info }
    } catch (err: any) {
      logError(err.message, 'video:get-info')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('video:compress', async (_event, episodeId: number): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const episode = db.prepare('SELECT * FROM episodes WHERE id = ?').get(episodeId) as any
      if (!episode) {
        return { success: false, error: `Episode ${episodeId} not found` }
      }

      if (!episode.video_path) {
        return { success: false, error: `Episode ${episodeId} has no video file` }
      }

      // Get compression threshold from settings (default 200 MB)
      const thresholdRow = db.prepare("SELECT value FROM settings WHERE key = ?").get('compression_threshold_mb') as { value: string } | undefined
      const thresholdMB = thresholdRow ? parseFloat(thresholdRow.value) : 200

      const shouldCompress = await needsCompression(episode.video_path, thresholdMB)

      if (!shouldCompress) {
        logInfo(`Video for episode ${episodeId} does not need compression (under ${thresholdMB}MB)`, 'video')
        return { success: true, data: episode.video_path }
      }

      logInfo(`Compressing video for episode ${episodeId}`, 'video')

      // Update status to compressing
      db.prepare('UPDATE episodes SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run('compressing', episodeId)

      const outputPath = generateOutputPath(episode.video_path)

      // Send progress events to renderer
      const onProgress = (percent: number) => {
        const windows = BrowserWindow.getAllWindows()
        for (const win of windows) {
          if (!win.isDestroyed()) {
            win.webContents.send('video:compress-progress', { episodeId, percent })
          }
        }
      }

      const resultPath = await compressVideo(episode.video_path, outputPath, onProgress)

      // Update episode with compressed path
      db.prepare(
        'UPDATE episodes SET compressed_video_path = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      ).run(resultPath, episodeId)

      logInfo(`Compression complete for episode ${episodeId}: ${resultPath}`, 'video')
      return { success: true, data: resultPath }
    } catch (err: any) {
      logError(err.message, 'video:compress')

      // Update episode status to error
      try {
        const db = getDatabase()
        db.prepare(
          'UPDATE episodes SET status = ?, error_message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        ).run('error', err.message, episodeId)
      } catch {
        // ignore DB update failure
      }

      return { success: false, error: err.message }
    }
  })
}
