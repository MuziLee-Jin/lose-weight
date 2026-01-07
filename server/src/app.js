import express from 'express'
import cors from 'cors'
import { authMiddleware, signToken } from './auth.js'
import { getPool, query } from './db.js'
import { ensureSchema } from './schema.js'
import { clampInt, clampNumber, isYmd, normalizeLoginId, pick, randomInviteCode } from './utils.js'

function ok(res, data) {
  res.json(data)
}

function badRequest(res, message) {
  res.status(400).json({ error: message })
}

function requireUserId(req) {
  const userId = req.user?.userId
  return typeof userId === 'string' ? userId : null
}

function mapUserRow(row) {
  return {
    id: row.id,
    loginId: row.login_id,
    username: row.username ?? null,
    heightCm: row.height_cm ?? null,
    targetWeight: row.target_weight != null ? Number(row.target_weight) : null,
    startWeight: row.start_weight != null ? Number(row.start_weight) : null,
    currentTeamId: row.current_team_id ?? null,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : null,
  }
}

function mapRecordRow(row) {
  return {
    date: row.record_date,
    weight: Number(row.weight),
    bodyFat: row.body_fat != null ? Number(row.body_fat) : undefined,
    waist: row.waist != null ? Number(row.waist) : undefined,
    hip: row.hip != null ? Number(row.hip) : undefined,
    leg: row.leg != null ? Number(row.leg) : undefined,
    exerciseNote: row.exercise_note ?? undefined,
    dietNote: row.diet_note ?? undefined,
    updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
  }
}

async function getUserById(userId) {
  const r = await query('select * from users where id = $1', [userId])
  return r.rows[0] ?? null
}

async function getLatestWeightForUser(userId) {
  const r = await query(
    'select weight from daily_records where user_id = $1 order by record_date desc limit 1',
    [userId],
  )
  const row = r.rows[0]
  return row ? Number(row.weight) : null
}

async function insertTeamWithUniqueInviteCode(client, payload) {
  for (let i = 0; i < 5; i += 1) {
    const inviteCode = randomInviteCode()
    try {
      const created = await client.query(
        'insert into teams (name, invite_code, start_date, duration_days, created_by) values ($1, $2, $3, $4, $5) returning *',
        [payload.name, inviteCode, payload.startDate, payload.durationDays, payload.createdBy],
      )
      return created.rows[0]
    } catch (e) {
      if (e?.code === '23505') continue
      throw e
    }
  }
  throw new Error('failed to generate invite code')
}

let schemaReadyPromise = null

export function ensureSchemaReady() {
  if (!schemaReadyPromise) schemaReadyPromise = ensureSchema()
  return schemaReadyPromise
}

export function createApp() {
  const app = express()
  app.use(express.json({ limit: '256kb' }))
  app.use(cors({ origin: process.env.CORS_ORIGIN ?? true }))

  const api = express.Router()

  api.get('/health', (_req, res) => ok(res, { ok: true }))

  api.post('/auth/login', async (req, res) => {
    const loginId = normalizeLoginId(req.body?.loginId)
    if (!loginId) return badRequest(res, 'invalid_login_id')

    const usernameRaw = typeof req.body?.username === 'string' ? req.body.username.trim() : ''
    const username = usernameRaw.length ? usernameRaw.slice(0, 32) : null

    const created = await query(
      'insert into users (login_id, username) values ($1, $2) on conflict (login_id) do update set username = coalesce(users.username, excluded.username) returning *',
      [loginId, username],
    )
    const user = created.rows[0]

    const token = signToken({ userId: user.id, loginId: user.login_id })
    ok(res, { token, user: mapUserRow(user) })
  })

  api.use(authMiddleware)

  api.get('/me', async (req, res) => {
    const userId = requireUserId(req)
    if (!userId) return res.status(401).json({ error: 'unauthorized' })

    const user = await getUserById(userId)
    if (!user) return res.status(404).json({ error: 'not_found' })
    ok(res, { user: mapUserRow(user) })
  })

  api.patch('/me', async (req, res) => {
    const userId = requireUserId(req)
    if (!userId) return res.status(401).json({ error: 'unauthorized' })

    const patch = pick(req.body ?? {}, ['username', 'heightCm', 'targetWeight', 'startWeight'])
    const username =
      typeof patch.username === 'string'
        ? patch.username.trim().slice(0, 32) || null
        : undefined
    const heightCm =
      patch.heightCm === null || patch.heightCm === undefined
        ? undefined
        : clampInt(patch.heightCm, 50, 260)
    const targetWeight =
      patch.targetWeight === null || patch.targetWeight === undefined
        ? undefined
        : clampNumber(patch.targetWeight, 20, 300, 1)
    const startWeight =
      patch.startWeight === null || patch.startWeight === undefined
        ? undefined
        : clampNumber(patch.startWeight, 20, 300, 1)

    const updates = []
    const values = []
    let i = 1
    if (username !== undefined) {
      updates.push(`username = $${i}`)
      values.push(username)
      i += 1
    }
    if (heightCm !== undefined) {
      updates.push(`height_cm = $${i}`)
      values.push(heightCm)
      i += 1
    }
    if (targetWeight !== undefined) {
      updates.push(`target_weight = $${i}`)
      values.push(targetWeight)
      i += 1
    }
    if (startWeight !== undefined) {
      updates.push(`start_weight = $${i}`)
      values.push(startWeight)
      i += 1
    }

    if (updates.length === 0) return badRequest(res, 'empty_patch')
    values.push(userId)

    const r = await query(`update users set ${updates.join(', ')} where id = $${i} returning *`, values)
    ok(res, { user: mapUserRow(r.rows[0]) })
  })

  api.get('/records', async (req, res) => {
    const userId = requireUserId(req)
    if (!userId) return res.status(401).json({ error: 'unauthorized' })

    const from = typeof req.query.from === 'string' ? req.query.from : null
    const to = typeof req.query.to === 'string' ? req.query.to : null
    if ((from && !isYmd(from)) || (to && !isYmd(to))) return badRequest(res, 'invalid_date')

    const r = await query(
      `select record_date, weight, body_fat, waist, hip, leg, exercise_note, diet_note, updated_at
       from daily_records
       where user_id = $1
         and record_date >= coalesce($2::date, '1900-01-01'::date)
         and record_date <= coalesce($3::date, '2999-12-31'::date)
       order by record_date asc`,
      [userId, from, to],
    )
    ok(res, { records: r.rows.map(mapRecordRow) })
  })

  api.put('/records/:date', async (req, res) => {
    const userId = requireUserId(req)
    if (!userId) return res.status(401).json({ error: 'unauthorized' })

    const date = req.params.date
    if (!isYmd(date)) return badRequest(res, 'invalid_date')

    const weight = clampNumber(req.body?.weight, 20, 300, 1)
    if (weight == null) return badRequest(res, 'invalid_weight')

    const bodyFat =
      req.body?.bodyFat == null ? null : clampNumber(req.body.bodyFat, 1, 80, 1)
    if (req.body?.bodyFat != null && bodyFat == null) return badRequest(res, 'invalid_body_fat')

    const exerciseNote =
      typeof req.body?.exerciseNote === 'string'
        ? req.body.exerciseNote.trim().slice(0, 200) || null
        : null
    const dietNote =
      typeof req.body?.dietNote === 'string' ? req.body.dietNote.trim().slice(0, 200) || null : null

    const saved = await query(
      `insert into daily_records (user_id, record_date, weight, body_fat, exercise_note, diet_note)
       values ($1, $2::date, $3, $4, $5, $6)
       on conflict (user_id, record_date) do update set
         weight = excluded.weight,
         body_fat = excluded.body_fat,
         exercise_note = excluded.exercise_note,
         diet_note = excluded.diet_note,
         updated_at = now()
       returning record_date, weight, body_fat, waist, hip, leg, exercise_note, diet_note, updated_at`,
      [userId, date, weight, bodyFat, exerciseNote, dietNote],
    )
    ok(res, { record: mapRecordRow(saved.rows[0]) })
  })

  api.delete('/records/:date', async (req, res) => {
    const userId = requireUserId(req)
    if (!userId) return res.status(401).json({ error: 'unauthorized' })

    const date = req.params.date
    if (!isYmd(date)) return badRequest(res, 'invalid_date')

    await query('delete from daily_records where user_id = $1 and record_date = $2::date', [userId, date])
    ok(res, { ok: true })
  })

  api.get('/team', async (req, res) => {
    const userId = requireUserId(req)
    if (!userId) return res.status(401).json({ error: 'unauthorized' })

    const user = await getUserById(userId)
    if (!user) return res.status(404).json({ error: 'not_found' })

    const teamId = user.current_team_id
    if (!teamId) return ok(res, { team: null })

    const t = await query('select * from teams where id = $1', [teamId])
    ok(res, { team: t.rows[0] ?? null })
  })

  api.post('/team/create', async (req, res) => {
    const userId = requireUserId(req)
    if (!userId) return res.status(401).json({ error: 'unauthorized' })

    const nameRaw = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
    const name = (nameRaw || '30 天打卡').slice(0, 50)
    const startDate = typeof req.body?.startDate === 'string' ? req.body.startDate : null
    const durationDays = clampInt(req.body?.durationDays, 1, 365)
    if (!startDate || !isYmd(startDate)) return badRequest(res, 'invalid_start_date')
    if (durationDays == null) return badRequest(res, 'invalid_duration_days')

    let initialWeight =
      req.body?.initialWeight == null ? null : clampNumber(req.body.initialWeight, 20, 300, 1)
    if (req.body?.initialWeight != null && initialWeight == null) return badRequest(res, 'invalid_initial_weight')

    const client = await getPool().connect()
    try {
      await client.query('begin')
      const team = await insertTeamWithUniqueInviteCode(client, {
        name,
        startDate,
        durationDays,
        createdBy: userId,
      })

      if (initialWeight == null) initialWeight = await getLatestWeightForUser(userId)

      await client.query(
        'insert into team_members (team_id, user_id, initial_weight) values ($1, $2, $3) on conflict (team_id, user_id) do nothing',
        [team.id, userId, initialWeight],
      )
      await client.query('update users set current_team_id = $1 where id = $2', [team.id, userId])

      await client.query('commit')
      ok(res, { team })
    } catch {
      await client.query('rollback')
      res.status(500).json({ error: 'server_error' })
    } finally {
      client.release()
    }
  })

  api.post('/team/join', async (req, res) => {
    const userId = requireUserId(req)
    if (!userId) return res.status(401).json({ error: 'unauthorized' })

    const inviteCode = typeof req.body?.inviteCode === 'string' ? req.body.inviteCode.trim() : ''
    if (!/^\d{4,10}$/.test(inviteCode)) return badRequest(res, 'invalid_invite_code')

    let initialWeight =
      req.body?.initialWeight == null ? null : clampNumber(req.body.initialWeight, 20, 300, 1)
    if (req.body?.initialWeight != null && initialWeight == null) return badRequest(res, 'invalid_initial_weight')

    const teamR = await query('select * from teams where invite_code = $1', [inviteCode])
    const team = teamR.rows[0]
    if (!team) return res.status(404).json({ error: 'team_not_found' })

    if (initialWeight == null) initialWeight = await getLatestWeightForUser(userId)

    const client = await getPool().connect()
    try {
      await client.query('begin')
      await client.query(
        'insert into team_members (team_id, user_id, initial_weight) values ($1, $2, $3) on conflict (team_id, user_id) do update set initial_weight = coalesce(team_members.initial_weight, excluded.initial_weight)',
        [team.id, userId, initialWeight],
      )
      await client.query('update users set current_team_id = $1 where id = $2', [team.id, userId])
      await client.query('commit')
      ok(res, { team })
    } catch {
      await client.query('rollback')
      res.status(500).json({ error: 'server_error' })
    } finally {
      client.release()
    }
  })

  api.post('/team/leave', async (req, res) => {
    const userId = requireUserId(req)
    if (!userId) return res.status(401).json({ error: 'unauthorized' })

    const user = await getUserById(userId)
    if (!user) return res.status(404).json({ error: 'not_found' })
    const teamId = user.current_team_id
    if (!teamId) return ok(res, { ok: true })

    const client = await getPool().connect()
    try {
      await client.query('begin')
      await client.query('update users set current_team_id = null where id = $1', [userId])
      await client.query('delete from team_members where team_id = $1 and user_id = $2', [teamId, userId])
      await client.query('commit')
      ok(res, { ok: true })
    } catch {
      await client.query('rollback')
      res.status(500).json({ error: 'server_error' })
    } finally {
      client.release()
    }
  })

  api.patch('/team/me', async (req, res) => {
    const userId = requireUserId(req)
    if (!userId) return res.status(401).json({ error: 'unauthorized' })

    const user = await getUserById(userId)
    if (!user) return res.status(404).json({ error: 'not_found' })
    const teamId = user.current_team_id
    if (!teamId) return badRequest(res, 'no_team')

    const initialWeight = clampNumber(req.body?.initialWeight, 20, 300, 1)
    if (initialWeight == null) return badRequest(res, 'invalid_initial_weight')

    await query(
      'update team_members set initial_weight = $1 where team_id = $2 and user_id = $3',
      [initialWeight, teamId, userId],
    )
    ok(res, { ok: true })
  })

  api.get('/team/leaderboard', async (req, res) => {
    const userId = requireUserId(req)
    if (!userId) return res.status(401).json({ error: 'unauthorized' })

    const user = await getUserById(userId)
    if (!user) return res.status(404).json({ error: 'not_found' })
    const teamId = user.current_team_id
    if (!teamId) return ok(res, { teamId: null, leaderboard: [] })

    const r = await query(
      `select
         u.id as user_id,
         u.username as username,
         tm.initial_weight as initial_weight,
         lr.weight as latest_weight,
         lr.record_date as latest_date
       from team_members tm
       join users u on u.id = tm.user_id
       left join lateral (
         select record_date, weight
         from daily_records dr
         where dr.user_id = tm.user_id
         order by record_date desc
         limit 1
       ) lr on true
       where tm.team_id = $1`,
      [teamId],
    )

    const leaderboard = r.rows
      .map((x) => {
        const initialWeight = x.initial_weight != null ? Number(x.initial_weight) : null
        const latestWeight = x.latest_weight != null ? Number(x.latest_weight) : null
        const delta =
          initialWeight != null && latestWeight != null ? Number((initialWeight - latestWeight).toFixed(1)) : null
        const pct =
          initialWeight != null && latestWeight != null && initialWeight > 0
            ? Number((((initialWeight - latestWeight) / initialWeight) * 100).toFixed(2))
            : null
        return {
          userId: x.user_id,
          username: x.username ?? null,
          initialWeight,
          latestWeight,
          latestDate: x.latest_date ?? null,
          delta,
          pct,
        }
      })
      .sort((a, b) => (b.delta ?? -1e9) - (a.delta ?? -1e9))

    ok(res, { teamId, leaderboard })
  })

  app.use('/api', api)
  app.use(api)

  app.use((err, _req, res, _next) => {
    res.status(500).json({ error: 'server_error' })
  })

  return app
}
