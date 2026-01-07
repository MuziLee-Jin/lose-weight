import type { DailyRecord } from './storage'
import { toYmd } from './date'

export function getLatestRecord(records: DailyRecord[]) {
  if (records.length === 0) return undefined
  return records[records.length - 1]
}

export function getStreakDays(records: DailyRecord[]) {
  if (records.length === 0) return 0
  const set = new Set(records.map((r) => r.date))
  let streak = 0
  const today = new Date()
  for (let i = 0; i < 3650; i += 1) {
    const d = new Date(today)
    d.setDate(today.getDate() - i)
    const key = toYmd(d)
    if (!set.has(key)) break
    streak += 1
  }
  return streak
}

export function getPeriodStats(records: DailyRecord[], startDate: Date) {
  const startKey = toYmd(startDate)
  const inPeriod = records.filter((r) => r.date >= startKey)
  if (inPeriod.length === 0) return null
  const first = inPeriod[0]!
  const last = inPeriod[inPeriod.length - 1]!
  return {
    startKey,
    count: inPeriod.length,
    firstWeight: first.weight,
    lastWeight: last.weight,
    delta: first.weight - last.weight,
  }
}

export function getTrendLabel(records: DailyRecord[]) {
  const list = records.slice(-7)
  if (list.length < 2) return '数据不足'
  const first = list[0]!.weight
  const last = list[list.length - 1]!.weight
  const delta = first - last
  if (delta > 0.2) return '下降'
  if (delta < -0.2) return '反弹'
  return '停滞'
}

export function formatDeltaKg(value: number) {
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(1)} kg`
}

export function formatKg(value: number) {
  return `${value.toFixed(1)} kg`
}

export function clampToOneDecimal(value: string) {
  const cleaned = value.replace(/[^\d.]/g, '')
  const parts = cleaned.split('.')
  const int = parts[0] ?? ''
  const dec = parts[1] ?? ''
  if (parts.length <= 1) return int
  return `${int}.${dec.slice(0, 1)}`
}

export function clampToInt(value: string) {
  return value.replace(/[^\d]/g, '').slice(0, 4)
}

