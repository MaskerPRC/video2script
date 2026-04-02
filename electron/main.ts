import { app, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { initDatabase } from './services/database'
import { registerProjectHandlers } from './ipc/project'
import { registerEpisodeHandlers } from './ipc/episode'
import { registerCharacterHandlers } from './ipc/character'
import { registerSegmentHandlers } from './ipc/segment'
import { registerSettingsHandlers } from './ipc/settings'
import { registerVideoHandlers } from './ipc/video'
import { registerAnalysisHandlers } from './ipc/analysis'
import { registerExportHandlers } from './ipc/export'

process.env.DIST_ELECTRON = join(__dirname)
process.env.DIST = join(process.env.DIST_ELECTRON, '../dist')
process.env.VITE_PUBLIC = process.env.VITE_DEV_SERVER_URL
  ? join(process.env.DIST_ELECTRON, '../public')
  : process.env.DIST

let mainWindow: BrowserWindow | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1080,
    minHeight: 700,
    title: '画本自动化',
    backgroundColor: '#fcfbf9',
    show: false,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false, // 允许加载本地视频文件
    },
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(join(process.env.DIST!, 'index.html'))
  }
}

// Register IPC handlers before window creation
registerProjectHandlers()
registerEpisodeHandlers()
registerCharacterHandlers()
registerSegmentHandlers()
registerSettingsHandlers()
registerVideoHandlers()
registerAnalysisHandlers()
registerExportHandlers()

app.whenReady().then(() => {
  initDatabase()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// 导出 mainWindow 供 IPC handler 使用
export function getMainWindow() {
  return mainWindow
}
