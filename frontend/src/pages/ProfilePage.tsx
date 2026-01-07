import { useEffect, useState } from 'react'
import { clearAllLocalData, loadProfile, saveProfile } from '../lib/storage'
import type { Profile } from '../lib/storage'
import { clampToInt, clampToOneDecimal, formatKg } from '../lib/stats'
import { getAuthToken, getMe, login, patchMe, setAuthToken } from '../lib/api'

export default function ProfilePage() {
  const [me, setMe] = useState<Awaited<ReturnType<typeof getMe>>['user'] | null>(null)
  const [profile, setProfile] = useState<Profile>(() => loadProfile())
  const [height, setHeight] = useState(profile.heightCm != null ? `${profile.heightCm}` : '')
  const [targetWeight, setTargetWeight] = useState(
    profile.targetWeight != null ? `${profile.targetWeight}` : '',
  )
  const [startWeight, setStartWeight] = useState(
    profile.startWeight != null ? `${profile.startWeight}` : '',
  )

  const [loginId, setLoginId] = useState('')
  const [loginName, setLoginName] = useState('')
  const [loginError, setLoginError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const token = getAuthToken()
    if (!token) return
    getMe()
      .then((r) => setMe(r.user))
      .catch(() => {
        setAuthToken(null)
        setMe(null)
      })
  }, [])

  useEffect(() => {
    if (!me) return
    const next: Profile = {
      heightCm: me.heightCm ?? undefined,
      targetWeight: me.targetWeight ?? undefined,
      startWeight: me.startWeight ?? undefined,
    }
    saveProfile(next)
    setProfile(next)
    setHeight(next.heightCm != null ? `${next.heightCm}` : '')
    setTargetWeight(next.targetWeight != null ? `${next.targetWeight}` : '')
    setStartWeight(next.startWeight != null ? `${next.startWeight}` : '')
  }, [me])

  async function onLogin() {
    setLoginError(null)
    const id = loginId.trim()
    if (!id.length) return
    setSaving(true)
    try {
      const r = await login(id, loginName.trim() || undefined)
      setAuthToken(r.token)
      setMe(r.user)
      setLoginId('')
      setLoginName('')
    } catch (e) {
      setLoginError(e instanceof Error ? e.message : 'login_failed')
    } finally {
      setSaving(false)
    }
  }

  function onLogout() {
    setAuthToken(null)
    setMe(null)
  }

  async function onSave() {
    const h = height.trim().length ? Number(height) : undefined
    const t = targetWeight.trim().length ? Number(targetWeight) : undefined
    const s = startWeight.trim().length ? Number(startWeight) : undefined

    const next: Profile = {
      heightCm: h != null && Number.isFinite(h) ? Math.floor(h) : undefined,
      targetWeight: t != null && Number.isFinite(t) ? Number(t.toFixed(1)) : undefined,
      startWeight: s != null && Number.isFinite(s) ? Number(s.toFixed(1)) : undefined,
    }
    setSaving(true)
    try {
      if (getAuthToken()) {
        const r = await patchMe({
          heightCm: next.heightCm ?? null,
          targetWeight: next.targetWeight ?? null,
          startWeight: next.startWeight ?? null,
        })
        setMe(r.user)
      } else {
        saveProfile(next)
        setProfile(next)
      }
    } finally {
      setSaving(false)
    }
  }

  function onResetAll() {
    const ok = window.confirm('确认清空本地数据？')
    if (!ok) return
    clearAllLocalData()
    setProfile({})
    setHeight('')
    setTargetWeight('')
    setStartWeight('')
    setAuthToken(null)
    setMe(null)
  }

  return (
    <div className="page">
      <div className="page-title">我的</div>

      <div className="card">
        <div className="card-label">登录</div>
        {me ? (
          <>
            <div className="list-empty">已登录：{me.loginId}</div>
            <button className="ghost-btn" onClick={onLogout}>
              退出登录
            </button>
          </>
        ) : (
          <>
            <label className="field">
              <div className="field-label">独一无二的 ID</div>
              <input
                className="field-input"
                placeholder="例如 myid_001"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
              />
            </label>
            <label className="field">
              <div className="field-label">昵称（可选）</div>
              <input
                className="field-input"
                placeholder="例如 小王"
                value={loginName}
                onChange={(e) => setLoginName(e.target.value)}
              />
            </label>
            {loginError ? <div className="list-empty">登录失败：{loginError}</div> : null}
            <button className="primary-btn" onClick={onLogin} disabled={saving}>
              登录
            </button>
          </>
        )}
      </div>

      <div className="form">
        <label className="field">
          <div className="field-label">身高 (cm)</div>
          <input
            className="field-input"
            inputMode="numeric"
            placeholder="可选"
            value={height}
            onChange={(e) => setHeight(clampToInt(e.target.value))}
          />
        </label>

        <label className="field">
          <div className="field-label">目标体重 (kg)</div>
          <input
            className="field-input"
            inputMode="decimal"
            placeholder="例如 60.0"
            value={targetWeight}
            onChange={(e) => setTargetWeight(clampToOneDecimal(e.target.value))}
          />
        </label>

        <label className="field">
          <div className="field-label">起始体重 (kg)</div>
          <input
            className="field-input"
            inputMode="decimal"
            placeholder="可选，不填则用第一条记录"
            value={startWeight}
            onChange={(e) => setStartWeight(clampToOneDecimal(e.target.value))}
          />
        </label>

        <button className="primary-btn" onClick={onSave} disabled={saving}>
          保存
        </button>
      </div>

      <div className="card">
        <div className="card-label">当前配置</div>
        <div className="list-empty">身高：{profile.heightCm ?? '--'} cm</div>
        <div className="list-empty">
          目标：{profile.targetWeight != null ? formatKg(profile.targetWeight) : '--'}
        </div>
        <div className="list-empty">
          起始：{profile.startWeight != null ? formatKg(profile.startWeight) : '--'}
        </div>
        <button className="ghost-btn" onClick={onResetAll}>
          清空本地数据
        </button>
      </div>
    </div>
  )
}
