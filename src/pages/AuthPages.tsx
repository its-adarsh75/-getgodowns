import { useEffect, useState } from 'react'
import { ArrowLeft, Building2, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Shield, UserCheck, Users } from 'lucide-react'
import { LOGO, LOGO_ICON, StatusPill, TinyLabel } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import type { UserRole } from '../types'

type PortalTab = 'customer' | 'owner' | 'team' | 'admin'

const portalMeta: Record<PortalTab, { label: string; title: string; subtitle: string; icon: typeof Building2; demoEmail: string; demoPass: string }> = {
  customer: {
    label: 'Customer',
    title: 'Business & Tenant Portal',
    subtitle: 'Search verified warehouses, submit space requirements, and track site visits.',
    icon: Building2,
    demoEmail: 'customer@getgodowns.in',
    demoPass: 'Customer@123',
  },
  owner: {
    label: 'Warehouse Owner',
    title: 'Warehouse Owner Portal',
    subtitle: 'List properties, upload documents, manage availability, and review matched enquiries.',
    icon: UserCheck,
    demoEmail: 'owner@getgodowns.in',
    demoPass: 'Owner@123',
  },
  team: {
    label: 'Internal Team',
    title: 'Field & Operations Team',
    subtitle: 'Execute T0–T5 property verification, site inspections, and enquiry matching.',
    icon: Users,
    demoEmail: 'team@getgodowns.in',
    demoPass: 'Team@123',
  },
  admin: {
    label: 'Admin',
    title: 'Operations & Brokerage Admin',
    subtitle: 'Central command for inventory approval, owner invitations, CRM, and brokerage.',
    icon: Shield,
    demoEmail: 'admin@getgodowns.in',
    demoPass: 'Admin@123',
  },
}

export function dashboardPathForRole(role: UserRole): string {
  if (role === 'admin' || role === 'team') return '/admin'
  if (role === 'owner') return '/owner'
  return '/customer'
}

export function LoginPage({
  initialPortal = 'customer',
  onNavigate,
}: {
  initialPortal?: PortalTab
  onNavigate: (path: string) => void
}) {
  const { login, notify } = useAuth()
  const [portal, setPortal] = useState<PortalTab>(initialPortal)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const meta = portalMeta[portal]

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Please enter both email and password.')
      return
    }
    setLoading(true)
    try {
      const user = await login(email.trim(), password, portal)
      notify(`Welcome back, ${user.name}`)
      onNavigate(dashboardPathForRole(user.role))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.')
    } finally {
      setLoading(false)
    }
  }

  const fillDemo = () => {
    setEmail(meta.demoEmail)
    setPassword(meta.demoPass)
    setError('')
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex items-center justify-between">
          <button onClick={() => onNavigate('/')} className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#49657d] hover:text-[#17324d]">
            <ArrowLeft size={15} /> Back to GetGodowns
          </button>
          <img src={LOGO} alt="GetGodowns" className="h-9 object-contain" />
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#dce4e8] bg-white shadow-sm">
          <div className="grid grid-cols-2 border-b border-[#e8edef] bg-[#fafbfb] sm:grid-cols-4">
            {(Object.keys(portalMeta) as PortalTab[]).map((key) => {
              const Icon = portalMeta[key].icon
              const active = portal === key
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setPortal(key)
                    setError('')
                  }}
                  className={`flex items-center justify-center gap-2 border-b-2 px-3 py-3.5 text-[12px] font-semibold transition ${
                    active ? 'border-[#17324d] bg-white text-[#17324d]' : 'border-transparent text-[#74828c] hover:text-[#17324d]'
                  }`}
                >
                  <Icon size={15} /> {portalMeta[key].label}
                </button>
              )
            })}
          </div>

          <div className="grid gap-8 p-6 sm:p-10 md:grid-cols-[1.15fr_0.85fr]">
            <div>
              <TinyLabel>{meta.label} Sign In</TinyLabel>
              <h1 className="mt-1.5 text-[24px] font-semibold tracking-[-0.03em] text-[#17324d]">{meta.title}</h1>
              <p className="mt-1.5 text-[13px] leading-5 text-[#74828c]">{meta.subtitle}</p>

              {error && (
                <div className="mt-4 rounded-lg border border-[#f0c7c3] bg-[#f9e7e5] px-3.5 py-2.5 text-[12px] text-[#9e413b]">
                  {error}
                </div>
              )}

              <form onSubmit={submit} className="mt-5 space-y-4">
                <div>
                  <label className="text-[12px] font-semibold text-[#49657d]">Email address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder={meta.demoEmail}
                    className="mt-1.5 w-full rounded-lg border border-[#dce4e8] bg-white px-3.5 py-2.5 text-[13px] outline-none focus:border-[#2d6aa8]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-[12px] font-semibold text-[#49657d]">Password</label>
                    <button type="button" onClick={() => onNavigate('/forgot-password')} className="text-[11px] font-semibold text-[#2d6aa8] hover:underline">
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative mt-1.5">
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      placeholder="Enter your password"
                      className="w-full rounded-lg border border-[#dce4e8] bg-white px-3.5 py-2.5 pr-10 text-[13px] outline-none focus:border-[#2d6aa8]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#74828c] hover:text-[#17324d]"
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                    >
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#17324d] px-4 py-3 text-[13px] font-semibold text-white hover:bg-[#224a6c] disabled:opacity-60"
                >
                  {loading && <Loader2 size={15} className="animate-spin" />}
                  Sign in as {meta.label}
                </button>
              </form>

              {(portal === 'customer' || portal === 'owner') && (
                <div className="mt-5 border-t border-[#edf1f2] pt-4 text-[12px] text-[#74828c]">
                  New to GetGodowns?{' '}
                  <button
                    onClick={() => onNavigate(portal === 'owner' ? '/signup?role=owner' : '/signup?role=customer')}
                    className="font-semibold text-[#2d6aa8] hover:underline"
                  >
                    Create {portal === 'owner' ? 'Warehouse Owner' : 'Customer'} account
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#dce4e8] bg-[#fafbfb] p-5">
              <TinyLabel>Role-based access & test login</TinyLabel>
              <h3 className="mt-1.5 text-[14px] font-semibold text-[#17324d]">Seeded {meta.label} Account</h3>
              <p className="mt-1 text-[11px] leading-5 text-[#74828c]">
                Sessions use httpOnly JWT cookies and backend role enforcement. Use the seeded account below or register a fresh account.
              </p>
              <div className="mt-4 rounded-lg border border-[#dce4e8] bg-white p-3.5 font-mono text-[11px] text-[#49657d]">
                <div><span className="text-[#8a979f]">Email:</span> {meta.demoEmail}</div>
                <div className="mt-1"><span className="text-[#8a979f]">Pass:</span> {meta.demoPass}</div>
              </div>
              <button
                type="button"
                onClick={fillDemo}
                className="mt-3 w-full rounded-lg border border-[#cbd9e1] bg-white px-3 py-2 text-[12px] font-semibold text-[#285e8f] hover:bg-[#edf3f6]"
              >
                Fill {meta.label} credentials
              </button>
              <div className="mt-5 space-y-2 border-t border-[#e8edef] pt-4 text-[11px] text-[#74828c]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={13} className="text-[#1d8a78]" /> Backend RBAC blocks cross-role routes
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={13} className="text-[#1d8a78]" /> Private docs & notes hidden from public
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function SignupPage({
  initialRole = 'customer',
  inviteToken,
  onNavigate,
}: {
  initialRole?: 'customer' | 'owner'
  inviteToken?: string
  onNavigate: (path: string) => void
}) {
  const { register, notify } = useAuth()
  const [role, setRole] = useState<'customer' | 'owner'>(inviteToken ? 'owner' : initialRole)
  const [name, setName] = useState('')
  const [company, setCompany] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [inviteChecking, setInviteChecking] = useState(Boolean(inviteToken))
  const [inviteError, setInviteError] = useState('')
  const [inviteInfo, setInviteInfo] = useState<{ owner_name: string; email: string; company: string; message: string } | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!inviteToken) return
    setInviteChecking(true)
    api
      .get<{ invitation: { owner_name: string; email: string; phone: string; company: string; message: string } }>(
        `/api/auth/invitations/validate/${encodeURIComponent(inviteToken)}`,
      )
      .then((res) => {
        setInviteInfo(res.invitation)
        setName(res.invitation.owner_name || '')
        setEmail(res.invitation.email || '')
        setPhone(res.invitation.phone || '')
        setCompany(res.invitation.company || '')
        setRole('owner')
      })
      .catch((err) => {
        setInviteError(err instanceof Error ? err.message : 'Invitation link is invalid or expired.')
      })
      .finally(() => setInviteChecking(false))
  }, [inviteToken])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (name.trim().length < 2) {
      setError('Full name must be at least 2 characters.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }
    setLoading(true)
    try {
      const res = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        company: company.trim(),
        role,
        inviteToken,
      })
      notify(res.verificationNotice || 'Account created!')
      onNavigate(dashboardPathForRole(res.user.role))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <button onClick={() => onNavigate('/')} className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#49657d] hover:text-[#17324d]">
            <ArrowLeft size={15} /> Back to GetGodowns
          </button>
          <img src={LOGO} alt="GetGodowns" className="h-9 object-contain" />
        </div>

        <div className="rounded-2xl border border-[#dce4e8] bg-white p-6 shadow-sm sm:p-8">
          {inviteToken ? (
            <div className="mb-5">
              <StatusPill tone="blue">Owner Invitation Registration</StatusPill>
              <h1 className="mt-2 text-[22px] font-semibold text-[#17324d]">Activate your Owner Workspace</h1>
              {inviteChecking && <p className="mt-2 text-[12px] text-[#74828c]">Validating invitation link...</p>}
              {inviteError && (
                <div className="mt-3 rounded-lg border border-[#f0c7c3] bg-[#f9e7e5] p-3 text-[12px] text-[#9e413b]">
                  {inviteError}
                </div>
              )}
              {inviteInfo && (
                <div className="mt-3 rounded-lg border border-[#cfe2dc] bg-[#eff8f4] p-3 text-[12px] text-[#176b5a]">
                  Invited as <strong>{inviteInfo.owner_name}</strong> ({inviteInfo.email}).
                  {inviteInfo.message && <p className="mt-1 text-[11px]">“{inviteInfo.message}”</p>}
                </div>
              )}
            </div>
          ) : (
            <div>
              <TinyLabel>Create Account</TinyLabel>
              <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.03em] text-[#17324d]">Register with GetGodowns</h1>
              <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-[#f2f5f6] p-1">
                <button
                  type="button"
                  onClick={() => setRole('customer')}
                  className={`rounded-lg py-2.5 text-[12px] font-semibold transition ${
                    role === 'customer' ? 'bg-white text-[#17324d] shadow-sm' : 'text-[#74828c]'
                  }`}
                >
                  Customer / Business
                </button>
                <button
                  type="button"
                  onClick={() => setRole('owner')}
                  className={`rounded-lg py-2.5 text-[12px] font-semibold transition ${
                    role === 'owner' ? 'bg-white text-[#17324d] shadow-sm' : 'text-[#74828c]'
                  }`}
                >
                  Warehouse Owner
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg border border-[#f0c7c3] bg-[#f9e7e5] px-3.5 py-2.5 text-[12px] text-[#9e413b]">
              {error}
            </div>
          )}

          {!inviteError && (
            <form onSubmit={submit} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[12px] font-semibold text-[#49657d]">Full Name *</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3.5 py-2.5 text-[13px] outline-none focus:border-[#2d6aa8]" />
                </div>
                <div>
                  <label className="text-[12px] font-semibold text-[#49657d]">Company / Organization</label>
                  <input value={company} onChange={(e) => setCompany(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3.5 py-2.5 text-[13px] outline-none focus:border-[#2d6aa8]" />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[12px] font-semibold text-[#49657d]">Email Address *</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={Boolean(inviteInfo)}
                    className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3.5 py-2.5 text-[13px] outline-none focus:border-[#2d6aa8] disabled:bg-[#f7f8f6]"
                  />
                </div>
                <div>
                  <label className="text-[12px] font-semibold text-[#49657d]">Phone Number</label>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98..." className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3.5 py-2.5 text-[13px] outline-none focus:border-[#2d6aa8]" />
                </div>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#49657d]">Password (min 8 characters) *</label>
                <div className="relative mt-1">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    className="w-full rounded-lg border border-[#dce4e8] px-3.5 py-2.5 pr-10 text-[13px] outline-none focus:border-[#2d6aa8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#74828c]"
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || inviteChecking}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1d8a78] px-4 py-3 text-[13px] font-semibold text-white hover:bg-[#176b5a] disabled:opacity-60"
              >
                {loading && <Loader2 size={15} className="animate-spin" />}
                {inviteToken ? 'Complete Owner Registration' : `Create ${role === 'owner' ? 'Owner' : 'Customer'} Account`}
              </button>
            </form>
          )}

          <div className="mt-5 border-t border-[#edf1f2] pt-4 text-center text-[12px] text-[#74828c]">
            Already have an account?{' '}
            <button onClick={() => onNavigate('/login')} className="font-semibold text-[#2d6aa8] hover:underline">
              Sign in here
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export function ForgotPasswordPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ message: string; resetLink?: string } | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await api.post<{ message: string; resetLink?: string }>('/api/auth/forgot-password', { email })
      setResult(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6] px-4 py-10">
      <div className="mx-auto max-w-md rounded-2xl border border-[#dce4e8] bg-white p-7 shadow-sm">
        <div className="flex items-center justify-between">
          <button onClick={() => onNavigate('/login')} className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#49657d]">
            <ArrowLeft size={14} /> Back to login
          </button>
          <img src={LOGO_ICON} alt="GetGodowns" className="h-8 w-8 rounded-lg border border-[#dce4e8] bg-white object-contain p-1" />
        </div>
        <div className="mt-5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#e5eef7] text-[#285e8f]">
          <KeyRound size={18} />
        </div>
        <h1 className="mt-3 text-[20px] font-semibold text-[#17324d]">Reset your password</h1>
        <p className="mt-1 text-[12px] text-[#74828c]">Enter your registered email address to generate a password reset link.</p>

        {error && <div className="mt-4 rounded-lg bg-[#f9e7e5] p-3 text-[12px] text-[#9e413b]">{error}</div>}
        {result && (
          <div className="mt-4 rounded-lg border border-[#cfe2dc] bg-[#eff8f4] p-3.5 text-[12px] text-[#176b5a]">
            <p>{result.message}</p>
            {result.resetLink && (
              <button
                onClick={() => onNavigate(result.resetLink!)}
                className="mt-2 inline-flex items-center gap-1 font-semibold text-[#17324d] underline"
              >
                Open password reset page
              </button>
            )}
          </div>
        )}

        <form onSubmit={submit} className="mt-5 space-y-4">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="name@company.com"
            className="w-full rounded-lg border border-[#dce4e8] px-3.5 py-2.5 text-[13px] outline-none focus:border-[#2d6aa8]"
          />
          <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#17324d] py-2.5 text-[13px] font-semibold text-white">
            {loading && <Loader2 size={14} className="animate-spin" />} Request reset link
          </button>
        </form>
      </div>
    </div>
  )
}

export function ResetPasswordPage({ token, onNavigate }: { token: string; onNavigate: (path: string) => void }) {
  const { notify } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setLoading(true)
    try {
      await api.post('/api/auth/reset-password', { token, password })
      notify('Password reset successful. Please sign in.')
      onNavigate('/login')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6] px-4 py-10">
      <div className="mx-auto max-w-md rounded-2xl border border-[#dce4e8] bg-white p-7 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <TinyLabel>Password Reset</TinyLabel>
          <img src={LOGO_ICON} alt="GetGodowns" className="h-8 w-8 rounded-lg border border-[#dce4e8] bg-white object-contain p-1" />
        </div>
        <h1 className="mt-1 text-[20px] font-semibold text-[#17324d]">Set a new password</h1>
        {error && <div className="mt-4 rounded-lg bg-[#f9e7e5] p-3 text-[12px] text-[#9e413b]">{error}</div>}
        <form onSubmit={submit} className="mt-5 space-y-4">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            placeholder="New password (min 8 characters)"
            className="w-full rounded-lg border border-[#dce4e8] px-3.5 py-2.5 text-[13px] outline-none"
          />
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
            placeholder="Confirm new password"
            className="w-full rounded-lg border border-[#dce4e8] px-3.5 py-2.5 text-[13px] outline-none"
          />
          <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1d8a78] py-2.5 text-[13px] font-semibold text-white">
            {loading && <Loader2 size={14} className="animate-spin" />} Save new password
          </button>
        </form>
      </div>
    </div>
  )
}
