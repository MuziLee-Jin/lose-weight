export type ApiUser = {
  id: string
  loginId: string
  username: string | null
  heightCm: number | null
  targetWeight: number | null
  startWeight: number | null
  currentTeamId: string | null
  createdAt: number | null
}

export type ApiDailyRecord = {
  date: string
  weight: number
  bodyFat?: number
  waist?: number
  hip?: number
  leg?: number
  exerciseNote?: string
  dietNote?: string
  updatedAt: number
}

export type ApiTeam = {
  id: string
  name: string
  invite_code: string
  start_date: string
  duration_days: number
  created_by: string
  created_at: string
}

export type ApiLeaderboardItem = {
  userId: string
  username: string | null
  initialWeight: number | null
  latestWeight: number | null
  latestDate: string | null
  delta: number | null
  pct: number | null
}

const tokenKey = 'loseweight.authToken.v1'

export function getAuthToken() {
  try {
    return localStorage.getItem(tokenKey)
  } catch {
    return null
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (!token) localStorage.removeItem(tokenKey)
    else localStorage.setItem(tokenKey, token)
  } catch {
    void 0
  }
}

async function requestJson<T>(path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers)
  headers.set('content-type', 'application/json')
  const token = getAuthToken()
  if (token) headers.set('authorization', `Bearer ${token}`)

  const res = await fetch(path, {
    ...init,
    headers,
  })
  const text = await res.text()
  const data = text ? (JSON.parse(text) as unknown) : null

  if (!res.ok) {
    const err = typeof data === 'object' && data && 'error' in data ? String(data.error) : `http_${res.status}`
    throw new Error(err)
  }
  return data as T
}

export async function login(loginId: string, username?: string) {
  return requestJson<{ token: string; user: ApiUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ loginId, username }),
  })
}

export async function getMe() {
  return requestJson<{ user: ApiUser }>('/api/me')
}

export async function patchMe(patch: Partial<Pick<ApiUser, 'username' | 'heightCm' | 'targetWeight' | 'startWeight'>>) {
  return requestJson<{ user: ApiUser }>('/api/me', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

export async function listRecords(from?: string, to?: string) {
  const qs = new URLSearchParams()
  if (from) qs.set('from', from)
  if (to) qs.set('to', to)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return requestJson<{ records: ApiDailyRecord[] }>(`/api/records${suffix}`)
}

export async function upsertRecord(date: string, record: Pick<ApiDailyRecord, 'weight' | 'bodyFat' | 'exerciseNote' | 'dietNote'>) {
  return requestJson<{ record: ApiDailyRecord }>(`/api/records/${encodeURIComponent(date)}`, {
    method: 'PUT',
    body: JSON.stringify(record),
  })
}

export async function deleteRecord(date: string) {
  return requestJson<{ ok: true }>(`/api/records/${encodeURIComponent(date)}`, { method: 'DELETE' })
}

export async function getTeam() {
  return requestJson<{ team: ApiTeam | null }>('/api/team')
}

export async function createTeam(payload: { name: string; startDate: string; durationDays: number; initialWeight?: number }) {
  return requestJson<{ team: ApiTeam }>('/api/team/create', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function joinTeam(payload: { inviteCode: string; initialWeight?: number }) {
  return requestJson<{ team: ApiTeam }>('/api/team/join', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function leaveTeam() {
  return requestJson<{ ok: true }>('/api/team/leave', { method: 'POST' })
}

export async function patchTeamMe(payload: { initialWeight: number }) {
  return requestJson<{ ok: true }>('/api/team/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function getLeaderboard() {
  return requestJson<{ teamId: string | null; leaderboard: ApiLeaderboardItem[] }>('/api/team/leaderboard')
}
