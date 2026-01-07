import pg from 'pg'
import { getEnv } from './env.js'

const { Pool } = pg

export const pool = new Pool({
  connectionString: getEnv('DATABASE_URL'),
  ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false },
})

export async function query(text, params) {
  return pool.query(text, params)
}

