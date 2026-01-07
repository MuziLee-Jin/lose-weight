import dotenv from 'dotenv'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const serverEnvPath = join(__dirname, '..', '.env')

if (existsSync(serverEnvPath)) dotenv.config({ path: serverEnvPath, quiet: true })
else dotenv.config({ quiet: true })

export function getEnv(name, fallback) {
  const v = process.env[name]
  if (v == null || v === '') {
    if (fallback !== undefined) return fallback
    throw new Error(`Missing env var: ${name}`)
  }
  return v
}

export function getEnvInt(name, fallback) {
  const v = process.env[name]
  if (v == null || v === '') {
    if (fallback !== undefined) return fallback
    throw new Error(`Missing env var: ${name}`)
  }
  const n = Number(v)
  if (!Number.isFinite(n)) throw new Error(`Invalid int env var: ${name}`)
  return Math.floor(n)
}
