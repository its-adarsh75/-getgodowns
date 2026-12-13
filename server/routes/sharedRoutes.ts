import fs from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import { requireAuth, type AuthedRequest } from '../auth'
import { execute, queryAll, queryOne } from '../db'
import { sanitizeText } from '../utils'

export const sharedRouter = Router()
sharedRouter.use(requireAuth)

sharedRouter.get('/notifications', (req: AuthedRequest, res) => {
  const user = req.user!
  const isOps = user.role === 'admin' || user.role === 'team'
  const notifications = isOps
    ? queryAll(
        `SELECT * FROM notifications WHERE user_id = ? OR target_role IN ('admin', 'team') ORDER BY created_at DESC LIMIT 40`,
        user.id,
      )
    : queryAll(
        `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 40`,
        user.id,
      )

  const unreadCount = notifications.filter((n) => !n.is_read).length
  res.json({ notifications, unreadCount })
})

sharedRouter.patch('/notifications/:id/read', (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  execute('UPDATE notifications SET is_read = 1 WHERE id = ?', id)
  res.json({ ok: true })
})

sharedRouter.post('/notifications/read-all', (req: AuthedRequest, res) => {
  const user = req.user!
  if (user.role === 'admin' || user.role === 'team') {
    execute(`UPDATE notifications SET is_read = 1 WHERE user_id = ? OR target_role IN ('admin', 'team')`, user.id)
  } else {
    execute('UPDATE notifications SET is_read = 1 WHERE user_id = ?', user.id)
  }
  res.json({ ok: true })
})

// Protected download for private property documents (ownership, layout, fire NOC, verification evidence)
sharedRouter.get('/documents/:id/download', (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const doc = queryOne<{
    id: string
    property_id: string
    file_path: string
    original_name: string
    mime_type: string
  }>('SELECT id, property_id, file_path, original_name, mime_type FROM property_documents WHERE id = ?', id)

  if (!doc) {
    res.status(404).json({ error: 'Document not found.' })
    return
  }

  const user = req.user!
  if (user.role === 'customer') {
    res.status(403).json({ error: 'Forbidden: private property documents are not accessible to customer accounts.' })
    return
  }
  if (user.role === 'owner') {
    const owner = queryOne<{ id: string }>('SELECT id FROM owners WHERE user_id = ?', user.id)
    const prop = queryOne<{ owner_id: string | null }>('SELECT owner_id FROM properties WHERE id = ?', doc.property_id)
    if (!owner || !prop || prop.owner_id !== owner.id) {
      res.status(403).json({ error: 'Forbidden: you can only access documents for your own properties.' })
      return
    }
  }

  const absPath = path.resolve(process.cwd(), 'storage', 'private_docs', path.basename(doc.file_path))
  if (!fs.existsSync(absPath)) {
    res.status(404).json({ error: 'Document file missing on disk.' })
    return
  }
  res.setHeader('Content-Type', doc.mime_type || 'application/octet-stream')
  res.setHeader('Content-Disposition', `inline; filename="${doc.original_name.replace(/"/g, '')}"`)
  fs.createReadStream(absPath).pipe(res)
})
