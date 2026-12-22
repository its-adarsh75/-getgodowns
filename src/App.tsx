import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { LOGO_ICON, ToastStack } from './components/ui'
import { AuthProvider, useAuth } from './context/AuthContext'
import { AdminPortal } from './pages/AdminPortal'
import {
  dashboardPathForRole,
  ForgotPasswordPage,
  LoginPage,
  ResetPasswordPage,
  SignupPage,
} from './pages/AuthPages'
import { CustomerPortal } from './pages/CustomerPortal'
import { OwnerPortal } from './pages/OwnerPortal'
import { HomePage, WarehouseDetailPage, WarehouseSearchPage } from './pages/PublicSite'

function RouterView() {
  const { user, loading } = useAuth()
  const [locationHref, setLocationHref] = useState(() => window.location.pathname + window.location.search)

  useEffect(() => {
    const onPop = () => setLocationHref(window.location.pathname + window.location.search)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const navigate = (path: string) => {
    if (path === locationHref) return
    window.history.pushState({}, '', path)
    setLocationHref(path)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const url = new URL(locationHref, window.location.origin)
  const pathname = url.pathname
  const params = url.searchParams

  // Protected route helper
  if (loading && (pathname.startsWith('/admin') || pathname.startsWith('/owner') || pathname.startsWith('/customer'))) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f8f6] text-[#17324d]">
        <div className="flex items-center gap-2 text-[13px] font-medium">
          <Loader2 size={18} className="animate-spin text-[#2d6aa8]" /> Verifying session...
        </div>
      </div>
    )
  }

  // Protected Admin & Internal Team Portal
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (!user) return <LoginPage initialPortal="admin" onNavigate={navigate} />
    if (user.role !== 'admin' && user.role !== 'team') {
      return <AccessDeniedPage currentRole={user.role} targetPath={dashboardPathForRole(user.role)} onNavigate={navigate} />
    }
    const subPath = pathname.replace(/^\/admin\/?/, '').split('/')[0] || 'dashboard'
    return <AdminPortal subPath={subPath} onNavigate={navigate} />
  }

  // Protected Owner Portal
  if (pathname === '/owner' || pathname.startsWith('/owner/')) {
    if (!user) return <LoginPage initialPortal="owner" onNavigate={navigate} />
    if (user.role !== 'owner' && user.role !== 'admin') {
      return <AccessDeniedPage currentRole={user.role} targetPath={dashboardPathForRole(user.role)} onNavigate={navigate} />
    }
    return <OwnerPortal onNavigate={navigate} />
  }

  // Protected Customer Portal
  if (pathname === '/customer' || pathname.startsWith('/customer/')) {
    if (!user) return <LoginPage initialPortal="customer" onNavigate={navigate} />
    if (user.role !== 'customer' && user.role !== 'admin') {
      return <AccessDeniedPage currentRole={user.role} targetPath={dashboardPathForRole(user.role)} onNavigate={navigate} />
    }
    return <CustomerPortal onNavigate={navigate} />
  }

  // Auth routes
  if (pathname === '/login') {
    const portalParam = params.get('portal')
    const initialPortal = portalParam === 'owner' || portalParam === 'admin' || portalParam === 'team' ? portalParam : 'customer'
    return <LoginPage initialPortal={initialPortal} onNavigate={navigate} />
  }
  if (pathname === '/signup') {
    const roleParam = params.get('role') === 'owner' ? 'owner' : 'customer'
    return <SignupPage initialRole={roleParam} onNavigate={navigate} />
  }
  if (pathname === '/register/owner') {
    const token = params.get('token') || ''
    return <SignupPage initialRole="owner" inviteToken={token} onNavigate={navigate} />
  }
  if (pathname === '/forgot-password') {
    return <ForgotPasswordPage onNavigate={navigate} />
  }
  if (pathname === '/reset-password') {
    return <ResetPasswordPage token={params.get('token') || ''} onNavigate={navigate} />
  }

  // Public Website
  if (pathname === '/warehouses') {
    return <WarehouseSearchPage initialParams={params} onNavigate={navigate} />
  }
  if (pathname.startsWith('/warehouses/')) {
    const id = decodeURIComponent(pathname.replace('/warehouses/', '').split('/')[0])
    return <WarehouseDetailPage propertyId={id} onNavigate={navigate} />
  }

  return <HomePage onNavigate={navigate} />
}

function AccessDeniedPage({
  currentRole,
  targetPath,
  onNavigate,
}: {
  currentRole: string
  targetPath: string
  onNavigate: (path: string) => void
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f7f8f6] px-4">
      <div className="max-w-md rounded-2xl border border-[#dce4e8] bg-white p-8 text-center shadow-sm">
        <img src={LOGO_ICON} alt="GetGodowns" className="mx-auto mb-3 h-11 w-11 rounded-xl border border-[#dce4e8] bg-white object-contain p-1.5" />
        <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#c45a52]">403 · Access Restricted</div>
        <h1 className="mt-2 text-[22px] font-semibold text-[#17324d]">Portal Restricted</h1>
        <p className="mt-2 text-[13px] leading-6 text-[#74828c]">
          You are currently signed in as <strong>{currentRole}</strong>. This portal is restricted to authorized roles only.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button onClick={() => onNavigate(targetPath)} className="rounded-lg bg-[#17324d] px-4 py-2.5 text-[12px] font-semibold text-white">
            Go to your Portal
          </button>
          <button onClick={() => onNavigate('/')} className="rounded-lg border border-[#dce4e8] px-4 py-2.5 text-[12px] font-semibold text-[#49657d]">
            Public Home
          </button>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <RouterView />
      <ToastStack />
    </AuthProvider>
  )
}
