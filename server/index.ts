import fs from 'node:fs'
import path from 'node:path'
import cookieParser from 'cookie-parser'
import express from 'express'
import { initSchema } from './db'
import { authRouter } from './routes/authRoutes'
import { adminRouter } from './routes/adminRoutes'
import { customerRouter } from './routes/customerRoutes'
import { ownerRouter } from './routes/ownerRoutes'
import { publicRouter } from './routes/publicRoutes'
import { sharedRouter } from './routes/sharedRoutes'
import { seedIfEmpty } from './seed'
import { ensureDirs } from './utils'

ensureDirs()
initSchema()
seedIfEmpty()

export function createApp() {
  const app = express()
  app.use(express.json({ limit: '2mb' }))
  app.use(express.urlencoded({ extended: true }))
  app.use(cookieParser())

  // Public uploaded property images (non-sensitive photos only; private docs are served through /api/documents/:id/download with RBAC)
  app.use('/uploads/images', express.static(path.resolve(process.cwd(), 'storage', 'public_uploads', 'images')))

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'getgodowns-api', time: new Date().toISOString() })
  })

  app.use('/api/auth', authRouter)
  app.use('/api/public', publicRouter)
  app.use('/api/customer', customerRouter)
  app.use('/api/owner', ownerRouter)
  app.use('/api/admin', adminRouter)
  app.use('/api', sharedRouter)

  // Production static SPA fallback if dist exists
  const distDir = path.resolve(process.cwd(), 'dist')
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir))
    app.get(/^(?!\/api|\/uploads).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'))
    })
  }

  return app
}

const isMain = process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join('server', 'index.ts'))
if (isMain) {
  const port = Number(process.env.PORT) || 4000
  const app = createApp()
  app.listen(port, '0.0.0.0', () => {
    console.log(`[getgodowns-api] listening on http://127.0.0.1:${port}`)
  })
}
