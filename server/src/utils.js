export function pick(obj, keys) {
  const out = {}
  for (const k of keys) {
    if (obj[k] !== undefined) out[k] = obj[k]
  }
  return out
}

export function isYmd(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s)
}

export function normalizeLoginId(v) {
  const s = String(v ?? '').trim()
  if (s.length < 3 || s.length > 64) return null
  if (!/^[a-zA-Z0-9_-]+$/.test(s)) return null
  return s
}

export function randomInviteCode() {
  const n = Math.floor(100000 + Math.random() * 900000)
  return `${n}`
}

export function clampInt(n, min, max) {
  const x = Math.floor(Number(n))
  if (!Number.isFinite(x)) return null
  return Math.max(min, Math.min(max, x))
}

export function clampNumber(n, min, max, decimals) {
  const x = Number(n)
  if (!Number.isFinite(x)) return null
  const y = Math.max(min, Math.min(max, x))
  const p = 10 ** decimals
  return Math.round(y * p) / p
}

