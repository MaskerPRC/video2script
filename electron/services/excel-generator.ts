import ExcelJS from 'exceljs'
import type Database from 'better-sqlite3'
import * as path from 'path'
import * as os from 'os'
import { logInfo, logError } from '../utils/logger'

interface CharacterRow {
  id: number
  name: string
  alias?: string
  photo_path?: string
  voice_actor?: string
}

interface EpisodeRow {
  id: number
  episode_number: number
  script_text?: string
  total_duration_seconds?: number
}

interface SegmentRow {
  id: number
  episode_id: number
  character_id: number
  character_name: string
  start_time: number
  end_time: number
  dialogue?: string
  segment_type: string
  dubbing_hint?: string
}

interface ExportOptions {
  includeDialogue?: boolean
  includeHints?: boolean
}

interface ExcelPreviewData {
  characters: string[]
  episodes: {
    number: number
    cells: Record<string, string>
  }[]
}

/**
 * Convert seconds to a human-readable Chinese time string for Excel cells.
 * e.g. 82.5 -> "1分22.5秒", 5.3 -> "5.3秒", 0 -> "0秒"
 */
export function formatTimeForExcel(seconds: number): string {
  if (seconds < 0) seconds = 0
  const mins = Math.floor(seconds / 60)
  const secs = seconds - mins * 60

  // Round to 1 decimal place, drop trailing .0
  const secsStr = Number.isInteger(secs) ? String(secs) : secs.toFixed(1).replace(/\.0$/, '')

  if (mins > 0) {
    return `${mins}分${secsStr.replace(/^0$/, '00')}秒`
  }
  return `${secsStr}秒`
}

/**
 * Format a list of segments into a single cell string with time ranges.
 * OS/monologue segments are prefixed with "V".
 */
export function formatSegmentsForCell(
  segments: SegmentRow[],
  options?: ExportOptions,
): string {
  if (segments.length === 0) return ''

  // Sort by start_time
  const sorted = [...segments].sort((a, b) => a.start_time - b.start_time)

  const lines: string[] = []
  for (const seg of sorted) {
    const prefix = (seg.segment_type === 'os' || seg.segment_type === 'monologue') ? 'V' : ''
    const range = `${prefix}${formatTimeForExcel(seg.start_time)} - ${formatTimeForExcel(seg.end_time)}`
    lines.push(range)

    if (options?.includeDialogue && seg.dialogue) {
      lines.push(seg.dialogue)
    }
    if (options?.includeHints && seg.dubbing_hint) {
      lines.push(`[${seg.dubbing_hint}]`)
    }
  }

  return lines.join('\n')
}

/**
 * Query all segments for a project, joined with character name.
 */
function querySegments(db: Database.Database, projectId: number): SegmentRow[] {
  return db.prepare(`
    SELECT s.*, c.name AS character_name
    FROM segments s
    JOIN characters c ON c.id = s.character_id
    JOIN episodes e ON e.id = s.episode_id
    WHERE e.project_id = ?
    ORDER BY e.episode_number, s.start_time
  `).all(projectId) as SegmentRow[]
}

function queryCharacters(db: Database.Database, projectId: number): CharacterRow[] {
  return db.prepare(
    'SELECT * FROM characters WHERE project_id = ? ORDER BY id',
  ).all(projectId) as CharacterRow[]
}

function queryEpisodes(db: Database.Database, projectId: number): EpisodeRow[] {
  return db.prepare(
    'SELECT * FROM episodes WHERE project_id = ? ORDER BY episode_number',
  ).all(projectId) as EpisodeRow[]
}

/**
 * Generate an Excel workbook in the standard 画本 format.
 * Returns the temp file path where the workbook is saved.
 */
export async function generateExcel(
  db: Database.Database,
  projectId: number,
  options?: ExportOptions,
): Promise<string> {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as { id: number; name: string } | undefined
  if (!project) {
    throw new Error(`Project ${projectId} not found`)
  }

  const characters = queryCharacters(db, projectId)
  const episodes = queryEpisodes(db, projectId)
  const segments = querySegments(db, projectId)

  // Build a lookup: episodeId -> characterId -> segments[]
  const segmentMap = new Map<number, Map<number, SegmentRow[]>>()
  for (const seg of segments) {
    if (!segmentMap.has(seg.episode_id)) {
      segmentMap.set(seg.episode_id, new Map())
    }
    const charMap = segmentMap.get(seg.episode_id)!
    if (!charMap.has(seg.character_id)) {
      charMap.set(seg.character_id, [])
    }
    charMap.get(seg.character_id)!.push(seg)
  }

  const workbook = new ExcelJS.Workbook()
  workbook.creator = '画本自动化'
  workbook.created = new Date()

  const sheet = workbook.addWorksheet('画本', {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 3 }],
  })

  const borderStyle: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFE7E5E4' } },
    left: { style: 'thin', color: { argb: 'FFE7E5E4' } },
    bottom: { style: 'thin', color: { argb: 'FFE7E5E4' } },
    right: { style: 'thin', color: { argb: 'FFE7E5E4' } },
  }

  const yellowFill: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFFF9C4' },
  }

  // Column widths: A=8, B=25, then character columns=18
  sheet.getColumn(1).width = 8
  sheet.getColumn(2).width = 25
  for (let i = 0; i < characters.length; i++) {
    sheet.getColumn(i + 3).width = 18
  }

  // ===== Row 1: Header - "角色" + character names =====
  const headerRow = sheet.getRow(1)
  headerRow.getCell(1).value = '角色'
  headerRow.getCell(2).value = '集数信息'
  for (let i = 0; i < characters.length; i++) {
    const cell = headerRow.getCell(i + 3)
    cell.value = characters[i].alias
      ? `${characters[i].name}(${characters[i].alias})`
      : characters[i].name
  }
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, size: 11 }
    cell.alignment = { vertical: 'middle', horizontal: 'center' }
    cell.border = borderStyle
  })

  // ===== Row 2: Photos =====
  const photoRow = sheet.getRow(2)
  photoRow.height = 80
  photoRow.getCell(1).value = '照片'
  photoRow.getCell(1).font = { bold: true, size: 11 }
  photoRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' }
  photoRow.getCell(1).border = borderStyle
  photoRow.getCell(2).border = borderStyle
  for (let i = 0; i < characters.length; i++) {
    const cell = photoRow.getCell(i + 3)
    cell.value = characters[i].photo_path ? '(有照片)' : ''
    cell.alignment = { vertical: 'middle', horizontal: 'center' }
    cell.border = borderStyle
  }

  // ===== Row 3: CV (voice actor) =====
  const cvRow = sheet.getRow(3)
  cvRow.getCell(1).value = 'CV'
  cvRow.getCell(1).font = { bold: true, size: 11 }
  cvRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' }
  cvRow.getCell(1).border = borderStyle
  cvRow.getCell(2).border = borderStyle
  for (let i = 0; i < characters.length; i++) {
    const cell = cvRow.getCell(i + 3)
    cell.value = characters[i].voice_actor ?? ''
    cell.alignment = { vertical: 'middle', horizontal: 'center' }
    cell.border = borderStyle
  }

  // ===== Row 4+: Episode data =====
  for (let epIdx = 0; epIdx < episodes.length; epIdx++) {
    const ep = episodes[epIdx]
    const rowNum = epIdx + 4
    const row = sheet.getRow(rowNum)

    // Column A: episode number
    const epCell = row.getCell(1)
    epCell.value = `第${ep.episode_number}集`
    epCell.font = { bold: true, size: 10 }
    epCell.alignment = { vertical: 'top', horizontal: 'center' }
    epCell.border = borderStyle

    // Column B: episode summary (script text, duration, etc.)
    const summaryParts: string[] = []
    if (ep.total_duration_seconds) {
      summaryParts.push(`时长: ${formatTimeForExcel(ep.total_duration_seconds)}`)
    }
    if (ep.script_text) {
      const preview = ep.script_text.substring(0, 100)
      summaryParts.push(preview + (ep.script_text.length > 100 ? '...' : ''))
    }
    const summaryCell = row.getCell(2)
    summaryCell.value = summaryParts.join('\n')
    summaryCell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true }
    summaryCell.border = borderStyle

    // Character columns
    const charMap = segmentMap.get(ep.id)
    for (let i = 0; i < characters.length; i++) {
      const cell = row.getCell(i + 3)
      const charSegments = charMap?.get(characters[i].id) ?? []
      const content = formatSegmentsForCell(charSegments, options)
      cell.value = content
      cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true }
      cell.border = borderStyle
      if (content) {
        cell.fill = yellowFill
      }
    }
  }

  // Save to temp file
  const fileName = `${project.name}_画本_${Date.now()}.xlsx`
  const tempPath = path.join(os.tmpdir(), fileName)
  await workbook.xlsx.writeFile(tempPath)

  logInfo(`Generated Excel at: ${tempPath}`, 'excel-generator')
  return tempPath
}

/**
 * Build preview data (same structure as Excel, but as JSON for the frontend).
 */
export function getExcelPreviewData(
  db: Database.Database,
  projectId: number,
): ExcelPreviewData {
  const characters = queryCharacters(db, projectId)
  const episodes = queryEpisodes(db, projectId)
  const segments = querySegments(db, projectId)

  // Build lookup
  const segmentMap = new Map<number, Map<number, SegmentRow[]>>()
  for (const seg of segments) {
    if (!segmentMap.has(seg.episode_id)) {
      segmentMap.set(seg.episode_id, new Map())
    }
    const charMap = segmentMap.get(seg.episode_id)!
    if (!charMap.has(seg.character_id)) {
      charMap.set(seg.character_id, [])
    }
    charMap.get(seg.character_id)!.push(seg)
  }

  return {
    characters: characters.map((c) =>
      c.alias ? `${c.name}(${c.alias})` : c.name,
    ),
    episodes: episodes.map((ep) => {
      const charMap = segmentMap.get(ep.id)
      const cells: Record<string, string> = {}
      for (const char of characters) {
        const displayName = char.alias ? `${char.name}(${char.alias})` : char.name
        const charSegments = charMap?.get(char.id) ?? []
        cells[displayName] = formatSegmentsForCell(charSegments)
      }
      return { number: ep.episode_number, cells }
    }),
  }
}
