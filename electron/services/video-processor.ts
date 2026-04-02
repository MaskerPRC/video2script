import { spawn } from 'child_process'
import * as fs from 'fs'
import * as path from 'path'
import { app } from 'electron'
import ffmpegStatic from 'ffmpeg-static'

export function getFFmpegPath(): string {
  // ffmpeg-static exports the path to the ffmpeg binary directly
  if (ffmpegStatic) {
    return ffmpegStatic
  }

  // Fallback: look in app resources (for packaged builds)
  const resourceBinary = path.join(
    process.resourcesPath || '',
    process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg',
  )
  if (fs.existsSync(resourceBinary)) {
    return resourceBinary
  }

  // Last resort: assume ffmpeg is in PATH
  return process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
}

function getFFprobePath(): string {
  const ffmpegPath = getFFmpegPath()
  // ffprobe is typically in the same directory as ffmpeg
  const dir = path.dirname(ffmpegPath)
  const ffprobeName = process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe'
  const ffprobePath = path.join(dir, ffprobeName)

  if (fs.existsSync(ffprobePath)) {
    return ffprobePath
  }

  // Fallback to PATH
  return ffprobeName
}

export function generateOutputPath(originalPath: string): string {
  let compressedDir: string
  try {
    compressedDir = path.join(app.getPath('userData'), 'compressed')
  } catch {
    compressedDir = path.join(process.cwd(), 'compressed')
  }

  fs.mkdirSync(compressedDir, { recursive: true })

  const ext = path.extname(originalPath)
  const base = path.basename(originalPath, ext)
  const timestamp = Date.now()
  return path.join(compressedDir, `${base}_compressed_${timestamp}.mp4`)
}

export async function getVideoInfo(filePath: string): Promise<{ duration: number; size: number }> {
  const stat = fs.statSync(filePath)
  const size = stat.size

  return new Promise((resolve) => {
    const ffprobePath = getFFprobePath()
    const proc = spawn(ffprobePath, [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filePath,
    ])

    let stdout = ''
    let stderr = ''

    proc.stdout.on('data', (data) => {
      stdout += data.toString()
    })

    proc.stderr.on('data', (data) => {
      stderr += data.toString()
    })

    proc.on('close', (code) => {
      if (code === 0 && stdout.trim()) {
        const duration = parseFloat(stdout.trim())
        if (!isNaN(duration)) {
          resolve({ duration, size })
          return
        }
      }

      // Fallback: try using ffmpeg to get duration
      const ffmpegPath = getFFmpegPath()
      const fallbackProc = spawn(ffmpegPath, ['-i', filePath], { stdio: ['pipe', 'pipe', 'pipe'] })

      let fallbackStderr = ''
      fallbackProc.stderr.on('data', (data) => {
        fallbackStderr += data.toString()
      })

      fallbackProc.on('close', () => {
        const match = fallbackStderr.match(/Duration:\s*(\d+):(\d+):(\d+)\.(\d+)/)
        if (match) {
          const hours = parseInt(match[1], 10)
          const minutes = parseInt(match[2], 10)
          const seconds = parseInt(match[3], 10)
          const centiseconds = parseInt(match[4], 10)
          const duration = hours * 3600 + minutes * 60 + seconds + centiseconds / 100
          resolve({ duration, size })
        } else {
          // Cannot determine duration, return 0
          resolve({ duration: 0, size })
        }
      })
    })

    proc.on('error', () => {
      // ffprobe not available, return size only
      resolve({ duration: 0, size })
    })
  })
}

export async function needsCompression(filePath: string, thresholdMB: number): Promise<boolean> {
  const stat = fs.statSync(filePath)
  const sizeMB = stat.size / (1024 * 1024)
  return sizeMB > thresholdMB
}

export async function compressVideo(
  inputPath: string,
  outputPath: string,
  onProgress: (percent: number) => void,
): Promise<string> {
  const { duration: totalDuration } = await getVideoInfo(inputPath)

  return new Promise((resolve, reject) => {
    const ffmpegPath = getFFmpegPath()
    const args = [
      '-i', inputPath,
      '-vcodec', 'libx264',
      '-crf', '28',
      '-preset', 'ultrafast',
      '-acodec', 'aac',
      '-b:a', '128k',
      '-y',
      outputPath,
    ]

    const proc = spawn(ffmpegPath, args)

    let stderrOutput = ''

    proc.stderr.on('data', (data) => {
      const text = data.toString()
      stderrOutput += text

      // Parse progress from time=HH:MM:SS.ms
      const timeMatch = text.match(/time=(\d+):(\d+):(\d+)\.(\d+)/)
      if (timeMatch && totalDuration > 0) {
        const hours = parseInt(timeMatch[1], 10)
        const minutes = parseInt(timeMatch[2], 10)
        const seconds = parseInt(timeMatch[3], 10)
        const centiseconds = parseInt(timeMatch[4], 10)
        const currentTime = hours * 3600 + minutes * 60 + seconds + centiseconds / 100
        const percent = Math.min(100, Math.round((currentTime / totalDuration) * 100))
        onProgress(percent)
      }
    })

    proc.on('close', (code) => {
      if (code === 0) {
        onProgress(100)
        resolve(outputPath)
      } else {
        reject(new Error(`FFmpeg exited with code ${code}: ${stderrOutput.slice(-500)}`))
      }
    })

    proc.on('error', (err) => {
      reject(new Error(`Failed to start FFmpeg: ${err.message}`))
    })
  })
}
