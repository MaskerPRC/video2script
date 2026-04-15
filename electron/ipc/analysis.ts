import { ipcMain, BrowserWindow } from 'electron'
import { getDatabase } from '../services/database'
import { getGeminiConfig, uploadVideoToGemini, analyzeVideo, mergeSegmentResults } from '../services/gemini'
import {
  needsCompression,
  compressVideo,
  splitVideo,
  generateOutputPath,
  getVideoInfo,
  type CompressOptions,
  type SplitSegmentInfo,
} from '../services/video-processor'
import { parseGeminiResponse, saveAnalysisResult } from '../services/segment-parser'
import { buildAnalysisPrompt } from '../prompts/video-analysis'
import { logInfo, logError, logWarn } from '../utils/logger'

interface IpcResult<T = any> {
  success: boolean
  data?: T
  error?: string
}

function sendStatus(episodeId: number, step: string, message: string): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) {
      win.webContents.send('analysis:status', { episodeId, step, message })
    }
  }
}

function sendProgress(channel: string, episodeId: number, percent: number): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) {
      win.webContents.send(channel, { episodeId, percent })
    }
  }
}

function updateEpisode(db: any, episodeId: number, status: string, extra?: Record<string, any>): void {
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

function getSettingStr(db: any, key: string, fallback: string): string {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
  return row?.value ?? fallback
}

function getSettingNum(db: any, key: string, fallback: number): number {
  const v = parseFloat(getSettingStr(db, key, String(fallback)))
  return isNaN(v) ? fallback : v
}

function getSettingBool(db: any, key: string, fallback: boolean): boolean {
  const v = getSettingStr(db, key, String(fallback))
  return v === 'true'
}

// ========== 主分析流程 ==========

async function runAnalysis(episodeId: number): Promise<any> {
  const db = getDatabase()

  // 1. 加载集数信息
  const episode = db.prepare('SELECT * FROM episodes WHERE id = ?').get(episodeId) as any
  if (!episode) throw new Error(`集数 ${episodeId} 不存在`)
  if (!episode.video_path) throw new Error(`集数 ${episodeId} 未设置视频文件`)

  logInfo(`开始处理第 ${episode.episode_number} 集`, 'analysis')
  sendStatus(episodeId, 'start', `开始处理第 ${episode.episode_number} 集`)

  // 2. 读取配置
  const geminiConfig = getGeminiConfig(db)
  const compressionThreshold = getSettingNum(db, 'compression_threshold_mb', 200)
  const ffmpegPreset = getSettingStr(db, 'ffmpeg_preset', 'ultrafast')
  const enableHints = getSettingBool(db, 'enable_dubbing_hints', false)
  const enableSplit = getSettingBool(db, 'enable_auto_split', true)
  const splitDuration = getSettingNum(db, 'split_duration_sec', 600)
  const compressCrf = getSettingNum(db, 'compress_crf', 28)
  const compressMaxRes = getSettingNum(db, 'compress_max_resolution', 720)

  let totalInputTokens = 0
  let totalOutputTokens = 0

  // 3. 质量压缩（减少多模态 tokens）
  let processedVideoPath = episode.video_path

  const shouldCompress = await needsCompression(episode.video_path, compressionThreshold)
  if (shouldCompress) {
    logInfo(`视频文件超过 ${compressionThreshold}MB，开始质量压缩...`, 'analysis')
    sendStatus(episodeId, 'compressing', '正在质量压缩视频（降低分辨率和码率以减少 AI tokens）...')
    updateEpisode(db, episodeId, 'compressing')

    const outputPath = generateOutputPath(episode.video_path, 'compressed')
    const compressOpts: CompressOptions = {
      crf: compressCrf,
      preset: ffmpegPreset,
      maxResolution: compressMaxRes,
      audioBitrate: '64k',
    }

    processedVideoPath = await compressVideo(
      episode.video_path,
      outputPath,
      compressOpts,
      (pct) => sendProgress('video:compress-progress', episodeId, pct),
    )

    updateEpisode(db, episodeId, 'compressing', { compressed_video_path: processedVideoPath })
    const info = await getVideoInfo(processedVideoPath)
    const origInfo = await getVideoInfo(episode.video_path)
    const ratio = ((1 - info.size / origInfo.size) * 100).toFixed(1)
    logInfo(`质量压缩完成，体积减少 ${ratio}%（${(origInfo.size / 1048576).toFixed(1)}MB → ${(info.size / 1048576).toFixed(1)}MB）`, 'analysis')
  } else if (episode.compressed_video_path) {
    processedVideoPath = episode.compressed_video_path
  }

  // 4. 时长切割（可选）
  const videoInfo = await getVideoInfo(processedVideoPath)

  let splitSegments: SplitSegmentInfo[]
  let needsMerge = false

  if (enableSplit && videoInfo.duration > splitDuration * 1.2) {
    logInfo(`视频时长 ${(videoInfo.duration / 60).toFixed(1)} 分钟，超过切割阈值 ${splitDuration / 60} 分钟，开始自动切割...`, 'analysis')
    sendStatus(episodeId, 'splitting', `正在将视频切割成约 ${splitDuration / 60} 分钟的片段...`)

    const splitResult = await splitVideo(
      processedVideoPath,
      splitDuration,
      (pct) => sendProgress('video:split-progress', episodeId, pct),
    )

    splitSegments = splitResult.segments
    needsMerge = splitSegments.length > 1
    logInfo(`切割完成，共 ${splitSegments.length} 个片段`, 'analysis')
  } else {
    splitSegments = [{
      index: 0,
      filePath: processedVideoPath,
      startTime: 0,
      endTime: videoInfo.duration,
      duration: videoInfo.duration,
    }]
  }

  updateEpisode(db, episodeId, 'uploading', {
    total_duration_seconds: videoInfo.duration,
  })

  // 5. 逐段上传 + 分析
  const prompt = buildAnalysisPrompt(episode.script_text, enableHints)
  const segmentRawResults: {
    index: number
    timeOffset: number
    duration: number
    rawText: string
  }[] = []

  for (const seg of splitSegments) {
    const segLabel = splitSegments.length > 1
      ? `片段 ${seg.index + 1}/${splitSegments.length}`
      : ''

    // 上传
    logInfo(`${segLabel} 正在上传到 Gemini...`.trim(), 'analysis')
    sendStatus(episodeId, 'uploading', `${segLabel} 正在上传视频到 Gemini...`.trim())

    const fileUri = await uploadVideoToGemini(seg.filePath, geminiConfig, (msg) => {
      logInfo(`${segLabel} ${msg}`.trim(), 'analysis')
      sendStatus(episodeId, 'uploading', `${segLabel} ${msg}`.trim())
    })

    // 分析
    logInfo(`${segLabel} 开始 Gemini 分析...`.trim(), 'analysis')
    sendStatus(episodeId, 'analyzing', `${segLabel} 正在分析视频...`.trim())
    updateEpisode(db, episodeId, 'analyzing')

    const analysisResult = await analyzeVideo(fileUri, geminiConfig, prompt)

    totalInputTokens += analysisResult.inputTokens
    totalOutputTokens += analysisResult.outputTokens

    logInfo(`${segLabel} 分析完成，tokens: ${analysisResult.inputTokens} + ${analysisResult.outputTokens}`.trim(), 'analysis')

    segmentRawResults.push({
      index: seg.index,
      timeOffset: seg.startTime,
      duration: seg.duration,
      rawText: analysisResult.text,
    })
  }

  // 6. 合并多段结果（或直接使用单段结果）
  let finalRawText: string

  if (needsMerge) {
    logInfo(`开始合并 ${segmentRawResults.length} 个片段的分析结果...`, 'analysis')
    sendStatus(episodeId, 'merging', '正在用 AI 合并多段分析结果...')

    const mergeResult = await mergeSegmentResults(segmentRawResults, geminiConfig, (msg) => {
      logInfo(msg, 'analysis')
      sendStatus(episodeId, 'merging', msg)
    })

    totalInputTokens += mergeResult.inputTokens
    totalOutputTokens += mergeResult.outputTokens
    finalRawText = mergeResult.text

    logInfo(`合并完成，合并 tokens: ${mergeResult.inputTokens} + ${mergeResult.outputTokens}`, 'analysis')
  } else {
    finalRawText = segmentRawResults[0].rawText
  }

  // 7. 存储原始结果和 token 计数
  updateEpisode(db, episodeId, 'analyzing', {
    raw_result: finalRawText,
    cost_input_tokens: totalInputTokens,
    cost_output_tokens: totalOutputTokens,
  })

  logInfo(`总 tokens: 输入 ${totalInputTokens}, 输出 ${totalOutputTokens}`, 'analysis')

  // 8. 解析结构化数据
  sendStatus(episodeId, 'parsing', '正在解析分析结果...')
  const parsed = parseGeminiResponse(finalRawText)
  logInfo(`解析完成：${parsed.characters.length} 个角色，${parsed.segments.length} 个片段`, 'analysis')

  // 9. 写入数据库
  saveAnalysisResult(db, episodeId, episode.project_id, parsed)

  // 10. 完成
  updateEpisode(db, episodeId, 'done')
  sendStatus(episodeId, 'done', '分析完成')
  logInfo(`第 ${episode.episode_number} 集处理完成`, 'analysis')

  return parsed
}

// ========== IPC 注册 ==========

export function registerAnalysisHandlers(): void {
  ipcMain.handle('analysis:run', async (_event, episodeId: number): Promise<IpcResult> => {
    try {
      const result = await runAnalysis(episodeId)
      return { success: true, data: result }
    } catch (err: any) {
      logError(`分析失败: ${err.message}`, 'analysis')
      try {
        const db = getDatabase()
        updateEpisode(db, episodeId, 'error', { error_message: err.message })
        sendStatus(episodeId, 'error', `分析失败: ${err.message}`)
      } catch { /* ignore */ }
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('analysis:retry', async (_event, episodeId: number): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      db.prepare('DELETE FROM segments WHERE episode_id = ?').run(episodeId)
      updateEpisode(db, episodeId, 'pending', {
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
        updateEpisode(db, episodeId, 'error', { error_message: err.message })
        sendStatus(episodeId, 'error', `重试分析失败: ${err.message}`)
      } catch { /* ignore */ }
      return { success: false, error: err.message }
    }
  })
}
