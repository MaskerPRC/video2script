import { ipcMain, dialog } from 'electron'
import * as fs from 'fs'
import { getDatabase } from '../services/database'
import { generateExcel, getExcelPreviewData } from '../services/excel-generator'
import { logInfo, logError } from '../utils/logger'
import { getMainWindow } from '../main'

interface IpcResult<T = any> {
  success: boolean
  data?: T
  error?: string
}

export function registerExportHandlers(): void {
  ipcMain.handle(
    'export:generate',
    async (
      _event,
      projectId: number,
      options?: { includeDialogue?: boolean; includeHints?: boolean },
    ): Promise<IpcResult> => {
      try {
        const db = getDatabase()
        const tempPath = await generateExcel(db, projectId, options)

        // Get project name for default filename
        const project = db.prepare('SELECT name FROM projects WHERE id = ?').get(projectId) as { name: string } | undefined
        const defaultName = project ? `${project.name}_画本.xlsx` : '画本.xlsx'

        const mainWindow = getMainWindow()
        const result = await dialog.showSaveDialog(mainWindow!, {
          title: '导出画本 Excel',
          defaultPath: defaultName,
          filters: [{ name: 'Excel 文件', extensions: ['xlsx'] }],
        })

        if (result.canceled || !result.filePath) {
          // Clean up temp file
          try { fs.unlinkSync(tempPath) } catch { /* ignore */ }
          return { success: false, error: '导出已取消' }
        }

        // Copy temp file to chosen location
        fs.copyFileSync(tempPath, result.filePath)
        // Clean up temp file
        try { fs.unlinkSync(tempPath) } catch { /* ignore */ }

        logInfo(`Exported Excel to: ${result.filePath}`, 'export')
        return { success: true, data: result.filePath }
      } catch (err: any) {
        logError(err.message, 'export:generate')
        return { success: false, error: err.message }
      }
    },
  )

  ipcMain.handle(
    'export:preview',
    async (_event, projectId: number): Promise<IpcResult> => {
      try {
        const db = getDatabase()
        const data = getExcelPreviewData(db, projectId)

        logInfo(`Generated preview for project ${projectId}`, 'export')
        return { success: true, data }
      } catch (err: any) {
        logError(err.message, 'export:preview')
        return { success: false, error: err.message }
      }
    },
  )
}
