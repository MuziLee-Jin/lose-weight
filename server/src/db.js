import pg from 'pg'
import { getEnv } from './env.js'

const { Pool } = pg

let pool = null

export function getPool() {
  if (pool) return pool
  pool = new Pool({
    connectionString: getEnv('DATABASE_URL'),
    ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false },
  })
  return pool
}

export async function query(text, params) {
  return getPool().query(text, params)
}
