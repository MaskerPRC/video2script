// ========== 数据库实体类型 ==========

export interface Project {
  id: number
  name: string
  description?: string
  total_episodes?: number
  created_at: string
  updated_at: string
  // 计算字段
  episode_count?: number
  done_count?: number
}

export interface Episode {
  id: number
  project_id: number
  episode_number: number
  video_path?: string
  script_text?: string
  status: EpisodeStatus
  compressed_video_path?: string
  gemini_file_uri?: string
  raw_result?: string
  total_duration_seconds?: number
  cost_input_tokens?: number
  cost_output_tokens?: number
  error_message?: string
  created_at: string
  updated_at: string
}

export type EpisodeStatus =
  | 'pending'
  | 'compressing'
  | 'uploading'
  | 'analyzing'
  | 'done'
  | 'error'

export interface Character {
  id: number
  project_id: number
  name: string
  alias?: string
  photo_path?: string
  voice_actor?: string
  created_at: string
}

export interface Segment {
  id: number
  episode_id: number
  character_id: number
  character_name?: string // JOIN 字段
  start_time: number
  end_time: number
  dialogue?: string
  segment_type: SegmentType
  dubbing_hint?: string
  created_at: string
}

export type SegmentType =
  | 'dialogue'
  | 'scream'
  | 'gasp'
  | 'os'
  | 'monologue'
  | 'struggle'
  | 'sfx'

// ========== API / Gemini 响应类型 ==========

export interface GeminiAnalysisResult {
  characters: {
    name: string
    alias?: string
  }[]
  segments: {
    character: string
    start_time: number
    end_time: number
    dialogue?: string
    type: string
    dubbing_hint?: string
  }[]
}

// ========== UI 类型 ==========

export interface LogEntry {
  id: string
  timestamp: string
  level: 'debug' | 'info' | 'warn' | 'error'
  message: string
  context?: string
}

// ========== IPC 结果封装 ==========

export type IpcResult<T> =
  | { success: true; data: T }
  | { success: false; error: string }
