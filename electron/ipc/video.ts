import { ipcMain, BrowserWindow } from 'electron'
import { getDatabase } from '../services/database'
import {
  getVideoInfo,
  needsCompression,
  compressVideo,
  generateOutputPath,
  type CompressOptions,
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
      if (!episode) return { success: false, error: `Episode ${episodeId} not found` }
      if (!episode.video_path) return { success: false, error: `Episode ${episodeId} has no video file` }

      const getSetting = (key: string, fallback: string) => {
        const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
        return row?.value ?? fallback
      }

      const thresholdMB = parseFloat(getSetting('compression_threshold_mb', '200'))
      const shouldCompress = await needsCompression(episode.video_path, thresholdMB)

      if (!shouldCompress) {
        logInfo(`集数 ${episodeId} 视频无需压缩（小于 ${thresholdMB}MB）`, 'video')
        return { success: true, data: episode.video_path }
      }

      logInfo(`开始压缩集数 ${episodeId} 的视频`, 'video')
      db.prepare('UPDATE episodes SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run('compressing', episodeId)

      const outputPath = generateOutputPath(episode.video_path, 'compressed')
      const opts: CompressOptions = {
        crf: parseInt(getSetting('compress_crf', '28')),
        preset: getSetting('ffmpeg_preset', 'ultrafast'),
        maxResolution: parseInt(getSetting('compress_max_resolution', '720')),
        audioBitrate: '64k',
      }

      const onProgress = (percent: number) => {
        for (const win of BrowserWindow.getAllWindows()) {
          if (!win.isDestroyed()) {
            win.webContents.send('video:compress-progress', { episodeId, percent })
          }
        }
      }

      const resultPath = await compressVideo(episode.video_path, outputPath, opts, onProgress)

      db.prepare('UPDATE episodes SET compressed_video_path = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(resultPath, episodeId)

      logInfo(`集数 ${episodeId} 视频压缩完成: ${resultPath}`, 'video')
      return { success: true, data: resultPath }
    } catch (err: any) {
      logError(err.message, 'video:compress')
      try {
        const db = getDatabase()
        db.prepare('UPDATE episodes SET status = ?, error_message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
          .run('error', err.message, episodeId)
      } catch { /* ignore */ }
      return { success: false, error: err.message }
    }
  })
}
