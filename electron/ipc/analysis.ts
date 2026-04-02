import { ipcMain, BrowserWindow } from 'electron'
import { getDatabase } from '../services/database'
import { getGeminiConfig, uploadVideoToGemini, analyzeVideo } from '../services/gemini'
import { needsCompression, compressVideo, generateOutputPath } from '../services/video-processor'
import { parseGeminiResponse, saveAnalysisResult } from '../services/segment-parser'
import { buildAnalysisPrompt } from '../prompts/video-analysis'
import { logInfo, logError } from '../utils/logger'

interface IpcResult<T = any> {
  success: boolean
  data?: T
  error?: string
}

function sendStatusToRenderer(episodeId: number, step: string, message: string): void {
  const windows = BrowserWindow.getAllWindows()
  for (const win of windows) {
    if (!win.isDestroyed()) {
      win.webContents.send('analysis:status', { episodeId, step, message })
    }
  }
}

function updateEpisodeStatus(db: any, episodeId: number, status: string, extra?: Record<string, any>): void {
  const fields = ['status = ?', 'updated_at = CURRENT_TIMESTAMP']
  const values: any[] = [status]

  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      fields.push(`${key} = ?`)
      values.push(value)
    }
  }

  values.push(episodeId)
  db.prepare(`UPDATE episodes SET ${fields.join(', ')} WHERE id = ?`).run(...values)
}

async function runAnalysis(episodeId: number): Promise<any> {
  const db = getDatabase()

  // 1. Load episode
  const episode = db.prepare('SELECT * FROM episodes WHERE id = ?').get(episodeId) as any
  if (!episode) {
    throw new Error(`Episode ${episodeId} not found`)
  }

  if (!episode.video_path) {
    throw new Error(`Episode ${episodeId} has no video file`)
  }

  logInfo(`开始处理第 ${episode.episode_number} 集`, 'analysis')
  sendStatusToRenderer(episodeId, 'start', `开始处理第 ${episode.episode_number} 集`)

  // 2. Compression check
  const thresholdRow = db.prepare("SELECT value FROM settings WHERE key = ?").get('compression_threshold_mb') as { value: string } | undefined
  const thresholdMB = thresholdRow ? parseFloat(thresholdRow.value) : 200

  let videoPathForUpload = episode.video_path

  const shouldCompress = await needsCompression(episode.video_path, thresholdMB)
  if (shouldCompress) {
    logInfo('视频需要压缩，开始压缩...', 'analysis')
    sendStatusToRenderer(episodeId, 'compressing', '正在压缩视频...')
    updateEpisodeStatus(db, episodeId, 'compressing')

    const outputPath = generateOutputPath(episode.video_path)

    const onProgress = (percent: number) => {
      const windows = BrowserWindow.getAllWindows()
      for (const win of windows) {
        if (!win.isDestroyed()) {
          win.webContents.send('video:compress-progress', { episodeId, percent })
        }
      }
    }

    videoPathForUpload = await compressVideo(episode.video_path, outputPath, onProgress)
    updateEpisodeStatus(db, episodeId, 'compressing', { compressed_video_path: videoPathForUpload })
    logInfo('视频压缩完成', 'analysis')
  } else if (episode.compressed_video_path) {
    // Use previously compressed video if available
    videoPathForUpload = episode.compressed_video_path
  }

  // 3. Upload to Gemini
  logInfo('正在上传视频到 Gemini...', 'analysis')
  sendStatusToRenderer(episodeId, 'uploading', '正在上传视频到 Gemini...')
  updateEpisodeStatus(db, episodeId, 'uploading')

  const geminiConfig = getGeminiConfig(db)

  const fileUri = await uploadVideoToGemini(videoPathForUpload, geminiConfig, (msg) => {
    logInfo(msg, 'analysis')
    sendStatusToRenderer(episodeId, 'uploading', msg)
  })

  updateEpisodeStatus(db, episodeId, 'uploading', { gemini_file_uri: fileUri })
  logInfo(`文件已上传，URI: ${fileUri}`, 'analysis')

  // 4. Build prompt and analyze
  logInfo('开始 Gemini 分析...', 'analysis')
  sendStatusToRenderer(episodeId, 'analyzing', '正在分析视频...')
  updateEpisodeStatus(db, episodeId, 'analyzing')

  // Get analysis settings
  const enableHintsRow = db.prepare("SELECT value FROM settings WHERE key = ?").get('enable_dubbing_hints') as { value: string } | undefined
  const enableHints = enableHintsRow ? enableHintsRow.value !== 'false' : true

  const prompt = buildAnalysisPrompt(episode.script_text, enableHints)

  const analysisResult = await analyzeVideo(fileUri, geminiConfig, prompt)

  // 5. Store raw result and token counts
  updateEpisodeStatus(db, episodeId, 'analyzing', {
    raw_result: analysisResult.text,
    cost_input_tokens: analysisResult.inputTokens,
    cost_output_tokens: analysisResult.outputTokens,
  })
  logInfo(`分析完成，输入 tokens: ${analysisResult.inputTokens}，输出 tokens: ${analysisResult.outputTokens}`, 'analysis')

  // 6. Parse response
  sendStatusToRenderer(episodeId, 'parsing', '正在解析分析结果...')
  const parsed = parseGeminiResponse(analysisResult.text)

  logInfo(`解析完成：${parsed.characters.length} 个角色，${parsed.segments.length} 个片段`, 'analysis')

  // 7. Save to database
  saveAnalysisResult(db, episodeId, episode.project_id, parsed)

  // 8. Mark done
  updateEpisodeStatus(db, episodeId, 'done')
  sendStatusToRenderer(episodeId, 'done', '分析完成')
  logInfo(`第 ${episode.episode_number} 集处理完成`, 'analysis')

  return parsed
}

export function registerAnalysisHandlers(): void {
  ipcMain.handle('analysis:run', async (_event, episodeId: number): Promise<IpcResult> => {
    try {
      const result = await runAnalysis(episodeId)
      return { success: true, data: result }
    } catch (err: any) {
      logError(`分析失败: ${err.message}`, 'analysis')

      // Update episode status to error
      try {
        const db = getDatabase()
        updateEpisodeStatus(db, episodeId, 'error', { error_message: err.message })
        sendStatusToRenderer(episodeId, 'error', `分析失败: ${err.message}`)
      } catch {
        // ignore DB update failure
      }

      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('analysis:retry', async (_event, episodeId: number): Promise<IpcResult> => {
    try {
      // Clear existing segments for this episode
      const db = getDatabase()
      db.prepare('DELETE FROM segments WHERE episode_id = ?').run(episodeId)

      // Reset episode state
      updateEpisodeStatus(db, episodeId, 'pending', {
        raw_result: null,
        error_message: null,
        cost_input_tokens: null,
        cost_output_tokens: null,
      })

      logInfo(`重试分析 episode ${episodeId}`, 'analysis')

      const result = await runAnalysis(episodeId)
      return { success: true, data: result }
    } catch (err: any) {
      logError(`重试分析失败: ${err.message}`, 'analysis')

      try {
        const db = getDatabase()
        updateEpisodeStatus(db, episodeId, 'error', { error_message: err.message })
        sendStatusToRenderer(episodeId, 'error', `重试分析失败: ${err.message}`)
      } catch {
        // ignore
      }

      return { success: false, error: err.message }
    }
  })
}
