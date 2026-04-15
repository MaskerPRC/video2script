import { spawn } from 'child_process'
import * as fs from 'fs'
import * as path from 'path'
import { app } from 'electron'
import ffmpegStatic from 'ffmpeg-static'

// ========== 路径工具 ==========

export function getFFmpegPath(): string {
  if (ffmpegStatic) return ffmpegStatic

  const resourceBinary = path.join(
    process.resourcesPath || '',
    process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg',
  )
  if (fs.existsSync(resourceBinary)) return resourceBinary

  return process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
}

function getFFprobePath(): string {
  const ffmpegPath = getFFmpegPath()
  const dir = path.dirname(ffmpegPath)
  const name = process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe'
  const probePath = path.join(dir, name)
  if (fs.existsSync(probePath)) return probePath
  return name
}

function getWorkDir(): string {
  let dir: string
  try {
    dir = path.join(app.getPath('userData'), 'processed')
  } catch {
    dir = path.join(process.cwd(), 'processed')
  }
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

// ========== 视频信息 ==========

export interface VideoInfo {
  duration: number  // 秒
  size: number      // 字节
  width?: number
  height?: number
}

export async function getVideoInfo(filePath: string): Promise<VideoInfo> {
  const stat = fs.statSync(filePath)

  return new Promise((resolve) => {
    const probePath = getFFprobePath()
    const proc = spawn(probePath, [
      '-v', 'error',
      '-show_entries', 'format=duration:stream=width,height',
      '-of', 'json',
      filePath,
    ])

    let stdout = ''
    proc.stdout.on('data', (d) => { stdout += d.toString() })

    proc.on('close', (code) => {
      if (code === 0 && stdout.trim()) {
        try {
          const info = JSON.parse(stdout)
          const duration = parseFloat(info.format?.duration || '0')
          const stream = info.streams?.[0]
          resolve({
            duration,
            size: stat.size,
            width: stream?.width,
            height: stream?.height,
          })
          return
        } catch { /* fall through */ }
      }
      // fallback: try ffmpeg -i
      parseDurationFallback(filePath, stat.size).then(resolve)
    })

    proc.on('error', () => {
      resolve({ duration: 0, size: stat.size })
    })
  })
}

function parseDurationFallback(filePath: string, size: number): Promise<VideoInfo> {
  return new Promise((resolve) => {
    const proc = spawn(getFFmpegPath(), ['-i', filePath], { stdio: ['pipe', 'pipe', 'pipe'] })
    let stderr = ''
    proc.stderr.on('data', (d) => { stderr += d.toString() })
    proc.on('close', () => {
      const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+)\.(\d+)/)
      const duration = m
        ? parseInt(m[1]) * 3600 + parseInt(m[2]) * 60 + parseInt(m[3]) + parseInt(m[4]) / 100
        : 0
      resolve({ duration, size })
    })
  })
}

// ========== 进度解析工具 ==========

function parseTimeFromStderr(text: string): number | null {
  const m = text.match(/time=(\d+):(\d+):(\d+)\.(\d+)/)
  if (!m) return null
  return parseInt(m[1]) * 3600 + parseInt(m[2]) * 60 + parseInt(m[3]) + parseInt(m[4]) / 100
}

function runFFmpeg(args: string[], totalDuration: number, onProgress?: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(getFFmpegPath(), args)
    let stderrBuf = ''

    proc.stderr.on('data', (data) => {
      const text = data.toString()
      stderrBuf += text
      if (onProgress && totalDuration > 0) {
        const t = parseTimeFromStderr(text)
        if (t !== null) onProgress(Math.min(100, Math.round((t / totalDuration) * 100)))
      }
    })

    proc.on('close', (code) => {
      if (code === 0) { resolve() }
      else { reject(new Error(`FFmpeg exit ${code}: ${stderrBuf.slice(-500)}`)) }
    })
    proc.on('error', (err) => reject(new Error(`FFmpeg spawn: ${err.message}`)))
  })
}

// ========== 质量压缩 ==========

export interface CompressOptions {
  /** CRF 值，越大质量越低文件越小。默认 28 */
  crf?: number
  /** FFmpeg 编码预设。默认 ultrafast */
  preset?: string
  /** 目标最大分辨率短边（如 720 表示 720p）。0 或不传则不缩放 */
  maxResolution?: number
  /** 音频码率。默认 64k（画本识别不需要高音质但需要保留语音） */
  audioBitrate?: string
}

export async function compressVideo(
  inputPath: string,
  outputPath: string,
  options: CompressOptions = {},
  onProgress?: (percent: number) => void,
): Promise<string> {
  const { duration } = await getVideoInfo(inputPath)
  const crf = options.crf ?? 28
  const preset = options.preset ?? 'ultrafast'
  const maxRes = options.maxResolution ?? 720
  const audioBitrate = options.audioBitrate ?? '64k'

  const args = ['-i', inputPath]

  // 视频编码：缩放 + 质量压缩
  if (maxRes > 0) {
    // scale 短边到 maxRes，保持宽高比，且为偶数
    args.push('-vf', `scale='if(gt(ih,iw),trunc(oh*iw/ih/2)*2,${maxRes})':'if(gt(ih,iw),${maxRes},trunc(ow*ih/iw/2)*2)'`)
  }
  args.push(
    '-vcodec', 'libx264',
    '-crf', String(crf),
    '-preset', preset,
    '-acodec', 'aac',
    '-b:a', audioBitrate,
    '-y',
    outputPath,
  )

  await runFFmpeg(args, duration, onProgress)
  onProgress?.(100)
  return outputPath
}

// ========== 视频切割 ==========

export interface SplitResult {
  /** 切割出的片段文件列表 */
  segments: SplitSegmentInfo[]
  /** 总时长 */
  totalDuration: number
}

export interface SplitSegmentInfo {
  index: number
  filePath: string
  startTime: number   // 在原视频中的起始秒数
  endTime: number      // 在原视频中的结束秒数
  duration: number     // 片段时长
}

/**
 * 将视频按时长切割成多个片段
 * @param inputPath 输入视频（建议已经质量压缩过的）
 * @param segmentDurationSec 每段目标时长（秒），默认 600（10分钟）
 * @param onProgress 整体进度回调
 * @returns 切割片段信息
 */
export async function splitVideo(
  inputPath: string,
  segmentDurationSec: number = 600,
  onProgress?: (percent: number) => void,
): Promise<SplitResult> {
  const info = await getVideoInfo(inputPath)
  const totalDuration = info.duration

  if (totalDuration <= 0) {
    throw new Error('无法获取视频时长，无法切割')
  }

  // 不需要切割的情况
  if (totalDuration <= segmentDurationSec * 1.2) {
    return {
      segments: [{
        index: 0,
        filePath: inputPath,
        startTime: 0,
        endTime: totalDuration,
        duration: totalDuration,
      }],
      totalDuration,
    }
  }

  const workDir = getWorkDir()
  const baseName = path.basename(inputPath, path.extname(inputPath))
  const segments: SplitSegmentInfo[] = []

  let offset = 0
  let index = 0
  const totalSegments = Math.ceil(totalDuration / segmentDurationSec)

  while (offset < totalDuration) {
    const end = Math.min(offset + segmentDurationSec, totalDuration)
    const duration = end - offset
    const outputPath = path.join(workDir, `${baseName}_part${String(index).padStart(3, '0')}.mp4`)

    // 使用 -ss (输入前) + -t 实现精确切割，-c copy 快速分割（已压缩过不需要再编码）
    const args = [
      '-ss', String(offset),
      '-i', inputPath,
      '-t', String(duration),
      '-c', 'copy',
      '-avoid_negative_ts', '1',
      '-y',
      outputPath,
    ]

    await runFFmpeg(args, duration)

    segments.push({
      index,
      filePath: outputPath,
      startTime: offset,
      endTime: end,
      duration,
    })

    index++
    offset = end

    // 报告整体进度
    onProgress?.(Math.round((index / totalSegments) * 100))
  }

  return { segments, totalDuration }
}

// ========== 辅助 ==========

export function generateOutputPath(originalPath: string, suffix = 'compressed'): string {
  const dir = getWorkDir()
  const ext = path.extname(originalPath)
  const base = path.basename(originalPath, ext)
  return path.join(dir, `${base}_${suffix}_${Date.now()}.mp4`)
}

export async function needsCompression(filePath: string, thresholdMB: number): Promise<boolean> {
  const stat = fs.statSync(filePath)
  return stat.size / (1024 * 1024) > thresholdMB
}
