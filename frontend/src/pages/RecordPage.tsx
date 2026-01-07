import { useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { toYmd } from '../lib/date'
import type { DailyRecord } from '../lib/storage'
import { loadRecords, upsertRecord as upsertLocalRecord } from '../lib/storage'
import { clampToOneDecimal } from '../lib/stats'
import { getAuthToken, listRecords, upsertRecord } from '../lib/api'

export default function RecordPage() {
  const location = useLocation()
  const navigate = useNavigate()

  const params = new URLSearchParams(location.search)
  const initialDate = params.get('date') ?? toYmd(new Date())
  const [date, setDate] = useState(initialDate)

  const token = getAuthToken()
  const [remoteExisting, setRemoteExisting] = useState<DailyRecord | null>(null)
  const [remoteError, setRemoteError] = useState<string | null>(null)

  const existing = token ? remoteExisting : loadRecords().find((r) => r.date === date)

  const [weight, setWeight] = useState(existing ? `${existing.weight}` : '')
  const [bodyFat, setBodyFat] = useState(existing?.bodyFat != null ? `${existing.bodyFat}` : '')
  const [exerciseNote, setExerciseNote] = useState(existing?.exerciseNote ?? '')
  const [dietNote, setDietNote] = useState(existing?.dietNote ?? '')

  useEffect(() => {
    if (!token) return
    listRecords(date, date)
      .then((r) => {
        setRemoteError(null)
        const one = r.records[0] ?? null
        setRemoteExisting(one)
        setWeight(one ? `${one.weight}` : '')
        setBodyFat(one?.bodyFat != null ? `${one.bodyFat}` : '')
        setExerciseNote(one?.exerciseNote ?? '')
        setDietNote(one?.dietNote ?? '')
      })
      .catch((e) => setRemoteError(e instanceof Error ? e.message : 'load_failed'))
  }, [date, token])

  function onChangeDate(nextDate: string) {
    setDate(nextDate)
    if (!token) {
      const r = loadRecords().find((x) => x.date === nextDate)
      setWeight(r ? `${r.weight}` : '')
      setBodyFat(r?.bodyFat != null ? `${r.bodyFat}` : '')
      setExerciseNote(r?.exerciseNote ?? '')
      setDietNote(r?.dietNote ?? '')
    }
  }

  async function onSave() {
    const w = Number(weight)
    if (!Number.isFinite(w) || w <= 0) return

    const bfRaw = bodyFat.trim()
    const bf = bfRaw.length ? Number(bfRaw) : undefined
    const next: DailyRecord = {
      date,
      weight: Number(w.toFixed(1)),
      bodyFat: bf != null && Number.isFinite(bf) ? Number(bf.toFixed(1)) : undefined,
      exerciseNote: exerciseNote.trim() || undefined,
      dietNote: dietNote.trim() || undefined,
      updatedAt: Date.now(),
    }
    if (token) {
      await upsertRecord(date, {
        weight: next.weight,
        bodyFat: next.bodyFat,
        exerciseNote: next.exerciseNote,
        dietNote: next.dietNote,
      })
    } else {
      upsertLocalRecord(next)
    }
    navigate('/', { replace: true })
  }

  return (
    <div className="page">
      <div className="page-title">记一笔</div>

      {token && remoteError ? (
        <div className="card">
          <div className="card-label">错误</div>
          <div className="list-empty">{remoteError}</div>
        </div>
      ) : null}

      <div className="form">
        <label className="field">
          <div className="field-label">日期</div>
          <input className="field-input" type="date" value={date} onChange={(e) => onChangeDate(e.target.value)} />
        </label>

        <label className="field">
          <div className="field-label">体重 (kg)</div>
          <input
            className="field-input"
            inputMode="decimal"
            placeholder="例如 70.5"
            value={weight}
            onChange={(e) => setWeight(clampToOneDecimal(e.target.value))}
          />
        </label>

        <label className="field">
          <div className="field-label">体脂率 (%)</div>
          <input
            className="field-input"
            inputMode="decimal"
            placeholder="可选"
            value={bodyFat}
            onChange={(e) => setBodyFat(clampToOneDecimal(e.target.value))}
          />
        </label>

        <label className="field">
          <div className="field-label">运动</div>
          <input
            className="field-input"
            placeholder="可选，简短即可"
            value={exerciseNote}
            onChange={(e) => setExerciseNote(e.target.value)}
          />
        </label>

        <label className="field">
          <div className="field-label">饮食</div>
          <input
            className="field-input"
            placeholder="可选，简短即可"
            value={dietNote}
            onChange={(e) => setDietNote(e.target.value)}
          />
        </label>

        <button className="primary-btn" onClick={onSave}>
          完成
        </button>
      </div>
    </div>
  )
}
