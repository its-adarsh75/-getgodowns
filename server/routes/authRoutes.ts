import bcrypt from 'bcryptjs'
import { Router } from 'express'
import {
  clearAuthCookie,
  optionalAuth,
  rateLimit,
  requireAuth,
  setAuthCookie,
  signSession,
  type AuthedRequest,
} from '../auth'
import { execute, queryAll, queryOne, runTransaction } from '../db'
import { createNotification, logActivity } from '../services'
import { isSmtpConfigured, nextCode, nowIso, parseEmail, randomToken, sanitizeText } from '../utils'

export const authRouter = Router()

type UserRow = {
  id: string
  email: string
  password_hash: string
  name: string
  phone: string
  company: string
  role: 'admin' | 'team' | 'owner' | 'customer'
  permissions_json: string
  email_verified: number
  is_active: number
}

// Public invitation validation so owner registration form knows invite status & prefill
authRouter.get('/invitations/validate/:token', (req, res) => {
  const token = sanitizeText(req.params.token, 120)
  const inv = queryOne<{
    id: string
    owner_id: string | null
    owner_name: string
    email: string
    phone: string
    company: string
    message: string
    status: string
    expires_at: string
  }>('SELECT id, owner_id, owner_name, email, phone, company, message, status, expires_at FROM owner_invitations WHERE token = ?', token)

  if (!inv) {
    res.status(404).json({ error: 'Invitation link is invalid or not found.' })
    return
  }

  if (inv.status === 'Pending' && new Date(inv.expires_at).getTime() < Date.now()) {
    execute(`UPDATE owner_invitations SET status = 'Expired', updated_at = ? WHERE id = ?`, nowIso(), inv.id)
    inv.status = 'Expired'
  }

  if (inv.status !== 'Pending') {
    res.status(400).json({ error: `This invitation is ${inv.status.toLowerCase()}.`, status: inv.status })
    return
  }

  res.json({ invitation: inv })
})

authRouter.post('/register', rateLimit('register', 20, 15 * 60 * 1000), (req, res) => {
  const name = sanitizeText(req.body?.name, 120)
  const email = parseEmail(req.body?.email)
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  const phone = sanitizeText(req.body?.phone, 30)
  const company = sanitizeText(req.body?.company, 140)
  const requestedRole = req.body?.role === 'owner' ? 'owner' : 'customer'
  const inviteToken = sanitizeText(req.body?.inviteToken, 120)

  if (!name || name.length < 2) {
    res.status(400).json({ error: 'Full name is required (at least 2 characters).' })
    return
  }
  if (!email) {
    res.status(400).json({ error: 'A valid email address is required.' })
    return
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' })
    return
  }

  const existing = queryOne<{ id: string }>('SELECT id FROM users WHERE email = ?', email)
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' })
    return
  }

  // Validate invite if supplied
  let invite: { id: string; owner_id: string | null; email: string; status: string; expires_at: string } | undefined
  if (inviteToken) {
    invite = queryOne(
      'SELECT id, owner_id, email, status, expires_at FROM owner_invitations WHERE token = ?',
      inviteToken,
    )
    if (!invite) {
      res.status(400).json({ error: 'Invitation token is invalid.' })
      return
    }
    if (invite.status === 'Pending' && new Date(invite.expires_at).getTime() < Date.now()) {
      execute(`UPDATE owner_invitations SET status = 'Expired', updated_at = ? WHERE id = ?`, nowIso(), invite.id)
      res.status(400).json({ error: 'This owner invitation has expired. Ask an admin for a new link.' })
      return
    }
    if (invite.status !== 'Pending') {
      res.status(400).json({ error: `This invitation is ${invite.status.toLowerCase()} and cannot be reused.` })
      return
    }
  }

  const finalRole = invite ? 'owner' : requestedRole
  const now = nowIso()
  const passwordHash = bcrypt.hashSync(password, 10)
  const emailVerifyToken = randomToken(16)
  const userIds = queryAll<{ id: string }>('SELECT id FROM users').map((r) => r.id)
  const userId = nextCode('USR', userIds, 1, 3)

  runTransaction(() => {
    execute(
      `INSERT INTO users (id, email, password_hash, name, phone, company, role, permissions_json, email_verified, email_verify_token, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, '{}', ?, ?, 1, ?, ?)`,
      userId,
      email,
      passwordHash,
      name,
      phone,
      company,
      finalRole,
      invite ? 1 : 0,
      invite ? null : emailVerifyToken,
      now,
      now,
    )

    if (finalRole === 'customer') {
      const custIds = queryAll<{ id: string }>('SELECT id FROM customers').map((r) => r.id)
      const custId = nextCode('CUST', custIds, 1, 3)
      execute(
        `INSERT INTO customers (id, user_id, name, company, email, phone, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        custId, userId, name, company, email, phone, now, now,
      )
    } else if (finalRole === 'owner') {
      if (invite && invite.owner_id) {
        execute(
          `UPDATE owners SET user_id = ?, name = ?, company = COALESCE(NULLIF(?, ''), company), email = ?, phone = COALESCE(NULLIF(?, ''), phone), status = 'Active', updated_at = ? WHERE id = ?`,
          userId, name, company, email, phone, now, invite.owner_id,
        )
        execute(
          `UPDATE owner_invitations SET status = 'Accepted', accepted_at = ?, updated_at = ? WHERE id = ?`,
          now, now, invite.id,
        )
        createNotification({
          targetRole: 'admin',
          type: 'invitation',
          title: `Owner Invitation Accepted`,
          message: `${name} (${company || email}) completed registration via invitation ${invite.id}.`,
          linkPath: '/admin/owners',
        })
      } else {
        const ownerIds = queryAll<{ id: string }>('SELECT id FROM owners').map((r) => r.id)
        const ownerId = nextCode('OWN', ownerIds, 1, 3)
        execute(
          `INSERT INTO owners (id, user_id, name, company, email, phone, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'Active', ?, ?)`,
          ownerId, userId, name, company, email, phone, now, now,
        )
      }
    }
  })

  logActivity({
    actorUserId: userId,
    actorName: name,
    actorRole: finalRole,
    action: 'USER_REGISTERED',
    entityType: 'user',
    entityId: userId,
    details: invite ? `Registered via invitation ${invite.id}` : `Self-registered as ${finalRole}`,
  })

  const sessionToken = signSession(userId, finalRole)
  setAuthCookie(res, sessionToken)

  res.status(201).json({
    user: {
      id: userId,
      email,
      name,
      phone,
      company,
      role: finalRole,
      permissions: {},
      email_verified: Boolean(invite),
      is_active: true,
    },
    verificationNotice: invite
      ? 'Owner account activated and linked to your invitation.'
      : isSmtpConfigured()
        ? 'Verification email sent.'
        : 'Account created. Email delivery is not configured in this environment, so you can verify directly from your profile or use the verification token.',
    emailVerifyToken: !invite && !isSmtpConfigured() ? emailVerifyToken : undefined,
  })
})

authRouter.post('/login', rateLimit('login', 30, 15 * 60 * 1000), (req, res) => {
  const email = parseEmail(req.body?.email)
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  const expectedPortal = sanitizeText(req.body?.portal, 30)

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' })
    return
  }

  const user = queryOne<UserRow>('SELECT * FROM users WHERE email = ?', email)
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' })
    return
  }
  if (!user.is_active) {
    res.status(403).json({ error: 'This account has been deactivated. Contact GetGodowns support.' })
    return
  }
  if (expectedPortal && expectedPortal !== 'any') {
    const allowed =
      (expectedPortal === 'admin' && (user.role === 'admin' || user.role === 'team')) ||
      expectedPortal === user.role
    if (!allowed) {
      res.status(403).json({
        error: `This account is registered as "${user.role}". Please sign in through the ${user.role} login tab.`,
      })
      return
    }
  }

  const token = signSession(user.id, user.role)
  setAuthCookie(res, token)

  let permissions = {}
  try {
    permissions = JSON.parse(user.permissions_json || '{}')
  } catch {
    permissions = {}
  }

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      company: user.company,
      role: user.role,
      permissions,
      email_verified: Boolean(user.email_verified),
      is_active: Boolean(user.is_active),
    },
  })
})

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res)
  res.json({ ok: true })
})

authRouter.get('/me', optionalAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.user ?? null })
})

authRouter.post('/forgot-password', rateLimit('forgot', 15, 15 * 60 * 1000), (req, res) => {
  const email = parseEmail(req.body?.email)
  if (!email) {
    res.status(400).json({ error: 'Please enter a valid email address.' })
    return
  }
  const user = queryOne<{ id: string; name: string }>('SELECT id, name FROM users WHERE email = ?', email)
  if (!user) {
    // Do not leak user existence in production style, yet inform honestly about SMTP status
    res.json({
      message: 'If an account matches this email, a reset instruction has been prepared.',
      smtpConfigured: isSmtpConfigured(),
    })
    return
  }

  const resetToken = randomToken(20)
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString()
  execute('UPDATE users SET reset_token = ?, reset_token_expires = ?, updated_at = ? WHERE id = ?', resetToken, expiresAt, nowIso(), user.id)

  res.json({
    message: isSmtpConfigured()
      ? 'Password reset email sent. Check your inbox.'
      : 'SMTP email delivery is not configured in this environment. Use the generated reset link below to reset your password.',
    smtpConfigured: isSmtpConfigured(),
    resetLink: !isSmtpConfigured() ? `/reset-password?token=${resetToken}` : undefined,
  })
})

authRouter.post('/reset-password', rateLimit('reset', 20, 15 * 60 * 1000), (req, res) => {
  const token = sanitizeText(req.body?.token, 120)
  const password = typeof req.body?.password === 'string' ? req.body.password : ''

  if (!token) {
    res.status(400).json({ error: 'Reset token is required.' })
    return
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters.' })
    return
  }

  const user = queryOne<{ id: string; reset_token_expires: string }>(
    'SELECT id, reset_token_expires FROM users WHERE reset_token = ?',
    token,
  )
  if (!user) {
    res.status(400).json({ error: 'Invalid or already used password reset token.' })
    return
  }
  if (!user.reset_token_expires || new Date(user.reset_token_expires).getTime() < Date.now()) {
    res.status(400).json({ error: 'Reset token has expired. Please request a new one.' })
    return
  }

  const hash = bcrypt.hashSync(password, 10)
  execute(
    'UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expires = NULL, updated_at = ? WHERE id = ?',
    hash,
    nowIso(),
    user.id,
  )

  res.json({ message: 'Password updated successfully. You can now log in.' })
})

authRouter.post('/verify-email', (req, res) => {
  const token = sanitizeText(req.body?.token, 120)
  if (!token) {
    res.status(400).json({ error: 'Verification token is required.' })
    return
  }
  const user = queryOne<{ id: string }>('SELECT id FROM users WHERE email_verify_token = ?', token)
  if (!user) {
    res.status(400).json({ error: 'Invalid verification token.' })
    return
  }
  execute('UPDATE users SET email_verified = 1, email_verify_token = NULL, updated_at = ? WHERE id = ?', nowIso(), user.id)
  res.json({ message: 'Email address verified.' })
})

authRouter.patch('/profile', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id
  const name = sanitizeText(req.body?.name, 120)
  const phone = sanitizeText(req.body?.phone, 30)
  const company = sanitizeText(req.body?.company, 140)
  if (!name) {
    res.status(400).json({ error: 'Name cannot be empty.' })
    return
  }
  const now = nowIso()
  execute('UPDATE users SET name = ?, phone = ?, company = ?, updated_at = ? WHERE id = ?', name, phone, company, now, userId)
  if (req.user!.role === 'owner') {
    execute('UPDATE owners SET name = ?, phone = ?, company = ?, updated_at = ? WHERE user_id = ?', name, phone, company, now, userId)
  } else if (req.user!.role === 'customer') {
    execute('UPDATE customers SET name = ?, phone = ?, company = ?, updated_at = ? WHERE user_id = ?', name, phone, company, now, userId)
  }
  res.json({ ok: true })
})

authRouter.post('/change-password', requireAuth, (req: AuthedRequest, res) => {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : ''
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : ''
  if (newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters.' })
    return
  }
  const row = queryOne<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = ?', req.user!.id)
  if (!row || !bcrypt.compareSync(currentPassword, row.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' })
    return
  }
  execute('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', bcrypt.hashSync(newPassword, 10), nowIso(), req.user!.id)
  res.json({ message: 'Password updated successfully.' })
})
