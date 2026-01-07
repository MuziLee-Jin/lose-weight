import { Modal, ProgressBar } from 'antd-mobile'
import { useEffect, useState } from 'react'
import html2canvas from 'html2canvas'
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useNavigate } from 'react-router-dom'
import { startOfMonth, startOfWeek, toYmd } from '../lib/date'
import type { Profile, DailyRecord } from '../lib/storage'
import { loadProfile, loadRecords, loadTeam } from '../lib/storage'
import { getAuthToken, getMe, getTeam, listRecords } from '../lib/api'
import {
  formatDeltaKg,
  formatKg,
  getLatestRecord,
  getPeriodStats,
  getStreakDays,
  getTrendLabel,
} from '../lib/stats'

function dayCountSince(start: Date) {
  const ms = Date.now() - start.getTime()
  return Math.max(1, Math.floor(ms / 86400000) + 1)
}

export default function DashboardPage() {
  const navigate = useNavigate()

  const token = getAuthToken()
  const [remoteRecords, setRemoteRecords] = useState<DailyRecord[] | null>(null)
  const [remoteProfile, setRemoteProfile] = useState<Profile | null>(null)
  const [remoteTeamName, setRemoteTeamName] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return
    Promise.all([listRecords(), getMe(), getTeam()])
      .then(([rs, me, team]) => {
        setRemoteRecords(rs.records)
        setRemoteProfile({
          heightCm: me.user.heightCm ?? undefined,
          targetWeight: me.user.targetWeight ?? undefined,
          startWeight: me.user.startWeight ?? undefined,
        })
        setRemoteTeamName(team.team?.name ?? null)
      })
      .catch(() => {
        setRemoteRecords(null)
        setRemoteProfile(null)
        setRemoteTeamName(null)
      })
  }, [token])

  const records = token && remoteRecords ? remoteRecords : loadRecords()
  const profile = token && remoteProfile ? remoteProfile : loadProfile()
  const team = token ? (remoteTeamName ? { name: remoteTeamName } : null) : loadTeam()

  const todayKey = toYmd(new Date())
  const today = records.find((r) => r.date === todayKey)
  const latest = getLatestRecord(records)

  const startWeight = profile.startWeight ?? records[0]?.weight
  const current = latest?.weight
  const target = profile.targetWeight

  const totalLost =
    startWeight != null && current != null ? Number((startWeight - current).toFixed(1)) : undefined
  const distanceToTarget =
    target != null && current != null ? Number((current - target).toFixed(1)) : undefined

  const goalTotal =
    startWeight != null && target != null ? Number((startWeight - target).toFixed(1)) : undefined
  const progressPct =
    goalTotal != null && current != null && startWeight != null && goalTotal !== 0
      ? Math.max(0, Math.min(100, ((startWeight - current) / goalTotal) * 100))
      : undefined

  const weekStart = startOfWeek(new Date())
  const monthStart = startOfMonth(new Date())
  const weekStats = getPeriodStats(records, weekStart)
  const monthStats = getPeriodStats(records, monthStart)

  const weekDays = dayCountSince(weekStart)
  const monthDays = dayCountSince(monthStart)
  const weekPerDay =
    weekStats ? Number((weekStats.delta / weekDays).toFixed(2)) : undefined
  const monthPerDay =
    monthStats ? Number((monthStats.delta / monthDays).toFixed(2)) : undefined

  const trendLabel = getTrendLabel(records)
  const trendData = records.slice(-7).map((r) => ({ date: r.date.slice(5), weight: r.weight }))

  const streakDays = getStreakDays(records)

  const [shareOpen, setShareOpen] = useState(false)
  const [shareImg, setShareImg] = useState<string | null>(null)
  const [shareMode, setShareMode] = useState<'day' | 'week' | 'month'>('day')

  const shareTitle =
    shareMode === 'day' ? '今日减肥卡片' : shareMode === 'week' ? '本周减肥卡片' : '本月减肥卡片'
  const shareDelta =
    shareMode === 'day'
      ? totalLost
      : shareMode === 'week'
        ? weekStats?.delta
        : monthStats?.delta
  const shareDeltaLabel = shareMode === 'day' ? '累计减重' : shareMode === 'week' ? '本周变化' : '本月变化'
  const shareWeight =
    shareMode === 'day'
      ? today?.weight ?? current
      : shareMode === 'week'
        ? weekStats?.lastWeight ?? current
        : monthStats?.lastWeight ?? current

  async function onGenerateCard(mode: 'day' | 'week' | 'month') {
    setShareMode(mode)
    setShareImg(null)
    setShareOpen(true)
    await new Promise((r) => setTimeout(r, 0))
    const el = document.getElementById('share-card')
    if (!el) return
    const canvas = await html2canvas(el, {
      backgroundColor: '#ffffff',
      scale: Math.min(2, window.devicePixelRatio || 1),
      useCORS: true,
    })
    setShareImg(canvas.toDataURL('image/png'))
  }

  return (
    <div className="page">
      <div className="hero">
        <div className="hero-title">今日</div>
        <div className="hero-weight">
          {today?.weight != null ? `${today.weight.toFixed(1)} kg` : '未记录'}
        </div>
        <div className="hero-sub">{today?.weight != null ? '已打卡' : '1 步完成记录'}</div>
        <button className="primary-btn" onClick={() => navigate(`/record?date=${todayKey}`)}>
          记一笔
        </button>
        <div className="btn-row">
          <button className="ghost-btn" onClick={() => onGenerateCard('day')} disabled={records.length === 0}>
            今日卡片
          </button>
          <button className="ghost-btn" onClick={() => onGenerateCard('week')} disabled={!weekStats}>
            本周卡片
          </button>
          <button className="ghost-btn" onClick={() => onGenerateCard('month')} disabled={!monthStats}>
            本月卡片
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-label">目标进度</div>
        <div className="progress-meta">
          <div className="progress-meta-row">
            <div className="progress-meta-label">起始</div>
            <div className="progress-meta-value">{startWeight != null ? formatKg(startWeight) : '--'}</div>
          </div>
          <div className="progress-meta-row">
            <div className="progress-meta-label">当前</div>
            <div className="progress-meta-value">{current != null ? formatKg(current) : '--'}</div>
          </div>
          <div className="progress-meta-row">
            <div className="progress-meta-label">目标</div>
            <div className="progress-meta-value">{target != null ? formatKg(target) : '--'}</div>
          </div>
        </div>
        <div className="progress-bar-wrap">
          <ProgressBar percent={progressPct ?? 0} />
        </div>
        <div className="progress-foot">
          <div className="progress-foot-left">
            {totalLost == null ? '--' : `已减 ${formatKg(totalLost)}`}
          </div>
          <div className="progress-foot-right">
            {distanceToTarget == null
              ? '在「我的」里设置目标体重'
              : distanceToTarget <= 0
                ? '已达成目标'
                : `还差 ${formatKg(distanceToTarget)}`}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-label">本周 / 本月</div>
        <div className="period-grid">
          <div className="period-item">
            <div className="period-title">本周变化</div>
            <div className="period-value">{weekStats ? formatDeltaKg(weekStats.delta) : '--'}</div>
            <div className="period-sub">
              {weekStats ? `≈ ${weekPerDay ?? 0} kg/天 · ${weekStats.count} 次记录` : `从 ${toYmd(weekStart)} 开始`}
            </div>
          </div>
          <div className="period-item">
            <div className="period-title">本月变化</div>
            <div className="period-value">{monthStats ? formatDeltaKg(monthStats.delta) : '--'}</div>
            <div className="period-sub">
              {monthStats ? `≈ ${monthPerDay ?? 0} kg/天 · ${monthStats.count} 次记录` : `从 ${toYmd(monthStart)} 开始`}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-label">最近 7 天趋势</div>
        <div className="card-value">{trendLabel}</div>
        <div className="chart-wrap">
          {trendData.length <= 1 ? (
            <div className="list-empty">记录 ≥ 2 天后显示趋势</div>
          ) : (
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={trendData} margin={{ top: 10, right: 10, bottom: 0, left: -10 }}>
                <XAxis dataKey="date" tickLine={false} axisLine={false} />
                <YAxis
                  dataKey="weight"
                  tickLine={false}
                  axisLine={false}
                  width={40}
                  domain={['dataMin - 1', 'dataMax + 1']}
                />
                <Tooltip />
                <Line type="monotone" dataKey="weight" stroke="#2f54eb" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

        <div className="cards">
        <div className="card">
          <div className="card-label">累计减重</div>
          <div className="card-value">{totalLost == null ? '--' : formatDeltaKg(totalLost)}</div>
        </div>
        <div className="card">
          <div className="card-label">连续打卡</div>
          <div className="card-value">{streakDays} 天</div>
        </div>
        <div className="card">
          <div className="card-label">最近体重</div>
          <div className="card-value">{latest?.weight != null ? formatKg(latest.weight) : '--'}</div>
        </div>
        <div className="card">
          <div className="card-label">我的小队</div>
          <div className="card-value">{team ? team.name : '--'}</div>
        </div>
      </div>

      <div className="share-card-hidden">
        <div id="share-card" className="share-card">
          <div className="share-title">{shareTitle}</div>
          <div className="share-weight">{shareWeight != null ? formatKg(shareWeight) : '--'}</div>
          <div className="share-metrics">
            <div className="share-metric">
              <div className="share-metric-label">{shareDeltaLabel}</div>
              <div className="share-metric-value">
                {shareDelta == null ? '--' : formatDeltaKg(shareDelta)}
              </div>
            </div>
            <div className="share-metric">
              <div className="share-metric-label">连续打卡</div>
              <div className="share-metric-value">{streakDays} 天</div>
            </div>
          </div>
          <div className="share-foot">保持克制，长期主义</div>
        </div>
      </div>

      <Modal
        visible={shareOpen}
        title="长按保存图片"
        content={
          shareImg ? <img className="share-img" src={shareImg} alt="share" /> : <div className="list-empty">生成中…</div>
        }
        closeOnMaskClick
        onClose={() => setShareOpen(false)}
      />

      <div className="list">
        <div className="list-title">最近记录</div>
        {records.length === 0 ? (
          <div className="list-empty">还没有数据，先记一笔吧</div>
        ) : (
          [...records]
            .slice(-7)
            .reverse()
            .map((r) => (
              <button key={r.date} className="list-item" onClick={() => navigate(`/record?date=${r.date}`)}>
                <div className="list-item-left">
                  <div className="list-item-date">{r.date}</div>
                  <div className="list-item-note">{r.exerciseNote || r.dietNote ? '有备注' : '无备注'}</div>
                </div>
                <div className="list-item-right">{formatKg(r.weight)}</div>
              </button>
            ))
        )}
      </div>
    </div>
  )
}
