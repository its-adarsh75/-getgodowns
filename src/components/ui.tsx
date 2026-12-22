import { useState, type ReactNode } from 'react'
import { AlertTriangle, Bell, Check, CheckCheck, Info, Loader2, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import type { Tone } from '../types'

export const LOGO = '/assets/getgodowns-logo.jpeg'
export const LOGO_ICON = '/assets/getgodowns-icon.png'

export function StatusPill({ tone, children, dot = true }: { tone: Tone; children: ReactNode; dot?: boolean }) {
  const styles: Record<Tone, string> = {
    green: 'bg-[#e4f3ee] text-[#176b5a]',
    blue: 'bg-[#e5eef7] text-[#285e8f]',
    amber: 'bg-[#fbf2df] text-[#8e6418]',
    slate: 'bg-[#edf1f3] text-[#63727d]',
    red: 'bg-[#f9e7e5] text-[#9e413b]',
  }
  const dots: Record<Tone, string> = {
    green: 'bg-[#1d8a78]',
    blue: 'bg-[#2d6aa8]',
    amber: 'bg-[#c8922d]',
    slate: 'bg-[#8a9aa6]',
    red: 'bg-[#c45a52]',
  }
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${styles[tone]}`}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dots[tone]}`} />}
      {children}
    </span>
  )
}

export function TinyLabel({ children }: { children: ReactNode }) {
  return <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.13em] text-[#74828c]">{children}</div>
}

export function ProgressBar({ value, tone = 'blue' }: { value: number; tone?: Tone }) {
  const bars: Record<Tone, string> = {
    green: 'bg-[#1d8a78]',
    blue: 'bg-[#2d6aa8]',
    amber: 'bg-[#c8922d]',
    slate: 'bg-[#8a9aa6]',
    red: 'bg-[#c45a52]',
  }
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-[#e8edef]">
      <div className={`h-full rounded-full transition-all duration-500 ${bars[tone]}`} style={{ width: `${clamped}%` }} />
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean
  onClose: () => void
  title: string
  eyebrow?: string
  children: ReactNode
  maxWidth?: string
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button onClick={onClose} className="absolute inset-0 bg-[#17324d]/35 backdrop-blur-[1px]" aria-label="Close modal" />
      <div className={`relative max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-2xl border border-[#dce4e8] bg-white shadow-2xl`}>
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#e8edef] bg-white/95 px-6 py-4 backdrop-blur">
          <div>
            {eyebrow && <TinyLabel>{eyebrow}</TinyLabel>}
            <h3 className="mt-1 text-[17px] font-semibold tracking-[-0.02em] text-[#17324d]">{title}</h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-[#74828c] hover:bg-[#edf3f6]">
            <X size={18} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  destructive?: boolean
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} eyebrow="Confirmation required" maxWidth="max-w-md">
      <div className="flex items-start gap-3">
        <div className={`rounded-lg p-2.5 ${destructive ? 'bg-[#f9e7e5] text-[#c45a52]' : 'bg-[#fbf2df] text-[#c8922d]'}`}>
          <AlertTriangle size={18} />
        </div>
        <p className="text-[13px] leading-5 text-[#49657d]">{message}</p>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button onClick={onCancel} disabled={loading} className="rounded-lg border border-[#dce4e8] bg-white px-4 py-2 text-[12px] font-semibold text-[#49657d] hover:bg-[#f7f8f6]">
          Cancel
        </button>
        <button
          onClick={onConfirm}
          disabled={loading}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[12px] font-semibold text-white ${
            destructive ? 'bg-[#c45a52] hover:bg-[#a94841]' : 'bg-[#17324d] hover:bg-[#224a6c]'
          } disabled:opacity-60`}
        >
          {loading && <Loader2 size={14} className="animate-spin" />}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-xl border border-dashed border-[#cbd9e1] bg-[#fbfcfb] px-6 py-10 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#edf3f6] text-[#49657d]">
        <Info size={18} />
      </div>
      <h4 className="mt-3 text-[14px] font-semibold text-[#17324d]">{title}</h4>
      <p className="mx-auto mt-1 max-w-md text-[12px] leading-5 text-[#74828c]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function SkeletonCards({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="animate-pulse rounded-xl border border-[#dce4e8] bg-white p-5">
          <div className="h-36 rounded-lg bg-[#edf3f6]" />
          <div className="mt-4 h-4 w-2/3 rounded bg-[#edf3f6]" />
          <div className="mt-2 h-3 w-1/2 rounded bg-[#f2f5f6]" />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="h-10 rounded bg-[#f2f5f6]" />
            <div className="h-10 rounded bg-[#f2f5f6]" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function NotificationBell({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { notifications, unreadCount, markNotificationRead, markAllNotificationsRead } = useAuth()
  const [open, setOpen] = useState(false)

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-lg border border-[#dce4e8] bg-white p-2.5 text-[#49657d] hover:bg-[#f2f5f6]"
        aria-label="Notifications"
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#ed1b2f] px-1 text-[9px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-[340px] max-w-[90vw] rounded-xl border border-[#dce4e8] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#e8edef] px-4 py-3">
              <div>
                <TinyLabel>Notification Centre</TinyLabel>
                <div className="text-[12px] font-semibold text-[#17324d]">{unreadCount} unread</div>
              </div>
              {unreadCount > 0 && (
                <button
                  onClick={() => markAllNotificationsRead()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2d6aa8] hover:underline"
                >
                  <CheckCheck size={13} /> Mark all read
                </button>
              )}
            </div>
            <div className="max-h-[340px] divide-y divide-[#edf1f2] overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="px-4 py-8 text-center text-[12px] text-[#74828c]">No notifications yet.</div>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    onClick={async () => {
                      if (!n.is_read) await markNotificationRead(n.id)
                      setOpen(false)
                      if (n.link_path) onNavigate(n.link_path)
                    }}
                    className={`block w-full px-4 py-3 text-left transition hover:bg-[#fafcfc] ${!n.is_read ? 'bg-[#f4f9fb]' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[#17324d]">{n.title}</span>
                      {!n.is_read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#2d6aa8]" />}
                    </div>
                    <p className="mt-1 text-[11px] leading-4 text-[#74828c]">{n.message}</p>
                    <div className="mt-1.5 font-mono text-[9px] text-[#9aa6ad]">
                      {new Date(n.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export function ProfileSettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, refreshMe, notify } = useAuth()
  const [name, setName] = useState(user?.name || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [company, setCompany] = useState(user?.company || '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      await api.patch('/api/auth/profile', { name, phone, company })
      await refreshMe()
      notify('Profile updated')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      await api.post('/api/auth/change-password', { currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      notify('Password updated')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Profile & Security Settings" eyebrow={user?.role?.toUpperCase()}>
      {error && <div className="mb-4 rounded-lg border border-[#f0c7c3] bg-[#f9e7e5] px-3 py-2 text-[12px] text-[#9e413b]">{error}</div>}
      <form onSubmit={saveProfile} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Full Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none focus:border-[#2d6aa8]" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none focus:border-[#2d6aa8]" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Company</label>
            <input value={company} onChange={(e) => setCompany(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none focus:border-[#2d6aa8]" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Email (Read-only)</label>
            <input value={user?.email || ''} disabled className="mt-1 w-full rounded-lg border border-[#dce4e8] bg-[#f7f8f6] px-3 py-2 text-[12px] text-[#74828c]" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#224a6c]">
            {saving && <Loader2 size={13} className="animate-spin" />} Save profile
          </button>
        </div>
      </form>

      <div className="my-5 border-t border-[#e8edef]" />

      <form onSubmit={updatePassword} className="space-y-3">
        <TinyLabel>Change Password</TinyLabel>
        <div className="grid gap-3 sm:grid-cols-2">
          <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current password" required className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none focus:border-[#2d6aa8]" />
          <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (min 8 chars)" required minLength={8} className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none focus:border-[#2d6aa8]" />
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="rounded-lg border border-[#cbd9e1] bg-white px-4 py-2 text-[12px] font-semibold text-[#17324d] hover:bg-[#f4f8fa]">
            Update password
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function ToastStack() {
  const { toasts } = useAuth()
  if (toasts.length === 0) return null
  return (
    <div className="fixed bottom-5 right-5 z-[70] flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center gap-2 rounded-lg px-4 py-3 text-[12px] font-medium text-white shadow-xl ${
            t.tone === 'error' ? 'bg-[#9e413b]' : t.tone === 'info' ? 'bg-[#285e8f]' : 'bg-[#17324d]'
          }`}
        >
          {t.tone === 'error' ? <AlertTriangle size={15} className="text-[#ffd2ce]" /> : <Check size={15} className="text-[#9ce0cf]" />}
          {t.message}
        </div>
      ))}
    </div>
  )
}
