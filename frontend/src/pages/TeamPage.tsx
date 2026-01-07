import { useEffect, useMemo, useState } from 'react'
import { toYmd } from '../lib/date'
import { clampToInt, clampToOneDecimal, formatDeltaKg, formatKg } from '../lib/stats'
import {
  createTeam,
  getAuthToken,
  getLeaderboard,
  getTeam,
  joinTeam,
  leaveTeam,
  type ApiLeaderboardItem,
  type ApiTeam,
} from '../lib/api'

export default function TeamPage() {
  const token = getAuthToken()
  const [team, setTeam] = useState<ApiTeam | null>(null)
  const [leaderboard, setLeaderboard] = useState<ApiLeaderboardItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [createName, setCreateName] = useState('30 天打卡')
  const [createDays, setCreateDays] = useState('30')
  const [createInitialWeight, setCreateInitialWeight] = useState('')

  const [joinCode, setJoinCode] = useState('')
  const [joinInitialWeight, setJoinInitialWeight] = useState('')

  const inviteCode = team?.invite_code ?? ''

  const leaderboardTop = useMemo(() => leaderboard.slice(0, 20), [leaderboard])

  useEffect(() => {
    if (!token) return
    setLoading(true)
    setError(null)
    Promise.all([getTeam(), getLeaderboard()])
      .then(([t, lb]) => {
        setTeam(t.team)
        setLeaderboard(lb.leaderboard)
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'load_failed'))
      .finally(() => setLoading(false))
  }, [token])

  async function onCreate() {
    setError(null)
    const days = Number(createDays)
    if (!Number.isFinite(days) || days <= 0) return
    const initialWeight = createInitialWeight.trim().length ? Number(createInitialWeight) : undefined
    setLoading(true)
    try {
      const r = await createTeam({
        name: createName.trim() || '30 天打卡',
        startDate: toYmd(new Date()),
        durationDays: Math.min(365, Math.max(1, Math.floor(days))),
        initialWeight: initialWeight != null && Number.isFinite(initialWeight) ? Number(initialWeight.toFixed(1)) : undefined,
      })
      setTeam(r.team)
      const lb = await getLeaderboard()
      setLeaderboard(lb.leaderboard)
      setJoinCode('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'create_failed')
    } finally {
      setLoading(false)
    }
  }

  async function onJoin() {
    setError(null)
    const code = joinCode.trim()
    if (!/^\d{4,10}$/.test(code)) return
    const initialWeight = joinInitialWeight.trim().length ? Number(joinInitialWeight) : undefined
    setLoading(true)
    try {
      const r = await joinTeam({
        inviteCode: code,
        initialWeight: initialWeight != null && Number.isFinite(initialWeight) ? Number(initialWeight.toFixed(1)) : undefined,
      })
      setTeam(r.team)
      const lb = await getLeaderboard()
      setLeaderboard(lb.leaderboard)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'join_failed')
    } finally {
      setLoading(false)
    }
  }

  async function onLeave() {
    setError(null)
    setLoading(true)
    try {
      await leaveTeam()
      setTeam(null)
      setLeaderboard([])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'leave_failed')
    } finally {
      setLoading(false)
    }
  }

  if (!token) {
    return (
      <div className="page">
        <div className="page-title">小队</div>
        <div className="card">
          <div className="card-label">提示</div>
          <div className="list-empty">先去「我的」登录，才能创建/加入小队与查看排行榜</div>
        </div>
      </div>
    )
  }

  if (team) {
    return (
      <div className="page">
        <div className="page-title">小队</div>

        <div className="card">
          <div className="card-label">我的小队</div>
          <div className="card-value">{team.name}</div>
          <div className="list-empty">邀请码：{inviteCode}</div>
          <div className="list-empty">周期：{team.duration_days} 天</div>
          <button className="ghost-btn" onClick={onLeave} disabled={loading}>
            退出小队
          </button>
        </div>

        <div className="card">
          <div className="card-label">排行榜</div>
          {loading ? <div className="list-empty">加载中…</div> : null}
          {error ? <div className="list-empty">错误：{error}</div> : null}
          {leaderboardTop.length === 0 && !loading ? (
            <div className="list-empty">暂无榜单数据</div>
          ) : (
            leaderboardTop.map((x, idx) => (
              <div key={x.userId} className="list-item">
                <div className="list-item-left">
                  <div className="list-item-date">
                    #{idx + 1} {x.username ?? '匿名'}
                  </div>
                  <div className="list-item-note">
                    初始 {x.initialWeight != null ? formatKg(x.initialWeight) : '--'} · 当前{' '}
                    {x.latestWeight != null ? formatKg(x.latestWeight) : '--'}
                  </div>
                </div>
                <div className="list-item-right">{x.delta != null ? formatDeltaKg(x.delta) : '--'}</div>
              </div>
            ))
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-title">小队</div>

      {error ? (
        <div className="card">
          <div className="card-label">错误</div>
          <div className="list-empty">{error}</div>
        </div>
      ) : null}

      <div className="form">
        <div className="card-label">创建小队</div>
        <label className="field">
          <div className="field-label">名称</div>
          <input
            className="field-input"
            placeholder="例如：30 天打卡"
            value={createName}
            onChange={(e) => setCreateName(e.target.value)}
          />
        </label>
        <label className="field">
          <div className="field-label">周期 (天)</div>
          <input
            className="field-input"
            inputMode="numeric"
            value={createDays}
            onChange={(e) => setCreateDays(clampToInt(e.target.value))}
          />
        </label>
        <label className="field">
          <div className="field-label">入队初始体重 (kg，可选)</div>
          <input
            className="field-input"
            inputMode="decimal"
            placeholder="不填则用最近一次体重"
            value={createInitialWeight}
            onChange={(e) => setCreateInitialWeight(clampToOneDecimal(e.target.value))}
          />
        </label>
        <button className="primary-btn" onClick={onCreate} disabled={loading}>
          创建
        </button>
      </div>

      <div className="form">
        <div className="card-label">加入小队</div>
        <label className="field">
          <div className="field-label">邀请码</div>
          <input
            className="field-input"
            inputMode="numeric"
            placeholder="例如 123456"
            value={joinCode}
            onChange={(e) => setJoinCode(clampToInt(e.target.value))}
          />
        </label>
        <label className="field">
          <div className="field-label">入队初始体重 (kg，可选)</div>
          <input
            className="field-input"
            inputMode="decimal"
            placeholder="不填则用最近一次体重"
            value={joinInitialWeight}
            onChange={(e) => setJoinInitialWeight(clampToOneDecimal(e.target.value))}
          />
        </label>
        <button className="primary-btn" onClick={onJoin} disabled={loading}>
          加入
        </button>
      </div>
    </div>
  )
}
