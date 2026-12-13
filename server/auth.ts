import crypto from 'node:crypto'
import path from 'node:path'
import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import multer from 'multer'
import { queryOne } from './db'
import { ensureDirs, randomToken } from './utils'

ensureDirs()

const JWT_SECRET = process.env.JWT_SECRET || crypto.createHash('sha256').update(`getgodowns-local-dev-${process.cwd()}`).digest('hex')
export const COOKIE_NAME = 'gg_session'

export type UserRole = 'admin' | 'team' | 'owner' | 'customer'

export type TeamPermissions = {
  can_verify?: boolean
  can_manage_properties?: boolean
  can_manage_enquiries?: boolean
  can_manage_deals?: boolean
  can_manage_owners?: boolean
}

export type AuthUser = {
  id: string
  email: string
  name: string
  phone: string
  company: string
  role: UserRole
  permissions: TeamPermissions
  email_verified: boolean
  is_active: boolean
}

export interface AuthedRequest extends Request {
  user?: AuthUser
}

type DbUserRow = {
  id: string
  email: string
  name: string
  phone: string
  company: string
  role: UserRole
  permissions_json: string
  email_verified: number
  is_active: number
}

export function signSession(userId: string, role: UserRole): string {
  return jwt.sign({ sub: userId, role }, JWT_SECRET, { expiresIn: '7d' })
}

export function setAuthCookie(res: Response, token: string) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  })
}

export function clearAuthCookie(res: Response) {
  res.clearCookie(COOKIE_NAME, { path: '/' })
}

function loadUserFromToken(token?: string): AuthUser | undefined {
  if (!token) return undefined
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { sub?: string }
    if (!payload?.sub) return undefined
    const row = queryOne<DbUserRow>(
      'SELECT id, email, name, phone, company, role, permissions_json, email_verified, is_active FROM users WHERE id = ?',
      payload.sub,
    )
    if (!row || !row.is_active) return undefined
    let permissions: TeamPermissions = {}
    try {
      permissions = JSON.parse(row.permissions_json || '{}')
    } catch {
      permissions = {}
    }
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      phone: row.phone,
      company: row.company,
      role: row.role,
      permissions,
      email_verified: Boolean(row.email_verified),
      is_active: Boolean(row.is_active),
    }
  } catch {
    return undefined
  }
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const cookieToken = req.cookies?.[COOKIE_NAME]
  const header = req.headers.authorization
  const bearerToken = header?.startsWith('Bearer ') ? header.slice(7) : undefined
  req.user = loadUserFromToken(cookieToken || bearerToken)
  next()
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  optionalAuth(req, res, () => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required. Please log in.' })
      return
    }
    next()
  })
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' })
      return
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Forbidden: you do not have access to this resource.' })
      return
    }
    next()
  }
}

export function requirePermission(perm: keyof TeamPermissions) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' })
      return
    }
    if (req.user.role === 'admin') {
      next()
      return
    }
    if (req.user.role === 'team' && req.user.permissions?.[perm]) {
      next()
      return
    }
    res.status(403).json({ error: `Forbidden: missing permission (${perm}).` })
  }
}

// Simple rate limiter per IP + bucket
const hits = new Map<string, { count: number; resetAt: number }>()
export function rateLimit(bucket: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${bucket}:${req.ip || 'unknown'}`
    const now = Date.now()
    const cur = hits.get(key)
    if (!cur || cur.resetAt < now) {
      hits.set(key, { count: 1, resetAt: now + windowMs })
      next()
      return
    }
    if (cur.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' })
      return
    }
    cur.count += 1
    next()
  }
}

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const DOC_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
])

export const uploadImages = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, path.resolve(process.cwd(), 'storage', 'public_uploads', 'images')),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg'
      cb(null, `${Date.now()}-${randomToken(8)}${ext}`)
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIMES.has(file.mimetype)) {
      cb(new Error('Only JPG, PNG, and WebP images (up to 5 MB) are allowed.'))
      return
    }
    cb(null, true)
  },
})

export const uploadPropertyBundle = multer({
  storage: multer.diskStorage({
    destination: (_req, file, cb) => {
      if (file.fieldname === 'images') {
        cb(null, path.resolve(process.cwd(), 'storage', 'public_uploads', 'images'))
      } else {
        cb(null, path.resolve(process.cwd(), 'storage', 'private_docs'))
      }
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || ''
      cb(null, `${Date.now()}-${randomToken(8)}${ext}`)
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 20 },
  fileFilter: (_req, file, cb) => {
    if (file.fieldname === 'images') {
      if (!IMAGE_MIMES.has(file.mimetype)) {
        cb(new Error('Property images must be JPG, PNG, or WebP (max 5 MB).'))
        return
      }
    } else if (!DOC_MIMES.has(file.mimetype)) {
      cb(new Error('Documents must be PDF, DOC, DOCX, JPG, PNG, or WebP (max 10 MB).'))
      return
    }
    cb(null, true)
  },
})
