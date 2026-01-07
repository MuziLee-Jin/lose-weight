import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { query } from './db.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

export async function ensureSchema() {
  const sqlPath = join(__dirname, '..', 'sql', 'schema.sql')
  const sql = await readFile(sqlPath, 'utf-8')
  await query(sql)
}

