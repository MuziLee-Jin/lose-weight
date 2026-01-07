import jwt from 'jsonwebtoken'
import { getEnv } from './env.js'

const jwtSecret =
  process.env.NODE_ENV === 'production'
    ? getEnv('JWT_SECRET')
    : getEnv('JWT_SECRET', 'dev-insecure-secret')

export function signToken(payload) {
  return jwt.sign(payload, jwtSecret, { expiresIn: '30d' })
}

export function authMiddleware(req, res, next) {
  const auth = req.headers.authorization
  if (!auth || !auth.startsWith('Bearer ')) {
    res.status(401).json({ error: 'unauthorized' })
    return
  }
  const token = auth.slice('Bearer '.length)
  try {
    const decoded = jwt.verify(token, jwtSecret)
    if (!decoded || typeof decoded !== 'object' || !('userId' in decoded)) {
      res.status(401).json({ error: 'unauthorized' })
      return
    }
    req.user = decoded
    next()
  } catch {
    res.status(401).json({ error: 'unauthorized' })
  }
}
