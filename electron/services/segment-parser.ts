import type Database from 'better-sqlite3'
import type { GeminiAnalysisResult, SegmentType } from '../../src/types'

const VALID_SEGMENT_TYPES: SegmentType[] = [
  'dialogue', 'scream', 'gasp', 'os', 'monologue', 'struggle', 'sfx',
]

export function parseGeminiResponse(rawText: string): GeminiAnalysisResult {
  // Extract JSON from possible markdown code block
  let jsonStr = rawText.trim()

  // Handle ```json ... ``` wrapper
  const codeBlockMatch = jsonStr.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/)
  if (codeBlockMatch) {
    jsonStr = codeBlockMatch[1].trim()
  }

  let parsed: any
  try {
    parsed = JSON.parse(jsonStr)
  } catch (e) {
    throw new Error(`Failed to parse Gemini response as JSON: ${(e as Error).message}`)
  }

  // Validate top-level structure
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Gemini response is not a valid object')
  }

  // Validate and normalize characters
  const characters: GeminiAnalysisResult['characters'] = []
  if (Array.isArray(parsed.characters)) {
    for (const char of parsed.characters) {
      if (char && typeof char.name === 'string' && char.name.trim()) {
        characters.push({
          name: char.name.trim(),
          alias: typeof char.alias === 'string' ? char.alias.trim() || undefined : undefined,
        })
      }
    }
  }

  // Validate and normalize segments
  const segments: GeminiAnalysisResult['segments'] = []
  if (Array.isArray(parsed.segments)) {
    for (const seg of parsed.segments) {
      if (!seg || typeof seg !== 'object') continue

      const character = typeof seg.character === 'string' ? seg.character.trim() : ''
      if (!character) continue

      const startTime = parseFloat(seg.start_time)
      const endTime = parseFloat(seg.end_time)

      // Skip segments with invalid times
      if (isNaN(startTime) || isNaN(endTime) || startTime < 0 || endTime < 0) continue
      // Ensure end_time > start_time
      if (endTime <= startTime) continue

      // Normalize type
      let type: string = typeof seg.type === 'string' ? seg.type.trim().toLowerCase() : 'dialogue'
      if (!VALID_SEGMENT_TYPES.includes(type as SegmentType)) {
        type = 'dialogue' // default to dialogue for unrecognized types
      }

      segments.push({
        character,
        start_time: Math.round(startTime * 10) / 10,
        end_time: Math.round(endTime * 10) / 10,
        dialogue: typeof seg.dialogue === 'string' ? seg.dialogue : undefined,
        type,
        dubbing_hint: typeof seg.dubbing_hint === 'string' ? seg.dubbing_hint : undefined,
      })
    }
  }

  // Sort segments by start_time
  segments.sort((a, b) => a.start_time - b.start_time)

  return { characters, segments }
}

export function saveAnalysisResult(
  db: Database.Database,
  episodeId: number,
  projectId: number,
  result: GeminiAnalysisResult,
): void {
  const transaction = db.transaction(() => {
    // Clear existing segments for this episode (in case of retry)
    db.prepare('DELETE FROM segments WHERE episode_id = ?').run(episodeId)

    // Build a map of character name -> character id
    const characterMap = new Map<string, number>()

    for (const char of result.characters) {
      // Check if character already exists in project
      const existing = db.prepare(
        'SELECT id FROM characters WHERE project_id = ? AND name = ?',
      ).get(projectId, char.name) as { id: number } | undefined

      if (existing) {
        characterMap.set(char.name, existing.id)

        // Update alias if provided and not already set
        if (char.alias) {
          db.prepare(
            'UPDATE characters SET alias = COALESCE(alias, ?) WHERE id = ?',
          ).run(char.alias, existing.id)
        }
      } else {
        // Create new character
        const insertResult = db.prepare(
          'INSERT INTO characters (project_id, name, alias) VALUES (?, ?, ?)',
        ).run(projectId, char.name, char.alias ?? null)

        characterMap.set(char.name, Number(insertResult.lastInsertRowid))
      }
    }

    // Insert segments
    const insertSegment = db.prepare(`
      INSERT INTO segments (episode_id, character_id, start_time, end_time, dialogue, segment_type, dubbing_hint)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)

    for (const seg of result.segments) {
      let characterId = characterMap.get(seg.character)

      if (!characterId) {
        // Character referenced in segment but not in characters list; create it
        const insertResult = db.prepare(
          'INSERT INTO characters (project_id, name) VALUES (?, ?)',
        ).run(projectId, seg.character)

        characterId = Number(insertResult.lastInsertRowid)
        characterMap.set(seg.character, characterId)
      }

      insertSegment.run(
        episodeId,
        characterId,
        seg.start_time,
        seg.end_time,
        seg.dialogue ?? null,
        seg.type,
        seg.dubbing_hint ?? null,
      )
    }
  })

  transaction()
}
