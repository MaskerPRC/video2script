import type {
  Project,
  Episode,
  Character,
  Segment,
  GeminiAnalysisResult,
  IpcResult,
} from './index'

export interface ElectronAPI {
  project: {
    list(): Promise<IpcResult<Project[]>>
    get(id: number): Promise<IpcResult<Project & { episodes: Episode[] }>>
    create(data: { name: string; description?: string; total_episodes?: number }): Promise<IpcResult<Project>>
    update(id: number, data: Partial<Project>): Promise<IpcResult<void>>
    delete(id: number): Promise<IpcResult<void>>
  }

  episode: {
    list(projectId: number): Promise<IpcResult<Episode[]>>
    get(id: number): Promise<IpcResult<Episode>>
    create(data: { project_id: number; episode_number: number }): Promise<IpcResult<Episode>>
    update(id: number, data: Partial<Episode>): Promise<IpcResult<void>>
    delete(id: number): Promise<IpcResult<void>>
    setVideo(episodeId: number): Promise<IpcResult<{ path: string; size: number }>>
    setScript(episodeId: number, scriptText: string): Promise<IpcResult<void>>
  }

  character: {
    list(projectId: number): Promise<IpcResult<Character[]>>
    update(id: number, data: Partial<Character>): Promise<IpcResult<void>>
    merge(sourceId: number, targetId: number): Promise<IpcResult<void>>
    delete(id: number): Promise<IpcResult<void>>
  }

  segment: {
    list(episodeId: number): Promise<IpcResult<Segment[]>>
    update(id: number, data: Partial<Segment>): Promise<IpcResult<void>>
    create(data: Omit<Segment, 'id' | 'created_at' | 'character_name'>): Promise<IpcResult<Segment>>
    delete(id: number): Promise<IpcResult<void>>
  }

  analysis: {
    run(episodeId: number): Promise<IpcResult<GeminiAnalysisResult>>
    retry(episodeId: number): Promise<IpcResult<GeminiAnalysisResult>>
  }

  video: {
    getInfo(filePath: string): Promise<IpcResult<{ size: number; duration?: number }>>
    compress(episodeId: number): Promise<IpcResult<string>>
  }

  export: {
    generate(projectId: number, options?: { includeDialogue?: boolean; includeHints?: boolean }): Promise<IpcResult<string>>
    preview(projectId: number): Promise<IpcResult<any>>
  }

  settings: {
    get(key: string): Promise<IpcResult<string | null>>
    set(key: string, value: string): Promise<IpcResult<void>>
    getAll(): Promise<IpcResult<Record<string, string>>>
  }

  // 事件监听
  on(channel: string, callback: (...args: any[]) => void): void
  off(channel: string, callback: (...args: any[]) => void): void
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
