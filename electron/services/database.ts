import Database from 'better-sqlite3'
import { app } from 'electron'
import * as fs from 'fs'
import * as path from 'path'

let db: Database.Database | null = null

function getMigrationsDir(): string {
  // In dev mode, __dirname is electron/ (source); in prod it's the compiled output
  return path.join(__dirname, '..', 'electron', 'migrations')
}

function getDbPath(): string {
  try {
    return path.join(app.getPath('userData'), 'video2script.db')
  } catch {
    // app may not be ready yet (dev/test), fall back to cwd
    return path.join(process.cwd(), 'video2script.db')
  }
}

function runMigrations(database: Database.Database): void {
  // Create migrations tracking table
  database.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `)

  const migrationsDir = getMigrationsDir()

  // Also check the direct path in case of different build setups
  let resolvedDir = migrationsDir
  if (!fs.existsSync(resolvedDir)) {
    resolvedDir = path.join(__dirname, 'migrations')
  }
  if (!fs.existsSync(resolvedDir)) {
    console.warn('[database] Migrations directory not found, skipping migrations')
    return
  }

  const files = fs.readdirSync(resolvedDir)
    .filter((f) => f.endsWith('.sql'))
    .sort()

  const applied = new Set(
    database
      .prepare('SELECT name FROM _migrations')
      .all()
      .map((row: any) => row.name),
  )

  for (const file of files) {
    if (applied.has(file)) continue

    const sql = fs.readFileSync(path.join(resolvedDir, file), 'utf-8')
    console.log(`[database] Running migration: ${file}`)

    database.exec(sql)
    database.prepare('INSERT INTO _migrations (name) VALUES (?)').run(file)

    console.log(`[database] Migration applied: ${file}`)
  }
}

export function initDatabase(): Database.Database {
  if (db) return db

  const dbPath = getDbPath()
  console.log(`[database] Opening database at: ${dbPath}`)

  db = new Database(dbPath)

  // Enable WAL mode and foreign keys
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  // Run migrations
  runMigrations(db)

  console.log('[database] Database initialized successfully')
  return db
}

export function getDatabase(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.')
  }
  return db
}

export { db }
