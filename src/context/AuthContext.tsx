import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '../lib/api'
import type { AuthUser, NotificationItem } from '../types'

type ToastItem = { id: number; message: string; tone: 'success' | 'error' | 'info' }

type AuthContextValue = {
  user: AuthUser | null
  loading: boolean
  notifications: NotificationItem[]
  unreadCount: number
  refreshMe: () => Promise<AuthUser | null>
  refreshNotifications: () => Promise<void>
  markNotificationRead: (id: string) => Promise<void>
  markAllNotificationsRead: () => Promise<void>
  login: (email: string, password: string, portal?: string) => Promise<AuthUser>
  register: (payload: {
    name: string
    email: string
    password: string
    phone?: string
    company?: string
    role?: 'customer' | 'owner'
    inviteToken?: string
  }) => Promise<{ user: AuthUser; verificationNotice?: string; emailVerifyToken?: string }>
  logout: () => Promise<void>
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
  toasts: ToastItem[]
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const notify = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev, { id, message, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3600)
  }, [])

  const refreshNotifications = useCallback(async () => {
    try {
      const data = await api.get<{ notifications: NotificationItem[]; unreadCount: number }>('/api/notifications')
      setNotifications(data.notifications)
      setUnreadCount(data.unreadCount)
    } catch {
      // unauthenticated or error
    }
  }, [])

  const refreshMe = useCallback(async () => {
    try {
      const data = await api.get<{ user: AuthUser }>('/api/auth/me')
      setUser(data.user)
      return data.user
    } catch {
      setUser(null)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshMe().then((u) => {
      if (u) refreshNotifications()
    })
  }, [refreshMe, refreshNotifications])

  const login = async (email: string, password: string, portal = 'any') => {
    const data = await api.post<{ user: AuthUser }>('/api/auth/login', { email, password, portal })
    setUser(data.user)
    await refreshNotifications()
    return data.user
  }

  const register = async (payload: {
    name: string
    email: string
    password: string
    phone?: string
    company?: string
    role?: 'customer' | 'owner'
    inviteToken?: string
  }) => {
    const data = await api.post<{ user: AuthUser; verificationNotice?: string; emailVerifyToken?: string }>('/api/auth/register', payload)
    setUser(data.user)
    await refreshNotifications()
    return data
  }

  const logout = async () => {
    await api.post('/api/auth/logout')
    setUser(null)
    setNotifications([])
    setUnreadCount(0)
  }

  const markNotificationRead = async (id: string) => {
    await api.patch(`/api/notifications/${id}/read`)
    await refreshNotifications()
  }

  const markAllNotificationsRead = async () => {
    await api.post('/api/notifications/read-all')
    await refreshNotifications()
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        notifications,
        unreadCount,
        refreshMe,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        login,
        register,
        logout,
        notify,
        toasts,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
