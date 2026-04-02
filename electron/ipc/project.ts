import { ipcMain } from 'electron'
import { getDatabase } from '../services/database'
import { logInfo, logError } from '../utils/logger'

interface IpcResult<T = any> {
  success: boolean
  data?: T
  error?: string
}

export function registerProjectHandlers(): void {
  ipcMain.handle('project:list', async (): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const projects = db.prepare(`
        SELECT
          p.*,
          COUNT(e.id) AS episode_count,
          SUM(CASE WHEN e.status = 'done' THEN 1 ELSE 0 END) AS completed_count
        FROM projects p
        LEFT JOIN episodes e ON e.project_id = p.id
        GROUP BY p.id
        ORDER BY p.updated_at DESC
      `).all()

      logInfo(`Listed ${projects.length} projects`, 'project')
      return { success: true, data: projects }
    } catch (err: any) {
      logError(err.message, 'project:list')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('project:get', async (_event, id: number): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id)
      if (!project) {
        return { success: false, error: `Project ${id} not found` }
      }

      const episodes = db.prepare(
        'SELECT * FROM episodes WHERE project_id = ? ORDER BY episode_number',
      ).all(id)

      return { success: true, data: { ...project as any, episodes } }
    } catch (err: any) {
      logError(err.message, 'project:get')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('project:create', async (_event, data: { name: string; description?: string; total_episodes?: number }): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const result = db.prepare(
        'INSERT INTO projects (name, description, total_episodes) VALUES (?, ?, ?)',
      ).run(data.name, data.description ?? null, data.total_episodes ?? null)

      const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid)

      logInfo(`Created project: ${data.name}`, 'project')
      return { success: true, data: project }
    } catch (err: any) {
      logError(err.message, 'project:create')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('project:update', async (_event, id: number, data: { name?: string; description?: string; total_episodes?: number }): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      const fields: string[] = []
      const values: any[] = []

      if (data.name !== undefined) { fields.push('name = ?'); values.push(data.name) }
      if (data.description !== undefined) { fields.push('description = ?'); values.push(data.description) }
      if (data.total_episodes !== undefined) { fields.push('total_episodes = ?'); values.push(data.total_episodes) }

      if (fields.length === 0) {
        return { success: false, error: 'No fields to update' }
      }

      fields.push("updated_at = CURRENT_TIMESTAMP")
      values.push(id)

      db.prepare(`UPDATE projects SET ${fields.join(', ')} WHERE id = ?`).run(...values)

      const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id)
      logInfo(`Updated project ${id}`, 'project')
      return { success: true, data: project }
    } catch (err: any) {
      logError(err.message, 'project:update')
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('project:delete', async (_event, id: number): Promise<IpcResult> => {
    try {
      const db = getDatabase()
      db.prepare('DELETE FROM projects WHERE id = ?').run(id)
      logInfo(`Deleted project ${id}`, 'project')
      return { success: true, data: { id } }
    } catch (err: any) {
      logError(err.message, 'project:delete')
      return { success: false, error: err.message }
    }
  })
}
