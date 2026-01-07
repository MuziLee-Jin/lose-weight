import 'dotenv/config'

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

