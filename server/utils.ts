import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export function ensureDirs() {
  const dirs = [
    path.resolve(process.cwd(), 'storage'),
    path.resolve(process.cwd(), 'storage', 'public_uploads', 'images'),
    path.resolve(process.cwd(), 'storage', 'private_docs'),
  ]
  for (const dir of dirs) {
    fs.mkdirSync(dir, { recursive: true })
  }
}

export function nowIso(): string {
  return new Date().toISOString()
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function daysAgo(iso: string): number {
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return 0
  return Math.max(0, Math.floor((Date.now() - t) / (1000 * 60 * 60 * 24)))
}

export function randomToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('hex')
}

export function sanitizeText(value: unknown, maxLen = 1000): string {
  if (typeof value !== 'string') return ''
  return value.replace(/[<>]/g, '').trim().slice(0, maxLen)
}

export function sanitizeNumber(value: unknown, fallback = 0): number {
  const num = Number(value)
  return Number.isFinite(num) && num >= 0 ? num : fallback
}

export function parseEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const clean = value.trim().toLowerCase()
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)
  return ok ? clean : null
}

export function tierToLegacyLabel(tier: string): 'Tier 1' | 'Tier 2' | 'Tier 3' {
  if (tier === 'T5' || tier === 'T4' || tier === 'T3') return 'Tier 3'
  if (tier === 'T2') return 'Tier 2'
  return 'Tier 1'
}

export function nextCode(prefix: string, existingIds: string[], startNum = 1, pad = 3): string {
  let max = startNum - 1
  const re = new RegExp(`^${prefix}-(\\d+)$`)
  for (const id of existingIds) {
    const m = re.exec(id)
    if (m) {
      const n = Number(m[1])
      if (n > max) max = n
    }
  }
  return `${prefix}-${String(max + 1).padStart(pad, '0')}`
}

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
}

export function escapeCsv(val: unknown): string {
  const str = String(val ?? '')
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}
