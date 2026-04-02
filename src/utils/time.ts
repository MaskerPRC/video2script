/**
 * Format seconds to "MM:SS.d" display string.
 * Example: 22.7 -> "00:22.7", 125.3 -> "02:05.3"
 */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.0'
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  const wholeSecs = Math.floor(secs)
  const tenths = Math.floor((secs - wholeSecs) * 10)
  return `${String(mins).padStart(2, '0')}:${String(wholeSecs).padStart(2, '0')}.${tenths}`
}

/**
 * Format seconds to Chinese duration string.
 * Example: 82.5 -> "1分22.5秒", 5.3 -> "5.3秒"
 */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0秒'
  const mins = Math.floor(seconds / 60)
  const secs = +(seconds % 60).toFixed(1)
  if (mins > 0) {
    return `${mins}分${secs}秒`
  }
  return `${secs}秒`
}

/**
 * Parse "MM:SS.d" string back to seconds.
 * Example: "02:05.3" -> 125.3
 */
export function parseTime(str: string): number {
  const match = str.trim().match(/^(\d+):(\d+)(?:\.(\d+))?$/)
  if (!match) return 0
  const mins = parseInt(match[1], 10)
  const secs = parseInt(match[2], 10)
  const frac = match[3] ? parseInt(match[3], 10) / Math.pow(10, match[3].length) : 0
  return mins * 60 + secs + frac
}
