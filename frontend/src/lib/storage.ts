export type DailyRecord = {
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

export type Profile = {
  heightCm?: number
  targetWeight?: number
  startWeight?: number
}

export type Team = {
  name: string
  inviteCode: string
  startDate: string
  durationDays: number
  createdAt: number
}

const storageKey = 'loseweight.dailyRecords.v1'
const profileKey = 'loseweight.profile.v1'
const teamKey = 'loseweight.team.v1'

export function loadRecords(): DailyRecord[] {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed as DailyRecord[]
  } catch {
    return []
  }
}

export function saveRecords(records: DailyRecord[]) {
  localStorage.setItem(storageKey, JSON.stringify(records))
}

export function upsertRecord(next: DailyRecord) {
  const records = loadRecords()
  const index = records.findIndex((r) => r.date === next.date)
  const merged =
    index >= 0 ? records.map((r, i) => (i === index ? next : r)) : [...records, next]
  merged.sort((a, b) => (a.date < b.date ? -1 : 1))
  saveRecords(merged)
}

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(profileKey)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return {}
    return parsed as Profile
  } catch {
    return {}
  }
}

export function saveProfile(profile: Profile) {
  localStorage.setItem(profileKey, JSON.stringify(profile))
}

export function loadTeam(): Team | null {
  try {
    const raw = localStorage.getItem(teamKey)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return null
    return parsed as Team
  } catch {
    return null
  }
}

export function saveTeam(team: Team) {
  localStorage.setItem(teamKey, JSON.stringify(team))
}

export function clearTeam() {
  localStorage.removeItem(teamKey)
}

export function clearAllLocalData() {
  localStorage.removeItem(storageKey)
  localStorage.removeItem(profileKey)
  localStorage.removeItem(teamKey)
}
