import { contextBridge, ipcRenderer } from 'electron'

const electronAPI = {
  project: {
    list: () => ipcRenderer.invoke('project:list'),
    get: (id: number) => ipcRenderer.invoke('project:get', id),
    create: (data: any) => ipcRenderer.invoke('project:create', data),
    update: (id: number, data: any) => ipcRenderer.invoke('project:update', id, data),
    delete: (id: number) => ipcRenderer.invoke('project:delete', id),
  },

  episode: {
    list: (projectId: number) => ipcRenderer.invoke('episode:list', projectId),
    get: (id: number) => ipcRenderer.invoke('episode:get', id),
    create: (data: any) => ipcRenderer.invoke('episode:create', data),
    update: (id: number, data: any) => ipcRenderer.invoke('episode:update', id, data),
    delete: (id: number) => ipcRenderer.invoke('episode:delete', id),
    setVideo: (episodeId: number) => ipcRenderer.invoke('episode:set-video', episodeId),
    setScript: (episodeId: number, text: string) => ipcRenderer.invoke('episode:set-script', episodeId, text),
  },

  character: {
    list: (projectId: number) => ipcRenderer.invoke('character:list', projectId),
    update: (id: number, data: any) => ipcRenderer.invoke('character:update', id, data),
    merge: (sourceId: number, targetId: number) => ipcRenderer.invoke('character:merge', sourceId, targetId),
    delete: (id: number) => ipcRenderer.invoke('character:delete', id),
  },

  segment: {
    list: (episodeId: number) => ipcRenderer.invoke('segment:list', episodeId),
    update: (id: number, data: any) => ipcRenderer.invoke('segment:update', id, data),
    create: (data: any) => ipcRenderer.invoke('segment:create', data),
    delete: (id: number) => ipcRenderer.invoke('segment:delete', id),
  },

  analysis: {
    run: (episodeId: number) => ipcRenderer.invoke('analysis:run', episodeId),
    retry: (episodeId: number) => ipcRenderer.invoke('analysis:retry', episodeId),
  },

  video: {
    getInfo: (filePath: string) => ipcRenderer.invoke('video:get-info', filePath),
    compress: (episodeId: number) => ipcRenderer.invoke('video:compress', episodeId),
  },

  export: {
    generate: (projectId: number, options?: any) => ipcRenderer.invoke('export:generate', projectId, options),
    preview: (projectId: number) => ipcRenderer.invoke('export:preview', projectId),
  },

  settings: {
    get: (key: string) => ipcRenderer.invoke('settings:get', key),
    set: (key: string, value: string) => ipcRenderer.invoke('settings:set', key, value),
    getAll: () => ipcRenderer.invoke('settings:get-all'),
  },

  // 事件监听
  on: (channel: string, callback: (...args: any[]) => void) => {
    const subscription = (_event: any, ...args: any[]) => callback(...args)
    ipcRenderer.on(channel, subscription)
    return subscription
  },
  off: (channel: string, callback: any) => {
    ipcRenderer.removeListener(channel, callback)
  },
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)
