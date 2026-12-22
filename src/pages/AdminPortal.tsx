import { useEffect, useMemo, useState } from 'react'
import {
  Activity, ArrowRight, BadgeCheck, Building2, CalendarDays, Check, CheckCircle2,
  ChevronRight, Copy, Database, Download, Edit3, ExternalLink, FileCheck2, Handshake,
  LayoutDashboard, Loader2, LogOut, MapPin, Menu, MessageSquare, PanelLeftClose,
  PanelLeftOpen, Plus, Search, Settings, ShieldCheck, SlidersHorizontal, Sparkles,
  Trash2, UserPlus, UserRound, Users, X, XCircle,
} from 'lucide-react'
import {
  ConfirmDialog, EmptyState, LOGO, LOGO_ICON, Modal, NotificationBell, ProfileSettingsModal,
  ProgressBar, SkeletonCards, StatusPill, TinyLabel,
} from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import type { DealStage, EnquiryStatus, PropertyDocument, PropertyImage, Tone, VerificationTier } from '../types'

type AdminTab = 'dashboard' | 'properties' | 'verification' | 'owners' | 'customers' | 'enquiries' | 'crm' | 'team'

const ENQUIRY_STATUSES: EnquiryStatus[] = [
  'New', 'Under Review', 'Matching', 'Shortlisted', 'Site Visit Scheduled',
  'Negotiation', 'Converted', 'Closed', 'Cancelled',
]

const DEAL_STAGES: DealStage[] = [
  'New Lead', 'Requirement Confirmed', 'Property Matched', 'Site Visit',
  'Negotiation', 'Deal Won', 'Deal Lost',
]

const tierMeta: Record<VerificationTier, { meaning: string; tone: Tone }> = {
  T0: { meaning: 'Raw lead', tone: 'slate' },
  T1: { meaning: 'Identity captured', tone: 'slate' },
  T2: { meaning: 'Owner verified', tone: 'blue' },
  T3: { meaning: 'Site visited', tone: 'green' },
  T4: { meaning: 'Docs checked', tone: 'green' },
  T5: { meaning: 'Customer-ready', tone: 'green' },
}

type AdminProperty = {
  id: string
  owner_id: string | null
  name: string
  owner_name: string
  company_name: string
  contact_number: string
  contact_email: string
  address: string
  city: string
  state: string
  pin_code: string
  cluster: string
  micro_market: string
  area: number
  rent: number
  clear_height: string
  clear_height_ft: number
  loading_docks: number
  dock_label: string
  fire_safety: string
  warehouse_category: string
  property_type: string
  availability: 'Available' | 'Hold' | 'Leased'
  approval_status: 'Pending Verification' | 'Approved' | 'Rejected' | 'Archived'
  verification_tier: VerificationTier
  owner_consent_status: 'Consent signed' | 'Consent pending' | 'No response'
  last_confirmed: string
  lastConfirmedLabel: string
  updatedDaysAgo: number
  notes: string
  public_summary: string
  is_featured: number
  verifier_name?: string
  images: PropertyImage[]
  documents: PropertyDocument[]
  history: { id: string; stage: string; from_tier: string; to_tier: string; status: string; notes: string; actor_name: string; created_at: string }[]
}

export function AdminPortal({
  subPath,
  onNavigate,
}: {
  subPath: string
  onNavigate: (path: string) => void
}) {
  const { user, logout, notify, refreshNotifications } = useAuth()
  const initialTab = (['properties', 'verification', 'owners', 'customers', 'enquiries', 'crm', 'team'].includes(subPath) ? subPath : 'dashboard') as AdminTab
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [globalQuery, setGlobalQuery] = useState('')

  useEffect(() => {
    const next = (['properties', 'verification', 'owners', 'customers', 'enquiries', 'crm', 'team'].includes(subPath) ? subPath : 'dashboard') as AdminTab
    setActiveTab(next)
  }, [subPath])

  const goTab = (tab: AdminTab) => {
    setActiveTab(tab)
    setMobileMenu(false)
    onNavigate(tab === 'dashboard' ? '/admin' : `/admin/${tab}`)
  }

  const can = (perm: keyof NonNullable<typeof user>['permissions']) => {
    if (!user) return false
    if (user.role === 'admin') return true
    return Boolean(user.permissions?.[perm])
  }

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard; show: boolean }[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard, show: true },
    { id: 'properties', label: 'Properties', icon: Building2, show: true },
    { id: 'verification', label: 'Verification T0–T5', icon: ShieldCheck, show: true },
    { id: 'owners', label: 'Owners & Invites', icon: UserRound, show: true },
    { id: 'customers', label: 'Customers & Visits', icon: Users, show: true },
    { id: 'enquiries', label: 'Enquiries & Matching', icon: MessageSquare, show: true },
    { id: 'crm', label: 'Brokerage CRM', icon: Handshake, show: can('can_manage_deals') },
    { id: 'team', label: 'Team & Audit Logs', icon: SlidersHorizontal, show: user?.role === 'admin' },
  ]

  return (
    <div className="min-h-screen bg-[#f7f8f6] text-[#17324d]">
      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className={`${sidebarOpen ? 'w-[250px]' : 'w-[76px]'} sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[#dce4e8] bg-[#fbfcfb] transition-all duration-200 lg:flex`}>
          <div className={`flex h-[76px] items-center ${sidebarOpen ? 'justify-between px-4' : 'justify-center'} border-b border-[#e5eaec]`}>
            {sidebarOpen ? (
              <button onClick={() => goTab('dashboard')} className="flex items-center">
                <img src={LOGO} alt="GetGodowns · Space Made Simple" className="h-10 w-auto max-w-[175px] object-contain object-left" />
              </button>
            ) : (
              <button onClick={() => goTab('dashboard')} title="GetGodowns" className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg border border-[#dce4e8] bg-white p-1">
                <img src={LOGO_ICON} alt="GetGodowns" className="h-full w-full object-contain" />
              </button>
            )}
            {sidebarOpen && (
              <button onClick={() => setSidebarOpen(false)} className="rounded-md p-1.5 text-[#83909a] hover:bg-[#edf3f6]">
                <PanelLeftClose size={16} />
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-5">
            {sidebarOpen && <TinyLabel>Operations Console</TinyLabel>}
            <nav className="mt-3 space-y-1">
              {navItems.filter((i) => i.show).map((item) => {
                const Icon = item.icon
                const active = item.id === activeTab
                return (
                  <button
                    key={item.id}
                    onClick={() => goTab(item.id)}
                    title={!sidebarOpen ? item.label : undefined}
                    className={`flex w-full items-center rounded-lg text-left transition ${
                      sidebarOpen ? 'gap-3 px-3 py-2.5' : 'justify-center px-2 py-3'
                    } ${active ? 'bg-[#e7eff5] text-[#17324d]' : 'text-[#687985] hover:bg-[#f0f4f5] hover:text-[#17324d]'}`}
                  >
                    <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                    {sidebarOpen && <span className="flex-1 text-[12px] font-medium">{item.label}</span>}
                  </button>
                )
              })}
            </nav>

            {sidebarOpen && (
              <div className="mt-6 border-t border-[#e8edef] pt-4">
                <button
                  onClick={() => onNavigate('/')}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[12px] font-medium text-[#2d6aa8] hover:bg-[#edf3f6]"
                >
                  <ExternalLink size={14} /> View Public Website
                </button>
              </div>
            )}
          </div>

          {sidebarOpen && (
            <div className="border-t border-[#e5eaec] p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#dbe8ef] text-[11px] font-bold text-[#285e8f]">
                  {user?.name?.split(' ').map((p) => p[0]).join('').slice(0, 2)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-semibold text-[#17324d]">{user?.name}</div>
                  <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#87939c]">{user?.role}</div>
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-[#dce4e8] bg-[#fbfcfb]/95 px-4 backdrop-blur sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button onClick={() => setMobileMenu((v) => !v)} className="rounded-md p-2 text-[#74828c] hover:bg-[#edf3f6] lg:hidden">
                <Menu size={18} />
              </button>
              {!sidebarOpen && (
                <button onClick={() => setSidebarOpen(true)} className="hidden rounded-md p-2 text-[#74828c] hover:bg-[#edf3f6] lg:block">
                  <PanelLeftOpen size={18} />
                </button>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#83909a]">
                  <span>GetGodowns Admin</span>
                  <ChevronRight size={12} />
                  <span className="truncate text-[#49657d]">{navItems.find((n) => n.id === activeTab)?.label}</span>
                </div>
                <h1 className="mt-0.5 truncate text-[17px] font-semibold tracking-[-0.02em] text-[#17324d]">
                  {navItems.find((n) => n.id === activeTab)?.label}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden items-center gap-2 rounded-lg border border-[#dce4e8] bg-white px-3 py-2 sm:flex sm:w-[220px]">
                <Search size={14} className="text-[#91a0aa]" />
                <input
                  value={globalQuery}
                  onChange={(e) => {
                    setGlobalQuery(e.target.value)
                    if (activeTab === 'dashboard' && e.target.value.trim()) goTab('properties')
                  }}
                  placeholder="Quick search properties..."
                  className="w-full bg-transparent text-[12px] outline-none"
                />
              </div>
              <NotificationBell
                onNavigate={(p) => {
                  refreshNotifications()
                  if (p.includes('properties')) goTab('properties')
                  else if (p.includes('owners')) goTab('owners')
                  else if (p.includes('crm')) goTab('crm')
                  else goTab('enquiries')
                }}
              />
              <button onClick={() => setProfileOpen(true)} className="rounded-lg border border-[#dce4e8] bg-white p-2.5 text-[#49657d] hover:bg-[#f2f5f6]" title="Settings">
                <Settings size={16} />
              </button>
              <button
                onClick={async () => {
                  await logout()
                  notify('Logged out')
                  onNavigate('/')
                }}
                className="rounded-lg border border-[#dce4e8] bg-white p-2.5 text-[#49657d] hover:bg-[#f9e7e5] hover:text-[#9e413b]"
                title="Logout"
              >
                <LogOut size={16} />
              </button>
            </div>
          </header>

          {mobileMenu && (
            <div className="border-b border-[#dce4e8] bg-white p-3 lg:hidden">
              <div className="grid grid-cols-2 gap-1.5">
                {navItems.filter((i) => i.show).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => goTab(item.id)}
                    className={`rounded-lg px-3 py-2 text-left text-[12px] font-semibold ${
                      item.id === activeTab ? 'bg-[#17324d] text-white' : 'bg-[#f7f8f6] text-[#49657d]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mx-auto max-w-[1480px] px-4 py-7 sm:px-8">
            {activeTab === 'dashboard' && <OverviewSection onGoTab={goTab} onNavigate={onNavigate} />}
            {activeTab === 'properties' && <PropertiesSection initialQuery={globalQuery} onNavigate={onNavigate} />}
            {activeTab === 'verification' && <VerificationSection />}
            {activeTab === 'owners' && <OwnersSection />}
            {activeTab === 'customers' && <CustomersSection />}
            {activeTab === 'enquiries' && <EnquiriesSection onConverted={() => goTab('crm')} />}
            {activeTab === 'crm' && <CrmSection />}
            {activeTab === 'team' && <TeamAuditSection />}
          </div>
        </main>
      </div>

      <ProfileSettingsModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  )
}

function OverviewSection({ onGoTab, onNavigate }: { onGoTab: (tab: AdminTab) => void; onNavigate: (path: string) => void }) {
  const [data, setData] = useState<{
    stats: Record<string, number>
    tierBreakdown: { tier: VerificationTier; count: number }[]
    clusters: { name: string; records: number; verified: number }[]
    priorityProperties: {
      id: string; name: string; cluster: string; city: string; area: number; rent: number;
      availability: string; approval_status: string; verification_tier: VerificationTier;
      owner_consent_status: string; lastConfirmedLabel: string; updatedDaysAgo: number; primary_image?: string
    }[]
    recentActivity: { id: string; actor_name: string; action: string; entity_id: string; details: string; created_at: string }[]
  } | null>(null)

  useEffect(() => {
    api.get<NonNullable<typeof data>>('/api/admin/overview').then(setData).catch(() => {})
  }, [])

  if (!data) return <SkeletonCards count={6} />
  const s = data.stats

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#dce4e8] bg-gradient-to-r from-[#17324d] via-[#1d3f60] to-[#234d74] p-6 text-white shadow-sm lg:flex-row lg:items-center">
        <div>
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9ec2df]">
            Operations Command · Bhiwandi &amp; MMR
          </div>
          <h2 className="mt-1.5 text-[22px] font-semibold tracking-[-0.03em]">
            Inventory, verification, and brokerage pipeline
          </h2>
          <p className="mt-1 text-[12px] text-[#c7d9e8]">
            {s.verifiedProperties} of {s.totalProperties} properties are T3–T5 verified ({s.freshnessPct}% reconfirmed within 45 days).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => onGoTab('properties')} className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-white/20">
            <Plus size={14} /> Manage Properties
          </button>
          <button onClick={() => onGoTab('owners')} className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-white/20">
            <UserPlus size={14} /> Invite Owner
          </button>
          <button onClick={() => onGoTab('verification')} className="inline-flex items-center gap-1.5 rounded-lg bg-[#1d8a78] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#176b5a]">
            <ShieldCheck size={14} /> Verification Queue ({s.pendingVerification} pending)
          </button>
          <button onClick={() => onNavigate('/warehouses')} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-[12px] font-semibold text-[#17324d] hover:bg-[#edf3f6]">
            <ExternalLink size={14} /> Public Catalog
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          ['Total Properties', s.totalProperties, `${s.freshnessPct}% fresh <45d`, 'blue', 'properties'],
          ['Verified Properties', s.verifiedProperties, `${s.t5Ready} at T5 ready`, 'green', 'verification'],
          ['Pending Verification', s.pendingVerification, 'Awaiting approval', 'amber', 'properties'],
          ['Active Owners', s.activeOwners, `${s.pendingInvitations} ${s.pendingInvitations === 1 ? 'invite' : 'invites'} pending`, 'blue', 'owners'],
          ['Total Customers', s.totalCustomers, 'Registered accounts', 'slate', 'customers'],
          ['Open Enquiries', s.openEnquiries, `${s.newEnquiries} brand new`, 'amber', 'enquiries'],
          ['Active Deals', s.activeDeals, `₹${Math.round(s.expectedPipeline / 100000 * 10) / 10}L expected`, 'blue', 'crm'],
          ['Site Visits', s.siteVisitsCount, 'Requested / Scheduled', 'green', 'customers'],
          ['Closed Deals', s.closedDeals, 'Won leases', 'green', 'crm'],
          ['Brokerage Revenue', `₹${(s.brokerageRevenue / 100000).toFixed(2)}L`, 'Collected fees', 'green', 'crm'],
        ].map(([label, val, sub, tone, tab]) => (
          <button
            key={String(label)}
            onClick={() => onGoTab(tab as AdminTab)}
            className="rounded-xl border border-[#dce4e8] bg-white p-4 text-left transition hover:border-[#2d6aa8]"
          >
            <TinyLabel>{label}</TinyLabel>
            <div className="mt-3 text-[25px] font-semibold tracking-[-0.04em] text-[#17324d]">{val}</div>
            <div className="mt-1 flex items-center justify-between">
              <span className={`text-[10px] font-semibold ${tone === 'amber' ? 'text-[#a3711d]' : tone === 'green' ? 'text-[#1d8a78]' : 'text-[#285e8f]'}`}>
                {sub}
              </span>
              <ChevronRight size={13} className="text-[#a0abb1]" />
            </div>
          </button>
        ))}
      </div>

      {/* Priority Properties Table */}
      <section className="overflow-hidden rounded-xl border border-[#dce4e8] bg-white">
        <div className="flex items-center justify-between border-b border-[#e8edef] px-5 py-4">
          <div>
            <TinyLabel>Priority Queue</TinyLabel>
            <h2 className="mt-1 text-[15px] font-semibold text-[#17324d]">Properties &amp; Live Listing Previews</h2>
          </div>
          <button onClick={() => onGoTab('properties')} className="text-[12px] font-semibold text-[#2d6aa8] hover:underline">
            Open all properties
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left">
            <thead className="bg-[#fafbfb] font-mono text-[9px] uppercase tracking-[0.1em] text-[#8a979f]">
              <tr>
                <th className="px-5 py-3">Property</th>
                <th className="px-3 py-3">Micro-market</th>
                <th className="px-3 py-3">Specs</th>
                <th className="px-3 py-3">Verification</th>
                <th className="px-3 py-3">Freshness</th>
                <th className="px-5 py-3 text-right">Preview / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf1f2]">
              {data.priorityProperties.map((p) => {
                const isPublic = p.approval_status === 'Approved' && ['T3', 'T4', 'T5'].includes(p.verification_tier) && p.owner_consent_status === 'Consent signed'
                return (
                  <tr key={p.id} className="hover:bg-[#fafcfc]">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <img src={p.primary_image || '/assets/warehouses/warehouse-1.jpg'} alt={p.name} className="h-10 w-14 rounded-lg object-cover bg-[#edf3f6]" />
                        <div>
                          <div className="text-[12px] font-semibold text-[#17324d]">{p.name}</div>
                          <div className="font-mono text-[10px] text-[#83909a]">{p.id} · {p.availability}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[12px] text-[#49657d]">{p.cluster}, {p.city}</td>
                    <td className="px-3 py-3 font-mono text-[11px] text-[#17324d]">
                      {p.area.toLocaleString('en-IN')} sq ft · ₹{p.rent}/sq ft
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <StatusPill tone={tierMeta[p.verification_tier]?.tone || 'slate'}>{p.verification_tier}</StatusPill>
                        <StatusPill tone={p.approval_status === 'Approved' ? 'green' : 'amber'} dot={false}>{p.approval_status}</StatusPill>
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px]">
                      <span className={p.updatedDaysAgo > 45 ? 'text-[#c45a52] font-semibold' : 'text-[#176b5a]'}>
                        {p.updatedDaysAgo}d ago
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {isPublic ? (
                          <button
                            onClick={() => onNavigate(`/warehouses/${p.id}`)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#cbd9e1] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#285e8f] hover:bg-[#edf3f6]"
                          >
                            <ExternalLink size={12} /> Public Preview
                          </button>
                        ) : (
                          <button
                            onClick={() => onGoTab('verification')}
                            className="rounded-lg bg-[#17324d] px-2.5 py-1.5 text-[11px] font-semibold text-white"
                          >
                            Verify Now
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#dce4e8] bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <TinyLabel>T0–T5 Ladder Distribution</TinyLabel>
              <h2 className="mt-1 text-[15px] font-semibold text-[#17324d]">Property Verification Coverage</h2>
            </div>
            <button onClick={() => onGoTab('verification')} className="text-[12px] font-semibold text-[#2d6aa8] hover:underline">Open Queue</button>
          </div>
          <div className="mt-4 space-y-3">
            {data.tierBreakdown.map((t) => {
              const pct = s.totalProperties ? Math.round((t.count / s.totalProperties) * 100) : 0
              return (
                <div key={t.tier}>
                  <div className="mb-1 flex justify-between text-[12px]">
                    <span className="font-semibold text-[#49657d]">{t.tier} · {tierMeta[t.tier].meaning}</span>
                    <span className="font-mono text-[11px] text-[#74828c]">{t.count} ({pct}%)</span>
                  </div>
                  <ProgressBar value={pct} tone={tierMeta[t.tier].tone} />
                </div>
              )
            })}
          </div>
        </section>

        <section className="rounded-xl border border-[#dce4e8] bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <TinyLabel>Cluster Coverage</TinyLabel>
              <h2 className="mt-1 text-[15px] font-semibold text-[#17324d]">Micro-Market Depth</h2>
            </div>
            <MapPin size={16} className="text-[#74828c]" />
          </div>
          <div className="mt-4 space-y-3">
            {data.clusters.map((c) => {
              const pct = c.records ? Math.round((c.verified / c.records) * 100) : 0
              return (
                <div key={c.name}>
                  <div className="mb-1 flex justify-between text-[12px]">
                    <span className="font-semibold text-[#49657d]">{c.name}</span>
                    <span className="font-mono text-[11px] text-[#74828c]">{c.verified}/{c.records} T3+ verified</span>
                  </div>
                  <ProgressBar value={pct} tone={pct >= 60 ? 'green' : 'blue'} />
                </div>
              )
            })}
          </div>
        </section>
      </div>

      <section className="rounded-xl border border-[#dce4e8] bg-white">
        <div className="flex items-center justify-between border-b border-[#e8edef] px-5 py-4">
          <div>
            <TinyLabel>System Audit Feed</TinyLabel>
            <h2 className="mt-1 text-[15px] font-semibold text-[#17324d]">Recent Platform Activity</h2>
          </div>
          <Activity size={16} className="text-[#1d8a78]" />
        </div>
        <div className="divide-y divide-[#edf1f2]">
          {data.recentActivity.map((a) => (
            <div key={a.id} className="flex flex-col justify-between gap-2 px-5 py-3 sm:flex-row sm:items-center">
              <div>
                <span className="font-mono text-[10px] font-semibold text-[#2d6aa8]">{a.action}</span>
                <span className="mx-2 text-[#cbd9e1]">·</span>
                <span className="text-[12px] font-semibold text-[#17324d]">{a.entity_id}</span>
                <span className="ml-2 text-[12px] text-[#74828c]">{a.details}</span>
              </div>
              <div className="font-mono text-[10px] text-[#9aa6ad]">
                {a.actor_name} · {new Date(a.created_at).toLocaleString('en-IN')}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function PropertiesSection({ initialQuery, onNavigate }: { initialQuery: string; onNavigate: (path: string) => void }) {
  const { notify, user } = useAuth()
  const [properties, setProperties] = useState<AdminProperty[]>([])
  const [owners, setOwners] = useState<{ id: string; name: string; company: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState(initialQuery)
  const [approvalFilter, setApprovalFilter] = useState('All')
  const [tierFilter, setTierFilter] = useState('All')

  const [selected, setSelected] = useState<AdminProperty | null>(null)
  const [formOpen, setFormOpen] = useState<{ open: boolean; editing: AdminProperty | null }>({ open: false, editing: null })
  const [rejectTarget, setRejectTarget] = useState<AdminProperty | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [archiveTarget, setArchiveTarget] = useState<AdminProperty | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const [pRes, oRes] = await Promise.all([
        api.get<{ properties: AdminProperty[] }>('/api/admin/properties'),
        api.get<{ owners: typeof owners }>('/api/admin/owners'),
      ])
      setProperties(pRes.properties)
      setOwners(oRes.owners)
      if (selected) {
        const updated = pRes.properties.find((x) => x.id === selected.id) || null
        setSelected(updated)
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load properties', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  useEffect(() => {
    setQ(initialQuery)
  }, [initialQuery])

  const filtered = useMemo(() => {
    const needle = q.toLowerCase().trim()
    return properties.filter((p) => {
      if (needle && ![p.id, p.name, p.cluster, p.micro_market, p.city, p.owner_name].some((v) => String(v || '').toLowerCase().includes(needle))) {
        return false
      }
      if (approvalFilter !== 'All' && p.approval_status !== approvalFilter) return false
      if (tierFilter !== 'All' && p.verification_tier !== tierFilter) return false
      return true
    })
  }, [properties, q, approvalFilter, tierFilter])

  const approveProperty = async (p: AdminProperty) => {
    try {
      await api.post(`/api/admin/properties/${p.id}/approve`, { promoteToT3: false })
      notify(`${p.id} approved`)
      await load()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Approval failed', 'error')
    }
  }

  const submitReject = async () => {
    if (!rejectTarget) return
    try {
      await api.post(`/api/admin/properties/${rejectTarget.id}/reject`, { reason: rejectReason })
      notify(`${rejectTarget.id} marked Rejected`)
      setRejectTarget(null)
      setRejectReason('')
      await load()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Reject failed', 'error')
    }
  }

  const confirmArchive = async () => {
    if (!archiveTarget) return
    try {
      await api.delete(`/api/admin/properties/${archiveTarget.id}`)
      notify(`${archiveTarget.id} archived`)
      setArchiveTarget(null)
      setSelected(null)
      await load()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Archive failed', 'error')
    }
  }

  const updateAvailability = async (p: AdminProperty, availability: 'Available' | 'Hold' | 'Leased') => {
    try {
      await api.patch(`/api/admin/properties/${p.id}`, { availability })
      notify(`${p.id} availability -> ${availability}`)
      await load()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update availability', 'error')
    }
  }

  const canManage = user?.role === 'admin' || user?.permissions?.can_manage_properties

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <TinyLabel>Property Database ({filtered.length})</TinyLabel>
          <p className="mt-1 text-[12px] text-[#74828c]">Approve submissions, manage availability, upload documents, and inspect property history.</p>
        </div>
        <div className="flex gap-2">
          <a href="/api/admin/export/properties" className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce4e8] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#49657d] hover:bg-[#f7f8f6]">
            <Download size={14} /> Export CSV
          </a>
          {canManage && (
            <button onClick={() => setFormOpen({ open: true, editing: null })} className="inline-flex items-center gap-1.5 rounded-lg bg-[#17324d] px-3.5 py-2 text-[12px] font-semibold text-white">
              <Plus size={14} /> Add Property
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#dce4e8] bg-white p-4">
        <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-[#dce4e8] bg-[#fafbfb] px-3 py-2">
          <Search size={14} className="text-[#91a0aa]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ID, name, cluster, owner..." className="w-full bg-transparent text-[12px] outline-none" />
        </div>
        <select value={approvalFilter} onChange={(e) => setApprovalFilter(e.target.value)} className="rounded-lg border border-[#dce4e8] bg-white px-3 py-2 text-[12px]">
          <option value="All">All Approvals</option>
          <option value="Pending Verification">Pending Verification</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>
        <select value={tierFilter} onChange={(e) => setTierFilter(e.target.value)} className="rounded-lg border border-[#dce4e8] bg-white px-3 py-2 text-[12px]">
          <option value="All">All Tiers (T0–T5)</option>
          {(['T0', 'T1', 'T2', 'T3', 'T4', 'T5'] as VerificationTier[]).map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {loading ? (
        <SkeletonCards count={3} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No properties found" description="Adjust search filters or add a new warehouse record." />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#dce4e8] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left">
              <thead className="border-b border-[#e8edef] bg-[#fafbfb] font-mono text-[9px] uppercase tracking-[0.1em] text-[#8a979f]">
                <tr>
                  <th className="px-4 py-3">Property / ID</th>
                  <th className="px-3 py-3">Location</th>
                  <th className="px-3 py-3">Area &amp; Rent</th>
                  <th className="px-3 py-3">Approval</th>
                  <th className="px-3 py-3">Tier &amp; Consent</th>
                  <th className="px-3 py-3">Availability</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1f2]">
                {filtered.map((p) => (
                  <tr key={p.id} onClick={() => setSelected(p)} className="cursor-pointer hover:bg-[#fafcfc]">
                    <td className="px-4 py-3.5">
                      <div className="text-[12px] font-semibold text-[#17324d]">{p.name}</div>
                      <div className="mt-0.5 font-mono text-[10px] text-[#83909a]">{p.id} · {p.owner_name || 'Owner TBD'}</div>
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="text-[12px] text-[#49657d]">{p.cluster}</div>
                      <div className="text-[10px] text-[#9aa6ad]">{p.city}</div>
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="font-mono text-[11px] font-semibold text-[#17324d]">{p.area.toLocaleString('en-IN')} sq ft</div>
                      <div className="text-[11px] text-[#74828c]">₹{p.rent}/sq ft</div>
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusPill tone={p.approval_status === 'Approved' ? 'green' : p.approval_status === 'Rejected' ? 'red' : 'amber'}>
                        {p.approval_status}
                      </StatusPill>
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusPill tone={tierMeta[p.verification_tier]?.tone || 'slate'}>{p.verification_tier}</StatusPill>
                      <div className="mt-1 text-[10px] text-[#83909a]">{p.owner_consent_status}</div>
                    </td>
                    <td className="px-3 py-3.5" onClick={(e) => e.stopPropagation()}>
                      <select
                        disabled={!canManage}
                        value={p.availability}
                        onChange={(e) => updateAvailability(p, e.target.value as 'Available' | 'Hold' | 'Leased')}
                        className="rounded-lg border border-[#dce4e8] bg-white px-2 py-1 text-[11px] font-semibold text-[#49657d]"
                      >
                        <option value="Available">Available</option>
                        <option value="Hold">Hold</option>
                        <option value="Leased">Leased</option>
                      </select>
                    </td>
                    <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5">
                        {p.approval_status === 'Approved' && ['T3', 'T4', 'T5'].includes(p.verification_tier) && p.owner_consent_status === 'Consent signed' && (
                          <button onClick={() => onNavigate(`/warehouses/${p.id}`)} className="rounded-md border border-[#cbd9e1] px-2 py-1 text-[11px] font-semibold text-[#285e8f]" title="Public Preview">
                            <ExternalLink size={12} />
                          </button>
                        )}
                        {canManage && p.approval_status !== 'Approved' && (
                          <button onClick={() => approveProperty(p)} className="rounded-md bg-[#e4f3ee] px-2.5 py-1 text-[11px] font-semibold text-[#176b5a]">
                            Approve
                          </button>
                        )}
                        {canManage && p.approval_status !== 'Rejected' && (
                          <button onClick={() => setRejectTarget(p)} className="rounded-md bg-[#f9e7e5] px-2.5 py-1 text-[11px] font-semibold text-[#9e413b]">
                            Reject
                          </button>
                        )}
                        {canManage && (
                          <button onClick={() => setFormOpen({ open: true, editing: p })} className="rounded-md border border-[#dce4e8] p-1.5 text-[#49657d]" title="Edit">
                            <Edit3 size={13} />
                          </button>
                        )}
                        {canManage && (
                          <button onClick={() => setArchiveTarget(p)} className="rounded-md border border-[#f0c7c3] p-1.5 text-[#9e413b]" title="Archive">
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Property Detail Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button onClick={() => setSelected(null)} className="absolute inset-0 bg-[#17324d]/25 backdrop-blur-[1px]" aria-label="Close" />
          <aside className="relative flex h-full w-full max-w-[540px] flex-col overflow-y-auto border-l border-[#dce4e8] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#e8edef] pb-4">
              <div>
                <TinyLabel>Property Record · {selected.id}</TinyLabel>
                <h2 className="mt-1 text-[20px] font-semibold text-[#17324d]">{selected.name}</h2>
                <div className="mt-1 text-[12px] text-[#74828c]">{selected.micro_market} · {selected.city}</div>
              </div>
              <button onClick={() => setSelected(null)} className="rounded-lg p-1.5 text-[#74828c] hover:bg-[#edf3f6]"><X size={18} /></button>
            </div>

            {selected.images?.[0] && (
              <img src={selected.images[0].file_path} alt={selected.name} className="mt-4 h-44 w-full rounded-xl object-cover" />
            )}

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-[#f7f8f6] p-3"><TinyLabel>Area</TinyLabel><div className="mt-1 text-[13px] font-semibold">{selected.area.toLocaleString('en-IN')} sq ft</div></div>
              <div className="rounded-lg bg-[#f7f8f6] p-3"><TinyLabel>Rent</TinyLabel><div className="mt-1 text-[13px] font-semibold">₹{selected.rent} / sq ft</div></div>
              <div className="rounded-lg bg-[#f7f8f6] p-3"><TinyLabel>Clear Height</TinyLabel><div className="mt-1 text-[13px] font-semibold">{selected.clear_height}</div></div>
              <div className="rounded-lg bg-[#f7f8f6] p-3"><TinyLabel>Docks</TinyLabel><div className="mt-1 text-[13px] font-semibold">{selected.dock_label}</div></div>
            </div>

            <div className="mt-5">
              <TinyLabel>Private Owner &amp; Internal Notes</TinyLabel>
              <div className="mt-2 rounded-xl border border-[#dce4e8] bg-[#fafbfb] p-4 text-[12px]">
                <div><strong>Owner:</strong> {selected.owner_name} ({selected.company_name})</div>
                <div className="mt-1"><strong>Contact:</strong> {selected.contact_number || 'N/A'} · {selected.contact_email || 'N/A'}</div>
                <div className="mt-1"><strong>Mandate:</strong> {selected.owner_consent_status}</div>
                <p className="mt-2 text-[#49657d]">{selected.notes || 'No internal notes.'}</p>
              </div>
            </div>

            <div className="mt-5">
              <TinyLabel>Private Documents ({selected.documents?.length || 0})</TinyLabel>
              <div className="mt-2 space-y-1.5">
                {selected.documents?.length ? selected.documents.map((d) => (
                  <a key={d.id} href={`/api/documents/${d.id}/download`} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] text-[#285e8f] hover:bg-[#f4f8fa]">
                    <span><FileCheck2 size={13} className="mr-1.5 inline" /> {d.doc_type}: {d.original_name}</span>
                    <Download size={13} />
                  </a>
                )) : <div className="text-[12px] text-[#74828c]">No private documents uploaded yet.</div>}
              </div>
            </div>

            <div className="mt-5">
              <TinyLabel>Audit History</TinyLabel>
              <div className="mt-2 space-y-2">
                {selected.history?.map((h) => (
                  <div key={h.id} className="rounded-lg border border-[#edf1f2] p-3 text-[11px]">
                    <div className="flex justify-between font-semibold text-[#17324d]">
                      <span>{h.stage} ({h.from_tier} → {h.to_tier})</span>
                      <span className="font-mono text-[10px] text-[#83909a]">{new Date(h.created_at).toLocaleDateString('en-IN')}</span>
                    </div>
                    <p className="mt-1 text-[#74828c]">{h.notes} — {h.actor_name}</p>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Add/Edit Property Modal */}
      <AdminPropertyModal
        open={formOpen.open}
        editing={formOpen.editing}
        owners={owners}
        onClose={() => setFormOpen({ open: false, editing: null })}
        onSaved={async () => {
          setFormOpen({ open: false, editing: null })
          await load()
        }}
      />

      {/* Reject Reason Modal */}
      <Modal open={Boolean(rejectTarget)} onClose={() => setRejectTarget(null)} title={`Reject ${rejectTarget?.id}`} eyebrow="Verification Feedback" maxWidth="max-w-md">
        <textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={3} placeholder="Explain what documents or details need correction..." className="w-full rounded-lg border border-[#dce4e8] p-3 text-[12px]" />
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={() => setRejectTarget(null)} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
          <button onClick={submitReject} className="rounded-lg bg-[#c45a52] px-4 py-2 text-[12px] font-semibold text-white">Confirm Reject</button>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={`Archive ${archiveTarget?.id}?`}
        message={`This removes "${archiveTarget?.name}" from active listings and public search while keeping historical audit records intact.`}
        confirmLabel="Archive Property"
        destructive
        onCancel={() => setArchiveTarget(null)}
        onConfirm={confirmArchive}
      />
    </div>
  )
}

function AdminPropertyModal({
  open,
  editing,
  owners,
  onClose,
  onSaved,
}: {
  open: boolean
  editing: AdminProperty | null
  owners: { id: string; name: string; company: string }[]
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const { notify } = useAuth()
  const [name, setName] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [contactNumber, setContactNumber] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('Bhiwandi')
  const [cluster, setCluster] = useState('Mankoli')
  const [area, setArea] = useState('25000')
  const [rent, setRent] = useState('20')
  const [clearHeightFt, setClearHeightFt] = useState('32')
  const [loadingDocks, setLoadingDocks] = useState('6')
  const [warehouseCategory, setWarehouseCategory] = useState('Grade A')
  const [propertyType, setPropertyType] = useState('PEB Shed')
  const [ownerConsentStatus, setOwnerConsentStatus] = useState('Consent pending')
  const [isFeatured, setIsFeatured] = useState(false)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    if (editing) {
      setName(editing.name)
      setOwnerId(editing.owner_id || '')
      setOwnerName(editing.owner_name)
      setContactNumber(editing.contact_number)
      setAddress(editing.address)
      setCity(editing.city)
      setCluster(editing.cluster)
      setArea(String(editing.area))
      setRent(String(editing.rent))
      setClearHeightFt(String(editing.clear_height_ft || 30))
      setLoadingDocks(String(editing.loading_docks || 4))
      setWarehouseCategory(editing.warehouse_category)
      setPropertyType(editing.property_type)
      setOwnerConsentStatus(editing.owner_consent_status)
      setIsFeatured(Boolean(editing.is_featured))
      setNotes(editing.notes)
    } else {
      setName('')
      setOwnerId('')
      setOwnerName('')
      setContactNumber('')
      setAddress('')
      setCity('Bhiwandi')
      setCluster('Mankoli')
      setArea('25000')
      setRent('20')
      setClearHeightFt('32')
      setLoadingDocks('6')
      setWarehouseCategory('Grade A')
      setPropertyType('PEB Shed')
      setOwnerConsentStatus('Consent pending')
      setIsFeatured(false)
      setNotes('')
    }
  }, [open, editing])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        name,
        ownerId,
        ownerName,
        contactNumber,
        address,
        city,
        cluster,
        microMarket: `${cluster} · ${city}`,
        area: Number(area),
        rent: Number(rent),
        clearHeightFt: Number(clearHeightFt),
        loadingDocks: Number(loadingDocks),
        warehouseCategory,
        propertyType,
        ownerConsentStatus,
        isFeatured,
        notes,
      }
      if (editing) {
        await api.patch(`/api/admin/properties/${editing.id}`, payload)
        notify(`Updated ${editing.id}`)
      } else {
        await api.post('/api/admin/properties', payload)
        notify(`Property added to database`)
      }
      await onSaved()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? `Edit Property · ${editing.id}` : 'Add Property to Database'} eyebrow="Admin Inventory" maxWidth="max-w-2xl">
      <form onSubmit={submit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Property Name *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          <select
            value={ownerId}
            onChange={(e) => {
              setOwnerId(e.target.value)
              const o = owners.find((x) => x.id === e.target.value)
              if (o) setOwnerName(o.name)
            }}
            className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]"
          >
            <option value="">Link Registered Owner (Optional)</option>
            {owners.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.company || o.id})</option>)}
          </select>
          <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Owner Contact Name" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          <input value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} placeholder="Owner Phone" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Full Address" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          <div className="grid grid-cols-2 gap-2">
            <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={cluster} onChange={(e) => setCluster(e.target.value)} placeholder="Cluster" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          </div>
          <input type="number" value={area} onChange={(e) => setArea(e.target.value)} required placeholder="Available Area (sq ft) *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          <input type="number" value={rent} onChange={(e) => setRent(e.target.value)} required placeholder="Monthly Rent (₹/sq ft) *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          <input type="number" value={clearHeightFt} onChange={(e) => setClearHeightFt(e.target.value)} placeholder="Clear Height (ft)" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          <input type="number" value={loadingDocks} onChange={(e) => setLoadingDocks(e.target.value)} placeholder="Dock Doors" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          <select value={warehouseCategory} onChange={(e) => setWarehouseCategory(e.target.value)} className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
            <option>Grade A</option><option>Grade A-</option><option>Grade B+</option><option>Grade B</option>
          </select>
          <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)} className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
            <option>PEB Shed</option><option>Logistics Park</option><option>RCC + PEB Hybrid</option><option>Cross-Dock Hub</option>
          </select>
          <select value={ownerConsentStatus} onChange={(e) => setOwnerConsentStatus(e.target.value)} className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
            <option>Consent signed</option><option>Consent pending</option><option>No response</option>
          </select>
          <label className="flex items-center gap-2 rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
            <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
            Featured on Homepage
          </label>
        </div>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Internal ops notes (never shown publicly)" className="w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#1d8a78] px-4 py-2 text-[12px] font-semibold text-white">
            {saving && <Loader2 size={13} className="animate-spin" />} {editing ? 'Save Property' : 'Create Property'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function VerificationSection() {
  const { notify, user } = useAuth()
  const [items, setItems] = useState<{
    id: string
    property_id: string
    property_name: string
    cluster: string
    city: string
    owner_name: string
    approval_status: string
    assigned_to_user_id: string | null
    assigned_name: string | null
    current_tier: VerificationTier
    info_verified: number
    owner_identity_verified: number
    documents_reviewed: number
    physical_inspection_done: number
    photos_verified: number
    availability_confirmed: number
    commercial_terms_confirmed: number
    verification_date: string
    internal_notes: string
    due_date: string
    priority: 'High' | 'Medium' | 'Low'
    documents: PropertyDocument[]
    history: { id: string; stage: string; from_tier: string; to_tier: string; notes: string; actor_name: string; created_at: string }[]
  }[]>([])
  const [team, setTeam] = useState<{ id: string; name: string; role: string }[]>([])
  const [active, setActive] = useState<(typeof items)[number] | null>(null)
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const [vRes, oRes] = await Promise.all([
        api.get<{ items: typeof items }>('/api/admin/verification'),
        api.get<{ teamMembers: typeof team }>('/api/admin/overview'),
      ])
      setItems(vRes.items)
      setTeam(oRes.teamMembers)
      if (active) setActive(vRes.items.find((x) => x.property_id === active.property_id) || null)
    } catch {
      notify('Failed to load verification queue', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const canVerify = user?.role === 'admin' || user?.permissions?.can_verify

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(['T0', 'T1', 'T2', 'T3', 'T4', 'T5'] as VerificationTier[]).map((t) => {
          const count = items.filter((i) => i.current_tier === t).length
          return (
            <div key={t} className="rounded-xl border border-[#dce4e8] bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[15px] font-bold text-[#17324d]">{t}</span>
                <span className="font-mono text-[13px] font-semibold text-[#49657d]">{count}</span>
              </div>
              <div className="mt-1 text-[11px] text-[#74828c]">{tierMeta[t].meaning}</div>
            </div>
          )
        })}
      </div>

      {loading ? (
        <SkeletonCards count={3} />
      ) : (
        <div className="divide-y divide-[#edf1f2] rounded-xl border border-[#dce4e8] bg-white">
          {items.map((item) => (
            <div key={item.id} className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#74828c]">{item.property_id}</span>
                  <StatusPill tone={tierMeta[item.current_tier].tone}>{item.current_tier} · {tierMeta[item.current_tier].meaning}</StatusPill>
                  <StatusPill tone={item.priority === 'High' ? 'red' : 'amber'} dot={false}>{item.priority}</StatusPill>
                  <span className="text-[11px] text-[#74828c]">Assignee: <strong>{item.assigned_name || 'Unassigned'}</strong></span>
                </div>
                <h3 className="mt-1.5 text-[15px] font-semibold text-[#17324d]">{item.property_name}</h3>
                <p className="mt-1 text-[12px] text-[#74828c]">{item.cluster}, {item.city} · Owner: {item.owner_name}</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right text-[11px] text-[#74828c]">
                  <div>{[item.info_verified, item.owner_identity_verified, item.documents_reviewed, item.physical_inspection_done, item.photos_verified, item.availability_confirmed, item.commercial_terms_confirmed].filter(Boolean).length}/7 checks</div>
                  {item.due_date && <div>Due {item.due_date}</div>}
                </div>
                {canVerify && (
                  <button onClick={() => setActive(item)} className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#224a6c]">
                    Review &amp; Advance
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {active && (
        <VerificationWorkbenchModal
          item={active}
          team={team}
          onClose={() => setActive(null)}
          onSaved={async () => {
            setActive(null)
            await load()
          }}
        />
      )}
    </div>
  )
}

function VerificationWorkbenchModal({
  item,
  team,
  onClose,
  onSaved,
}: {
  item: {
    property_id: string
    property_name: string
    assigned_to_user_id: string | null
    current_tier: VerificationTier
    info_verified: number
    owner_identity_verified: number
    documents_reviewed: number
    physical_inspection_done: number
    photos_verified: number
    availability_confirmed: number
    commercial_terms_confirmed: number
    internal_notes: string
    due_date: string
    priority: 'High' | 'Medium' | 'Low'
    documents: PropertyDocument[]
    history: { id: string; stage: string; from_tier: string; to_tier: string; notes: string; actor_name: string; created_at: string }[]
  }
  team: { id: string; name: string }[]
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const { notify } = useAuth()
  const [tier, setTier] = useState<VerificationTier>(item.current_tier)
  const [assignedTo, setAssignedTo] = useState(item.assigned_to_user_id || '')
  const [priority, setPriority] = useState<'High' | 'Medium' | 'Low'>(item.priority)
  const [dueDate, setDueDate] = useState(item.due_date || '')
  const [checks, setChecks] = useState({
    infoVerified: Boolean(item.info_verified),
    ownerIdentityVerified: Boolean(item.owner_identity_verified),
    documentsReviewed: Boolean(item.documents_reviewed),
    physicalInspectionDone: Boolean(item.physical_inspection_done),
    photosVerified: Boolean(item.photos_verified),
    availabilityConfirmed: Boolean(item.availability_confirmed),
    commercialTermsConfirmed: Boolean(item.commercial_terms_confirmed),
  })
  const [internalNotes, setInternalNotes] = useState(item.internal_notes || '')
  const [stageNote, setStageNote] = useState('')
  const [evidenceDocs, setEvidenceDocs] = useState<FileList | null>(null)
  const [images, setImages] = useState<FileList | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const fd = new FormData()
      fd.append('currentTier', tier)
      fd.append('assignedToUserId', assignedTo)
      fd.append('priority', priority)
      fd.append('dueDate', dueDate)
      fd.append('internalNotes', internalNotes)
      fd.append('stageNote', stageNote || `Verification updated to ${tier}`)
      Object.entries(checks).forEach(([k, v]) => fd.append(k, String(v)))
      if (evidenceDocs) Array.from(evidenceDocs).forEach((f) => fd.append('evidenceDocs', f))
      if (images) Array.from(images).forEach((f) => fd.append('images', f))

      await api.patch(`/api/admin/verification/${item.property_id}`, fd)
      notify(`${item.property_id} verification saved (${tier})`)
      await onSaved()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save verification', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={`Verification Workbench · ${item.property_name}`} eyebrow={item.property_id} maxWidth="max-w-3xl">
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Verification Tier</label>
            <select value={tier} onChange={(e) => setTier(e.target.value as VerificationTier)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] font-semibold">
              {(['T0', 'T1', 'T2', 'T3', 'T4', 'T5'] as VerificationTier[]).map((t) => (
                <option key={t} value={t}>{t} — {tierMeta[t].meaning}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Assigned Team Member</label>
            <select value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
              <option value="">Unassigned</option>
              {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Priority</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value as 'High' | 'Medium' | 'Low')} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
              <option>High</option><option>Medium</option><option>Low</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Due Date</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          </div>
        </div>

        <div>
          <TinyLabel>Structured Verification Checklist</TinyLabel>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {[
              ['infoVerified', 'Property information verified'],
              ['ownerIdentityVerified', 'Owner identity & authority checked'],
              ['documentsReviewed', 'Documents reviewed (Ownership, Fire NOC)'],
              ['physicalInspectionDone', 'Physical inspection completed'],
              ['photosVerified', 'Photographic evidence attached'],
              ['availabilityConfirmed', 'Availability confirmed'],
              ['commercialTermsConfirmed', 'Commercial terms confirmed'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2.5 rounded-lg border border-[#dce4e8] bg-[#fafbfb] px-3 py-2 text-[12px]">
                <input
                  type="checkbox"
                  checked={checks[key as keyof typeof checks]}
                  onChange={(e) => setChecks((prev) => ({ ...prev, [key]: e.target.checked }))}
                />
                {label}
              </label>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-[#dce4e8] p-3">
            <label className="text-[11px] font-semibold">Attach Evidence Documents (Private)</label>
            <input type="file" multiple onChange={(e) => setEvidenceDocs(e.target.files)} className="mt-1 block w-full text-[11px]" />
          </div>
          <div className="rounded-lg border border-[#dce4e8] p-3">
            <label className="text-[11px] font-semibold">Attach Site Inspection Photos</label>
            <input type="file" multiple accept="image/*" onChange={(e) => setImages(e.target.files)} className="mt-1 block w-full text-[11px]" />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[#49657d]">Stage Audit Note *</label>
          <input value={stageNote} onChange={(e) => setStageNote(e.target.value)} placeholder="e.g. Inspected 45ft clear height and verified Fire NOC copy" className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
        </div>
        <div>
          <label className="text-[11px] font-semibold text-[#49657d]">Internal Notes</label>
          <textarea value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
        </div>

        {item.documents?.length > 0 && (
          <div>
            <TinyLabel>Attached Documents</TinyLabel>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {item.documents.map((d) => (
                <a key={d.id} href={`/api/documents/${d.id}/download`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-md border border-[#dce4e8] px-2.5 py-1 text-[11px] text-[#285e8f]">
                  {d.doc_type}: {d.original_name} <Download size={12} />
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-[#e8edef] pt-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#1d8a78] px-5 py-2 text-[12px] font-semibold text-white">
            {saving && <Loader2 size={13} className="animate-spin" />} Save Verification State
          </button>
        </div>
      </form>
    </Modal>
  )
}

function OwnersSection() {
  const { notify } = useAuth()
  const [owners, setOwners] = useState<{
    id: string; name: string; company: string; email: string; phone: string; city: string;
    status: string; notes: string; follow_up_date: string; property_count: number
  }[]>([])
  const [invitations, setInvitations] = useState<{
    id: string; owner_name: string; email: string; phone: string; company: string; token: string;
    status: string; delivery_status: string; expires_at: string; created_at: string
  }[]>([])
  const [inviteOpen, setInviteOpen] = useState(false)
  const [addOwnerOpen, setAddOwnerOpen] = useState(false)
  const [editOwnerTarget, setEditOwnerTarget] = useState<(typeof owners)[number] | null>(null)
  const [viewOwnerTarget, setViewOwnerTarget] = useState<(typeof owners)[number] | null>(null)
  const [ownerProperties, setOwnerProperties] = useState<AdminProperty[]>([])
  const [createdInviteLink, setCreatedInviteLink] = useState('')
  const [followUpTarget, setFollowUpTarget] = useState<(typeof owners)[number] | null>(null)
  const [followUpNote, setFollowUpNote] = useState('')
  const [followUpDate, setFollowUpDate] = useState('')

  // Invite form
  const [invName, setInvName] = useState('')
  const [invEmail, setInvEmail] = useState('')
  const [invPhone, setInvPhone] = useState('')
  const [invCompany, setInvCompany] = useState('')
  const [invMessage, setInvMessage] = useState('')
  const [inviting, setInviting] = useState(false)

  // Add owner form
  const [oName, setOName] = useState('')
  const [oCompany, setOCompany] = useState('')
  const [oEmail, setOEmail] = useState('')
  const [oPhone, setOPhone] = useState('')
  const [oCity, setOCity] = useState('Bhiwandi')

  const load = async () => {
    try {
      const [oRes, iRes] = await Promise.all([
        api.get<{ owners: typeof owners }>('/api/admin/owners'),
        api.get<{ invitations: typeof invitations }>('/api/admin/invitations'),
      ])
      setOwners(oRes.owners)
      setInvitations(iRes.invitations)
    } catch {
      notify('Failed to load owners', 'error')
    }
  }

  useEffect(() => {
    load()
  }, [])

  const submitInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setInviting(true)
    try {
      const res = await api.post<{ invitePath: string; invitation: { delivery_status: string } }>('/api/admin/invitations', {
        ownerName: invName,
        email: invEmail,
        phone: invPhone,
        company: invCompany,
        message: invMessage,
      })
      const fullUrl = `${window.location.origin}${res.invitePath}`
      setCreatedInviteLink(fullUrl)
      notify(`Invitation created. ${res.invitation.delivery_status}`)
      setInvName(''); setInvEmail(''); setInvPhone(''); setInvCompany(''); setInvMessage('')
      await load()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invitation failed', 'error')
    } finally {
      setInviting(false)
    }
  }

  const submitOwner = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/api/admin/owners', { name: oName, company: oCompany, email: oEmail, phone: oPhone, city: oCity })
      notify(`Owner ${oName} added`)
      setAddOwnerOpen(false)
      setOName(''); setOCompany(''); setOEmail(''); setOPhone('')
      await load()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add owner', 'error')
    }
  }

  const toggleStatus = async (o: (typeof owners)[number]) => {
    const next = o.status === 'Inactive' ? 'Active' : 'Inactive'
    await api.patch(`/api/admin/owners/${o.id}`, { status: next })
    notify(`${o.name} set to ${next}`)
    await load()
  }

  const saveFollowUp = async () => {
    if (!followUpTarget) return
    await api.patch(`/api/admin/owners/${followUpTarget.id}`, {
      notes: followUpNote,
      followUpDate,
      lastFollowUp: new Date().toISOString().slice(0, 10),
    })
    notify('Follow-up recorded')
    setFollowUpTarget(null)
    await load()
  }

  const copyLink = async (token: string) => {
    const url = `${window.location.origin}/register/owner?token=${token}`
    await navigator.clipboard.writeText(url)
    notify('Invitation link copied to clipboard')
  }

  const revokeInvite = async (id: string) => {
    await api.post(`/api/admin/invitations/${id}/revoke`)
    notify(`Invitation ${id} revoked`)
    await load()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <TinyLabel>Owner Directory &amp; Invitations</TinyLabel>
          <p className="mt-1 text-[12px] text-[#74828c]">Invite warehouse owners with secure registration links and track onboarding.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setAddOwnerOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce4e8] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#17324d]">
            <Plus size={14} /> Add Owner
          </button>
          <button onClick={() => { setCreatedInviteLink(''); setInviteOpen(true) }} className="inline-flex items-center gap-1.5 rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">
            <UserPlus size={14} /> Invite Owner
          </button>
        </div>
      </div>

      {/* Invitations table */}
      <section className="rounded-xl border border-[#dce4e8] bg-white">
        <div className="border-b border-[#e8edef] px-5 py-4">
          <TinyLabel>Owner Invitations ({invitations.length})</TinyLabel>
        </div>
        <div className="divide-y divide-[#edf1f2]">
          {invitations.map((inv) => (
            <div key={inv.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-semibold text-[#74828c]">{inv.id}</span>
                  <StatusPill tone={inv.status === 'Accepted' ? 'green' : inv.status === 'Pending' ? 'blue' : 'red'}>{inv.status}</StatusPill>
                  <span className="text-[11px] text-[#74828c]">{inv.delivery_status}</span>
                </div>
                <div className="mt-1 text-[14px] font-semibold text-[#17324d]">{inv.owner_name} · {inv.company || 'Independent'}</div>
                <div className="text-[11px] text-[#74828c]">{inv.email} {inv.phone ? `· ${inv.phone}` : ''}</div>
              </div>
              {inv.status === 'Pending' && (
                <div className="flex gap-2">
                  <button onClick={() => copyLink(inv.token)} className="inline-flex items-center gap-1 rounded-lg border border-[#cbd9e1] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#285e8f]">
                    <Copy size={12} /> Copy Link
                  </button>
                  <button onClick={() => revokeInvite(inv.id)} className="rounded-lg border border-[#f0c7c3] px-3 py-1.5 text-[11px] font-semibold text-[#9e413b]">
                    Revoke
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Owners Directory */}
      <section className="rounded-xl border border-[#dce4e8] bg-white">
        <div className="border-b border-[#e8edef] px-5 py-4">
          <TinyLabel>Registered &amp; Pipeline Owners ({owners.length})</TinyLabel>
        </div>
        <div className="divide-y divide-[#edf1f2]">
          {owners.map((o) => (
            <div key={o.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[#74828c]">{o.id}</span>
                  <StatusPill tone={o.status === 'Active' ? 'green' : o.status === 'Inactive' ? 'red' : 'amber'}>{o.status}</StatusPill>
                  <span className="text-[11px] font-semibold text-[#49657d]">{o.property_count} properties</span>
                </div>
                <div className="mt-1 text-[14px] font-semibold text-[#17324d]">{o.name} · {o.company}</div>
                <div className="text-[11px] text-[#74828c]">{o.email} · {o.phone} · {o.city}</div>
                {o.notes && <div className="mt-1 text-[11px] text-[#49657d]">Note: {o.notes}</div>}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={async () => {
                    setViewOwnerTarget(o)
                    const pRes = await api.get<{ properties: AdminProperty[] }>('/api/admin/properties')
                    setOwnerProperties(pRes.properties.filter((p) => p.owner_id === o.id))
                  }}
                  className="rounded-lg border border-[#dce4e8] px-3 py-1.5 text-[11px] font-semibold text-[#17324d]"
                >
                  View ({o.property_count})
                </button>
                <button
                  onClick={() => setEditOwnerTarget(o)}
                  className="rounded-lg border border-[#dce4e8] px-3 py-1.5 text-[11px] font-semibold text-[#49657d]"
                >
                  Edit
                </button>
                <button
                  onClick={() => {
                    setFollowUpTarget(o)
                    setFollowUpNote(o.notes || '')
                    setFollowUpDate(o.follow_up_date || '')
                  }}
                  className="rounded-lg border border-[#dce4e8] px-3 py-1.5 text-[11px] font-semibold text-[#49657d]"
                >
                  Follow-up
                </button>
                <button onClick={() => toggleStatus(o)} className="rounded-lg border border-[#cbd9e1] px-3 py-1.5 text-[11px] font-semibold text-[#285e8f]">
                  {o.status === 'Inactive' ? 'Activate' : 'Deactivate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Invite Owner Modal */}
      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Warehouse Owner" eyebrow="Secure Token Onboarding">
        {createdInviteLink ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#cfe2dc] bg-[#eff8f4] p-4 text-[12px] text-[#176b5a]">
              <strong>Invitation link generated!</strong> Email SMTP is not configured in this environment, so share this unique onboarding link directly with the owner:
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-[#dce4e8] bg-[#fafbfb] p-3">
              <input readOnly value={createdInviteLink} className="w-full bg-transparent font-mono text-[11px] outline-none" />
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(createdInviteLink)
                  notify('Copied link!')
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#17324d] px-3 py-1.5 text-[11px] font-semibold text-white"
              >
                <Copy size={12} /> Copy
              </button>
            </div>
            <div className="flex justify-end">
              <button onClick={() => setInviteOpen(false)} className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">Done</button>
            </div>
          </div>
        ) : (
          <form onSubmit={submitInvite} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={invName} onChange={(e) => setInvName(e.target.value)} required placeholder="Owner Name *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
              <input type="email" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} required placeholder="Owner Email *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
              <input value={invPhone} onChange={(e) => setInvPhone(e.target.value)} placeholder="Phone Number" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
              <input value={invCompany} onChange={(e) => setInvCompany(e.target.value)} placeholder="Company Name" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            </div>
            <textarea value={invMessage} onChange={(e) => setInvMessage(e.target.value)} rows={3} placeholder="Optional personal message for the owner..." className="w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setInviteOpen(false)} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
              <button type="submit" disabled={inviting} className="inline-flex items-center gap-2 rounded-lg bg-[#1d8a78] px-4 py-2 text-[12px] font-semibold text-white">
                {inviting && <Loader2 size={13} className="animate-spin" />} Generate Invitation
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Add Owner Modal */}
      <Modal open={addOwnerOpen} onClose={() => setAddOwnerOpen(false)} title="Add Owner Record" eyebrow="Directory">
        <form onSubmit={submitOwner} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={oName} onChange={(e) => setOName(e.target.value)} required placeholder="Owner Name *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={oCompany} onChange={(e) => setOCompany(e.target.value)} placeholder="Company" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input type="email" value={oEmail} onChange={(e) => setOEmail(e.target.value)} required placeholder="Email *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={oPhone} onChange={(e) => setOPhone(e.target.value)} placeholder="Phone" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={oCity} onChange={(e) => setOCity(e.target.value)} placeholder="City" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOwnerOpen(false)} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">Save Owner</button>
          </div>
        </form>
      </Modal>

      {/* Edit Owner Modal */}
      {editOwnerTarget && (
        <Modal open onClose={() => setEditOwnerTarget(null)} title={`Edit Owner · ${editOwnerTarget.name}`} eyebrow={editOwnerTarget.id}>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const fd = new FormData(e.currentTarget)
              await api.patch(`/api/admin/owners/${editOwnerTarget.id}`, {
                name: fd.get('name'),
                company: fd.get('company'),
                email: fd.get('email'),
                phone: fd.get('phone'),
                city: fd.get('city'),
              })
              notify(`Updated owner ${editOwnerTarget.id}`)
              setEditOwnerTarget(null)
              await load()
            }}
            className="space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <input name="name" defaultValue={editOwnerTarget.name} required placeholder="Owner Name" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
              <input name="company" defaultValue={editOwnerTarget.company} placeholder="Company" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
              <input name="email" type="email" defaultValue={editOwnerTarget.email} required placeholder="Email" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
              <input name="phone" defaultValue={editOwnerTarget.phone} placeholder="Phone" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
              <input name="city" defaultValue={editOwnerTarget.city} placeholder="City" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditOwnerTarget(null)} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">Save Changes</button>
            </div>
          </form>
        </Modal>
      )}

      {/* View Owner & Properties Modal */}
      {viewOwnerTarget && (
        <Modal open onClose={() => setViewOwnerTarget(null)} title={`${viewOwnerTarget.name} · ${viewOwnerTarget.company}`} eyebrow={viewOwnerTarget.id} maxWidth="max-w-2xl">
          <div className="space-y-4">
            <div className="rounded-xl bg-[#f7f8f6] p-4 text-[12px]">
              <div><strong>Email:</strong> {viewOwnerTarget.email} · <strong>Phone:</strong> {viewOwnerTarget.phone || 'N/A'}</div>
              <div className="mt-1"><strong>City:</strong> {viewOwnerTarget.city} · <strong>Status:</strong> {viewOwnerTarget.status}</div>
              {viewOwnerTarget.notes && <div className="mt-1 text-[#49657d]"><strong>Notes:</strong> {viewOwnerTarget.notes}</div>}
            </div>
            <TinyLabel>Owner Properties ({ownerProperties.length})</TinyLabel>
            {ownerProperties.length === 0 ? (
              <div className="text-[12px] text-[#74828c]">No properties linked to this owner yet.</div>
            ) : (
              <div className="space-y-2">
                {ownerProperties.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-lg border border-[#dce4e8] p-3 text-[12px]">
                    <div>
                      <div className="font-semibold text-[#17324d]">{p.id} · {p.name}</div>
                      <div className="text-[11px] text-[#74828c]">{p.cluster} · {p.area.toLocaleString('en-IN')} sq ft · ₹{p.rent}/sq ft</div>
                    </div>
                    <div className="flex gap-1.5">
                      <StatusPill tone={tierMeta[p.verification_tier]?.tone || 'slate'}>{p.verification_tier}</StatusPill>
                      <StatusPill tone={p.approval_status === 'Approved' ? 'green' : 'amber'} dot={false}>{p.approval_status}</StatusPill>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Follow-up Modal */}
      <Modal open={Boolean(followUpTarget)} onClose={() => setFollowUpTarget(null)} title={`Follow-up · ${followUpTarget?.name}`} eyebrow="Owner CRM">
        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Next Follow-up Date</label>
            <input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Follow-up Notes</label>
            <textarea value={followUpNote} onChange={(e) => setFollowUpNote(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setFollowUpTarget(null)} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
            <button onClick={saveFollowUp} className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">Save Follow-up</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

function CustomersSection() {
  const { notify } = useAuth()
  const [customers, setCustomers] = useState<{ id: string; name: string; company: string; email: string; phone: string; city: string; assigned_team_id: string | null; assigned_team_name: string | null; enquiry_count: number; visit_count: number; notes: string }[]>([])
  const [visits, setVisits] = useState<{ id: string; property_id: string; property_name: string; visitor_name: string; visitor_phone: string; scheduled_date: string; scheduled_time: string; status: string; notes: string; assigned_team_name: string | null }[]>([])
  const [properties, setProperties] = useState<{ id: string; name: string }[]>([])
  const [team, setTeam] = useState<{ id: string; name: string }[]>([])
  const [editCust, setEditCust] = useState<(typeof customers)[number] | null>(null)
  const [scheduleVisitOpen, setScheduleVisitOpen] = useState(false)

  const load = async () => {
    try {
      const [cRes, vRes, oRes, pRes] = await Promise.all([
        api.get<{ customers: typeof customers }>('/api/admin/customers'),
        api.get<{ visits: typeof visits }>('/api/admin/visits'),
        api.get<{ teamMembers: typeof team }>('/api/admin/overview'),
        api.get<{ properties: typeof properties }>('/api/admin/properties'),
      ])
      setCustomers(cRes.customers)
      setVisits(vRes.visits)
      setTeam(oRes.teamMembers)
      setProperties(pRes.properties)
    } catch {
      notify('Failed to load customers & visits', 'error')
    }
  }

  useEffect(() => {
    load()
  }, [])

  const assignCustomer = async (custId: string, teamId: string) => {
    await api.patch(`/api/admin/customers/${custId}`, { assignedTeamId: teamId })
    notify('Customer assigned')
    await load()
  }

  const updateVisitStatus = async (visitId: string, status: string) => {
    await api.patch(`/api/admin/visits/${visitId}`, { status })
    notify(`Visit ${visitId} -> ${status}`)
    await load()
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#dce4e8] bg-white">
        <div className="border-b border-[#e8edef] px-5 py-4">
          <TinyLabel>Customer Directory ({customers.length})</TinyLabel>
        </div>
        <div className="divide-y divide-[#edf1f2]">
          {customers.map((c) => (
            <div key={c.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[#74828c]">{c.id}</span>
                  <StatusPill tone="blue" dot={false}>{c.enquiry_count} enquiries</StatusPill>
                  <StatusPill tone="green" dot={false}>{c.visit_count} visits</StatusPill>
                </div>
                <div className="mt-1 text-[14px] font-semibold text-[#17324d]">{c.name} · {c.company}</div>
                <div className="text-[11px] text-[#74828c]">{c.email} · {c.phone}</div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={c.assigned_team_id || ''}
                  onChange={(e) => assignCustomer(c.id, e.target.value)}
                  className="rounded-lg border border-[#dce4e8] bg-white px-3 py-2 text-[12px]"
                >
                  <option value="">Assign Team Member...</option>
                  {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
                <button onClick={() => setEditCust(c)} className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] font-semibold text-[#49657d]">
                  Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-[#dce4e8] bg-white">
        <div className="flex items-center justify-between border-b border-[#e8edef] px-5 py-4">
          <TinyLabel>Site Visits Queue ({visits.length})</TinyLabel>
          <button onClick={() => setScheduleVisitOpen(true)} className="inline-flex items-center gap-1 rounded-lg bg-[#17324d] px-3 py-1.5 text-[11px] font-semibold text-white">
            <Plus size={13} /> Schedule Site Visit
          </button>
        </div>
        <div className="divide-y divide-[#edf1f2]">
          {visits.map((v) => (
            <div key={v.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[#74828c]">{v.id} · {v.property_id}</span>
                  <StatusPill tone={v.status === 'Completed' || v.status === 'Scheduled' ? 'green' : v.status === 'Cancelled' ? 'red' : 'amber'}>{v.status}</StatusPill>
                </div>
                <div className="mt-1 text-[14px] font-semibold text-[#17324d]">{v.property_name} — {v.visitor_name}</div>
                <div className="text-[11px] text-[#74828c]">{v.scheduled_date} at {v.scheduled_time} · {v.visitor_phone}</div>
              </div>
              <select value={v.status} onChange={(e) => updateVisitStatus(v.id, e.target.value)} className="rounded-lg border border-[#dce4e8] bg-white px-3 py-2 text-[12px] font-semibold">
                <option value="Requested">Requested</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          ))}
        </div>
      </section>

      {editCust && (
        <Modal open onClose={() => setEditCust(null)} title={`Edit Customer · ${editCust.name}`} eyebrow={editCust.id}>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const fd = new FormData(e.currentTarget)
              await api.patch(`/api/admin/customers/${editCust.id}`, {
                name: fd.get('name'),
                company: fd.get('company'),
                phone: fd.get('phone'),
                city: fd.get('city'),
                notes: fd.get('notes'),
              })
              notify(`Updated customer ${editCust.id}`)
              setEditCust(null)
              await load()
            }}
            className="space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <input name="name" defaultValue={editCust.name} required placeholder="Name" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
              <input name="company" defaultValue={editCust.company} placeholder="Company" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
              <input name="phone" defaultValue={editCust.phone} placeholder="Phone" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
              <input name="city" defaultValue={editCust.city} placeholder="City" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            </div>
            <textarea name="notes" defaultValue={editCust.notes} rows={3} placeholder="Customer notes" className="w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditCust(null)} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">Save Changes</button>
            </div>
          </form>
        </Modal>
      )}

      {scheduleVisitOpen && (
        <Modal open onClose={() => setScheduleVisitOpen(false)} title="Schedule Site Visit" eyebrow="Admin Ops">
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const fd = new FormData(e.currentTarget)
              await api.post('/api/admin/visits', {
                propertyId: fd.get('propertyId'),
                scheduledDate: fd.get('scheduledDate'),
                scheduledTime: fd.get('scheduledTime'),
                visitorName: fd.get('visitorName'),
                visitorPhone: fd.get('visitorPhone'),
                notes: fd.get('notes'),
              })
              notify('Site visit scheduled')
              setScheduleVisitOpen(false)
              await load()
            }}
            className="space-y-3"
          >
            <select name="propertyId" required className="w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
              <option value="">Select Property *</option>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.id} · {p.name}</option>)}
            </select>
            <div className="grid gap-3 sm:grid-cols-2">
              <input name="scheduledDate" type="date" required className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
              <input name="scheduledTime" type="time" defaultValue="11:00" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
              <input name="visitorName" required placeholder="Visitor Name *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
              <input name="visitorPhone" placeholder="Visitor Phone" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            </div>
            <textarea name="notes" rows={2} placeholder="Visit notes" className="w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setScheduleVisitOpen(false)} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#1d8a78] px-4 py-2 text-[12px] font-semibold text-white">Schedule Visit</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

function EnquiriesSection({ onConverted }: { onConverted: () => void }) {
  const { notify } = useAuth()
  const [enquiries, setEnquiries] = useState<{
    id: string; company_name: string; contact_person: string; phone: string; email: string;
    required_location: string; preferred_micro_market: string; required_area: number; budget_rent: number;
    warehouse_type: string; status: EnquiryStatus; assigned_team_id: string | null; assigned_team_name: string | null;
    internal_notes: string; follow_up_date: string; created_at: string;
    matches: { id: string; property_id: string; property_name: string; cluster: string; area: number; rent: number; verification_tier: string; match_score: number; shortlisted: number }[]
  }[]>([])
  const [messages, setMessages] = useState<{ id: string; name: string; company: string; email: string; phone: string; subject: string; message: string; status: string; created_at: string }[]>([])
  const [team, setTeam] = useState<{ id: string; name: string }[]>([])
  const [active, setActive] = useState<(typeof enquiries)[number] | null>(null)

  const load = async () => {
    try {
      const [eRes, mRes, oRes] = await Promise.all([
        api.get<{ enquiries: typeof enquiries }>('/api/admin/enquiries'),
        api.get<{ messages: typeof messages }>('/api/admin/contact-messages'),
        api.get<{ teamMembers: typeof team }>('/api/admin/overview'),
      ])
      setEnquiries(eRes.enquiries)
      setMessages(mRes.messages)
      setTeam(oRes.teamMembers)
      if (active) setActive(eRes.enquiries.find((x) => x.id === active.id) || null)
    } catch {
      notify('Failed to load enquiries', 'error')
    }
  }

  useEffect(() => {
    load()
  }, [])

  const updateEnquiry = async (id: string, patch: Record<string, unknown>) => {
    await api.patch(`/api/admin/enquiries/${id}`, patch)
    notify(`Updated ${id}`)
    await load()
  }

  const runMatch = async (id: string) => {
    await api.post(`/api/admin/enquiries/${id}/match`)
    notify(`Refreshed property matches for ${id}`)
    await load()
  }

  const toggleShortlist = async (enquiryId: string, propertyId: string, shortlisted: boolean) => {
    await api.post(`/api/admin/enquiries/${enquiryId}/shortlist`, { propertyId, shortlisted })
    notify(shortlisted ? `Shortlisted ${propertyId}` : `Removed ${propertyId} from shortlist`)
    await load()
  }

  const convertToDeal = async (enquiryId: string, propertyId?: string) => {
    await api.post(`/api/admin/enquiries/${enquiryId}/convert-deal`, { propertyId })
    notify(`Converted ${enquiryId} into Brokerage Deal`)
    onConverted()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <TinyLabel>Customer Enquiries ({enquiries.length})</TinyLabel>
          <p className="mt-1 text-[12px] text-[#74828c]">Assign team members, run matching, shortlist verified properties, and convert to brokerage deals.</p>
        </div>
        <a href="/api/admin/export/enquiries" className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce4e8] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#49657d]">
          <Download size={14} /> Export Enquiries CSV
        </a>
      </div>

      <div className="space-y-3">
        {enquiries.map((e) => (
          <div key={e.id} className="rounded-xl border border-[#dce4e8] bg-white p-5">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#74828c]">{e.id}</span>
                  <StatusPill tone={e.status === 'Converted' || e.status === 'Shortlisted' ? 'green' : e.status === 'Cancelled' ? 'red' : 'blue'}>{e.status}</StatusPill>
                  <span className="text-[11px] text-[#74828c]">{e.matches.length} matches ({e.matches.filter((m) => m.shortlisted).length} shortlisted)</span>
                </div>
                <h3 className="mt-1.5 text-[15px] font-semibold text-[#17324d]">{e.company_name} · {e.contact_person}</h3>
                <div className="mt-1 text-[12px] text-[#49657d]">
                  {e.required_area.toLocaleString('en-IN')} sq ft · {e.required_location} ({e.preferred_micro_market || 'Any'}) · Budget: {e.budget_rent ? `₹${e.budget_rent}/sq ft` : 'Open'} · {e.phone}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={e.assigned_team_id || ''}
                  onChange={(ev) => updateEnquiry(e.id, { assignedTeamId: ev.target.value })}
                  className="rounded-lg border border-[#dce4e8] bg-white px-2.5 py-2 text-[11px]"
                >
                  <option value="">Assign Team...</option>
                  {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
                <select
                  value={e.status}
                  onChange={(ev) => updateEnquiry(e.id, { status: ev.target.value })}
                  className="rounded-lg border border-[#dce4e8] bg-white px-2.5 py-2 text-[11px] font-semibold"
                >
                  {ENQUIRY_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
                <button onClick={() => setActive(e)} className="rounded-lg bg-[#17324d] px-3.5 py-2 text-[11px] font-semibold text-white">
                  Manage &amp; Match
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Contact Messages */}
      {messages.length > 0 && (
        <section className="rounded-xl border border-[#dce4e8] bg-white">
          <div className="border-b border-[#e8edef] px-5 py-4">
            <TinyLabel>Public Contact Messages ({messages.length})</TinyLabel>
          </div>
          <div className="divide-y divide-[#edf1f2]">
            {messages.map((m) => (
              <div key={m.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-[#74828c]">{m.id}</span>
                    <StatusPill tone={m.status === 'Reviewed' ? 'green' : 'amber'}>{m.status}</StatusPill>
                  </div>
                  <div className="mt-1 text-[13px] font-semibold text-[#17324d]">{m.subject} — {m.name} ({m.company || m.email})</div>
                  <p className="mt-1 text-[12px] text-[#74828c]">{m.message}</p>
                </div>
                {m.status === 'New' && (
                  <button
                    onClick={async () => {
                      await api.patch(`/api/admin/contact-messages/${m.id}`)
                      notify('Marked reviewed')
                      await load()
                    }}
                    className="rounded-lg border border-[#dce4e8] px-3 py-1.5 text-[11px] font-semibold text-[#49657d]"
                  >
                    Mark Reviewed
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Enquiry Workbench Modal */}
      {active && (
        <Modal open onClose={() => setActive(null)} title={`${active.id} · ${active.company_name}`} eyebrow="Enquiry Matching & Actions" maxWidth="max-w-3xl">
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-semibold text-[#49657d]">Follow-up Date</label>
                <input
                  type="date"
                  defaultValue={active.follow_up_date}
                  onBlur={(e) => updateEnquiry(active.id, { followUpDate: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#49657d]">Internal Notes</label>
                <input
                  defaultValue={active.internal_notes}
                  onBlur={(e) => updateEnquiry(active.id, { internalNotes: e.target.value })}
                  placeholder="Save notes on blur..."
                  className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <TinyLabel>Matched Properties ({active.matches.length})</TinyLabel>
              <button onClick={() => runMatch(active.id)} className="inline-flex items-center gap-1 rounded-lg border border-[#cbd9e1] px-3 py-1.5 text-[11px] font-semibold text-[#285e8f]">
                <Sparkles size={13} /> Refresh Matches
              </button>
            </div>

            <div className="space-y-2">
              {active.matches.map((m) => (
                <div key={m.id} className="flex flex-col justify-between gap-2 rounded-lg border border-[#dce4e8] bg-[#fafbfb] p-3 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-semibold">{m.property_id}</span>
                      <StatusPill tone="blue">{m.match_score}% Match</StatusPill>
                      <StatusPill tone="green" dot={false}>{m.verification_tier}</StatusPill>
                    </div>
                    <div className="mt-1 text-[13px] font-semibold text-[#17324d]">{m.property_name}</div>
                    <div className="text-[11px] text-[#74828c]">{m.cluster} · {m.area.toLocaleString('en-IN')} sq ft · ₹{m.rent}/sq ft</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => toggleShortlist(active.id, m.property_id, !m.shortlisted)}
                      className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold ${
                        m.shortlisted ? 'bg-[#1d8a78] text-white' : 'border border-[#dce4e8] bg-white text-[#49657d]'
                      }`}
                    >
                      {m.shortlisted ? 'Shortlisted ✓' : 'Shortlist'}
                    </button>
                    <button onClick={() => convertToDeal(active.id, m.property_id)} className="rounded-lg bg-[#17324d] px-3 py-1.5 text-[11px] font-semibold text-white">
                      Convert to Deal
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {active.status !== 'Converted' && (
              <div className="flex justify-end border-t border-[#e8edef] pt-3">
                <button onClick={() => convertToDeal(active.id)} className="rounded-lg bg-[#1d8a78] px-4 py-2 text-[12px] font-semibold text-white">
                  Convert Enquiry to Deal
                </button>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}

function CrmSection() {
  const { notify } = useAuth()
  const [deals, setDeals] = useState<{
    id: string; company_name: string; contact_name: string; property_id: string | null; property_name: string | null;
    owner_name: string | null; stage: DealStage; expected_rent: number; brokerage_type: 'Percentage' | 'Fixed' | 'One Month Rent';
    brokerage_rate: number; expected_brokerage: number; actual_brokerage: number; follow_up_date: string;
    next_action: string; assigned_team_name: string | null; notes: string;
    brokerageRecords: { id: string; amount: number; status: string; notes: string; recorded_at: string }[]
  }[]>([])
  const [properties, setProperties] = useState<{ id: string; name: string }[]>([])
  const [addOpen, setAddOpen] = useState(false)
  const [activeDeal, setActiveDeal] = useState<(typeof deals)[number] | null>(null)

  // Add deal form
  const [companyName, setCompanyName] = useState('')
  const [contactName, setContactName] = useState('')
  const [propertyId, setPropertyId] = useState('')
  const [expectedRent, setExpectedRent] = useState('450000')
  const [brokerageType, setBrokerageType] = useState<'One Month Rent' | 'Percentage' | 'Fixed'>('One Month Rent')
  const [brokerageRate, setBrokerageRate] = useState('100')
  const [nextAction, setNextAction] = useState('')

  // Record brokerage
  const [feeAmount, setFeeAmount] = useState('')
  const [feeStatus, setFeeStatus] = useState<'Pending' | 'Invoiced' | 'Collected'>('Collected')
  const [feeNotes, setFeeNotes] = useState('')

  const load = async () => {
    try {
      const [dRes, pRes] = await Promise.all([
        api.get<{ deals: typeof deals }>('/api/admin/deals'),
        api.get<{ properties: typeof properties }>('/api/admin/properties'),
      ])
      setDeals(dRes.deals)
      setProperties(pRes.properties)
      if (activeDeal) setActiveDeal(dRes.deals.find((x) => x.id === activeDeal.id) || null)
    } catch {
      notify('Failed to load deals', 'error')
    }
  }

  useEffect(() => {
    load()
  }, [])

  const createDeal = async (e: React.FormEvent) => {
    e.preventDefault()
    await api.post('/api/admin/deals', {
      companyName,
      contactName,
      propertyId: propertyId || null,
      expectedRent: Number(expectedRent),
      brokerageType,
      brokerageRate: Number(brokerageRate),
      nextAction,
    })
    notify('Deal created')
    setAddOpen(false)
    setCompanyName(''); setContactName(''); setNextAction('')
    await load()
  }

  const updateStage = async (id: string, stage: DealStage) => {
    await api.patch(`/api/admin/deals/${id}`, { stage })
    notify(`${id} -> ${stage}`)
    await load()
  }

  const recordBrokerage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeDeal) return
    await api.post(`/api/admin/deals/${activeDeal.id}/brokerage`, {
      amount: Number(feeAmount),
      status: feeStatus,
      notes: feeNotes,
    })
    notify('Brokerage record saved')
    setFeeAmount(''); setFeeNotes('')
    await load()
  }

  const totalExpected = deals.filter((d) => d.stage !== 'Deal Lost').reduce((s, d) => s + (d.expected_brokerage || 0), 0)
  const totalCollected = deals.reduce((s, d) => s + (d.actual_brokerage || 0), 0)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <div className="rounded-lg border border-[#dce4e8] bg-white px-4 py-2 text-[12px]">
            Active Deals: <strong>{deals.filter((d) => !['Deal Won', 'Deal Lost'].includes(d.stage)).length}</strong>
          </div>
          <div className="rounded-lg border border-[#dce4e8] bg-white px-4 py-2 text-[12px]">
            Expected Brokerage: <strong>₹{totalExpected.toLocaleString('en-IN')}</strong>
          </div>
          <div className="rounded-lg border border-[#cfe2dc] bg-[#eff8f4] px-4 py-2 text-[12px] text-[#176b5a]">
            Collected: <strong>₹{totalCollected.toLocaleString('en-IN')}</strong>
          </div>
        </div>
        <div className="flex gap-2">
          <a href="/api/admin/export/deals" className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce4e8] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#49657d]">
            <Download size={14} /> Export CSV
          </a>
          <button onClick={() => setAddOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">
            <Plus size={14} /> Add Deal
          </button>
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-7">
        {DEAL_STAGES.map((stage) => {
          const colDeals = deals.filter((d) => d.stage === stage)
          return (
            <div key={stage} className="min-h-[280px] rounded-xl border border-[#dce4e8] bg-[#fbfcfb] p-2.5">
              <div className="mb-3 flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold text-[#17324d]">{stage}</span>
                <span className="rounded bg-[#edf3f6] px-1.5 py-0.5 font-mono text-[10px]">{colDeals.length}</span>
              </div>
              <div className="space-y-2.5">
                {colDeals.map((d) => (
                  <div key={d.id} className="rounded-lg border border-[#dce4e8] bg-white p-3 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[9px] text-[#83909a]">{d.id}</span>
                      <button onClick={() => setActiveDeal(d)} className="text-[#2d6aa8] hover:underline text-[10px] font-semibold">Manage</button>
                    </div>
                    <div className="mt-1.5 text-[12px] font-semibold text-[#17324d]">{d.company_name}</div>
                    <div className="text-[10px] text-[#74828c]">{d.contact_name}</div>
                    {d.property_id && <div className="mt-2 rounded bg-[#f7f8f6] px-2 py-1 text-[10px] text-[#49657d]">{d.property_id} · {d.property_name}</div>}
                    <div className="mt-2 font-mono text-[10px] font-semibold text-[#176b5a]">
                      Exp: ₹{(d.expected_brokerage || 0).toLocaleString('en-IN')}
                    </div>
                    <select
                      value={d.stage}
                      onChange={(e) => updateStage(d.id, e.target.value as DealStage)}
                      className="mt-2 w-full rounded border border-[#dce4e8] px-1.5 py-1 text-[10px]"
                    >
                      {DEAL_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* Add Deal Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Create Brokerage Deal" eyebrow="CRM Pipeline">
        <form onSubmit={createDeal} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} required placeholder="Customer Company *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={contactName} onChange={(e) => setContactName(e.target.value)} required placeholder="Contact Person *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
              <option value="">Select Property (Optional)</option>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.id} · {p.name}</option>)}
            </select>
            <input type="number" value={expectedRent} onChange={(e) => setExpectedRent(e.target.value)} placeholder="Monthly Rent Value (₹)" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <select value={brokerageType} onChange={(e) => setBrokerageType(e.target.value as typeof brokerageType)} className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
              <option value="One Month Rent">One Month Rent</option>
              <option value="Percentage">Annual Rent %</option>
              <option value="Fixed">Fixed Fee</option>
            </select>
            <input type="number" value={brokerageRate} onChange={(e) => setBrokerageRate(e.target.value)} placeholder="Rate (% or ₹)" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          </div>
          <input value={nextAction} onChange={(e) => setNextAction(e.target.value)} placeholder="Next action & owner call..." className="w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#1d8a78] px-4 py-2 text-[12px] font-semibold text-white">Create Deal</button>
          </div>
        </form>
      </Modal>

      {/* Manage Deal & Record Brokerage Modal */}
      {activeDeal && (
        <Modal open onClose={() => setActiveDeal(null)} title={`${activeDeal.id} · ${activeDeal.company_name}`} eyebrow="Deal & Brokerage Ledger" maxWidth="max-w-2xl">
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-[#f7f8f6] p-3"><TinyLabel>Expected Rent/Mo</TinyLabel><div className="mt-1 text-[13px] font-semibold">₹{activeDeal.expected_rent.toLocaleString('en-IN')}</div></div>
              <div className="rounded-lg bg-[#f7f8f6] p-3"><TinyLabel>Expected Brokerage</TinyLabel><div className="mt-1 text-[13px] font-semibold">₹{activeDeal.expected_brokerage.toLocaleString('en-IN')}</div></div>
              <div className="rounded-lg bg-[#eff8f4] p-3"><TinyLabel>Collected</TinyLabel><div className="mt-1 text-[13px] font-semibold text-[#176b5a]">₹{activeDeal.actual_brokerage.toLocaleString('en-IN')}</div></div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-semibold text-[#49657d]">Deal Stage</label>
                <select value={activeDeal.stage} onChange={(e) => updateStage(activeDeal.id, e.target.value as DealStage)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
                  {DEAL_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#49657d]">Next Action</label>
                <input
                  defaultValue={activeDeal.next_action}
                  onBlur={(e) => api.patch(`/api/admin/deals/${activeDeal.id}`, { nextAction: e.target.value }).then(load)}
                  className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]"
                />
              </div>
            </div>

            <form onSubmit={recordBrokerage} className="rounded-xl border border-[#dce4e8] bg-[#fafbfb] p-4 space-y-3">
              <TinyLabel>Record Brokerage Fee</TinyLabel>
              <div className="grid gap-2 sm:grid-cols-3">
                <input type="number" value={feeAmount} onChange={(e) => setFeeAmount(e.target.value)} required placeholder="Amount (₹)" className="rounded-lg border border-[#dce4e8] bg-white px-3 py-2 text-[12px]" />
                <select value={feeStatus} onChange={(e) => setFeeStatus(e.target.value as typeof feeStatus)} className="rounded-lg border border-[#dce4e8] bg-white px-3 py-2 text-[12px]">
                  <option value="Collected">Collected</option>
                  <option value="Invoiced">Invoiced</option>
                  <option value="Pending">Pending</option>
                </select>
                <button type="submit" className="rounded-lg bg-[#17324d] px-3 py-2 text-[12px] font-semibold text-white">Log Brokerage</button>
              </div>
              <input value={feeNotes} onChange={(e) => setFeeNotes(e.target.value)} placeholder="Invoice ref / NEFT notes" className="w-full rounded-lg border border-[#dce4e8] bg-white px-3 py-2 text-[12px]" />
            </form>

            {activeDeal.brokerageRecords?.length > 0 && (
              <div className="space-y-1.5">
                <TinyLabel>Brokerage History</TinyLabel>
                {activeDeal.brokerageRecords.map((b) => (
                  <div key={b.id} className="flex justify-between rounded-lg border border-[#edf1f2] px-3 py-2 text-[11px]">
                    <span>{b.id} · <strong>₹{b.amount.toLocaleString('en-IN')}</strong> ({b.status}) — {b.notes}</span>
                    <span className="font-mono text-[#9aa6ad]">{new Date(b.recorded_at).toLocaleDateString('en-IN')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}

function TeamAuditSection() {
  const { notify } = useAuth()
  const [members, setMembers] = useState<{ id: string; name: string; email: string; role: string; permissions_json: string; is_active: number }[]>([])
  const [logs, setLogs] = useState<{ id: string; actor_name: string; actor_role: string; action: string; entity_id: string; details: string; created_at: string }[]>([])
  const [addOpen, setAddOpen] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [perms, setPerms] = useState({ can_verify: true, can_manage_properties: true, can_manage_enquiries: true, can_manage_deals: false, can_manage_owners: false })

  const load = async () => {
    const [tRes, lRes] = await Promise.all([
      api.get<{ members: typeof members }>('/api/admin/team'),
      api.get<{ logs: typeof logs }>('/api/admin/audit-logs'),
    ])
    setMembers(tRes.members)
    setLogs(lRes.logs)
  }

  useEffect(() => {
    load()
  }, [])

  const createMember = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/api/admin/team', { name, email, password, permissions: perms })
      notify('Internal team member created')
      setAddOpen(false); setName(''); setEmail(''); setPassword('')
      await load()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create team member', 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <TinyLabel>Internal Team &amp; Permissions</TinyLabel>
          <p className="mt-1 text-[12px] text-[#74828c]">Granular RBAC permissions enforced on backend routes.</p>
        </div>
        <button onClick={() => setAddOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">
          <Plus size={14} /> Add Team Member
        </button>
      </div>

      <div className="divide-y divide-[#edf1f2] rounded-xl border border-[#dce4e8] bg-white">
        {members.map((m) => (
          <div key={m.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#17324d] text-[13px]">{m.name}</span>
                <StatusPill tone={m.role === 'admin' ? 'blue' : 'green'} dot={false}>{m.role}</StatusPill>
                <StatusPill tone={m.is_active ? 'green' : 'red'} dot={false}>{m.is_active ? 'Active' : 'Inactive'}</StatusPill>
              </div>
              <div className="mt-1 text-[11px] text-[#74828c]">{m.email}</div>
            </div>
            {m.role === 'team' && (
              <button
                onClick={async () => {
                  await api.patch(`/api/admin/team/${m.id}`, { is_active: !m.is_active })
                  await load()
                }}
                className="rounded-lg border border-[#dce4e8] px-3 py-1.5 text-[11px] font-semibold text-[#49657d]"
              >
                {m.is_active ? 'Deactivate' : 'Activate'}
              </button>
            )}
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-[#dce4e8] bg-white">
        <div className="border-b border-[#e8edef] px-5 py-4"><TinyLabel>Audit Logs (Latest 100)</TinyLabel></div>
        <div className="max-h-[420px] divide-y divide-[#edf1f2] overflow-y-auto">
          {logs.map((l) => (
            <div key={l.id} className="flex justify-between gap-4 px-5 py-3 text-[11px]">
              <div><strong className="font-mono text-[#2d6aa8]">{l.action}</strong> · {l.entity_id} · {l.details}</div>
              <div className="shrink-0 font-mono text-[10px] text-[#83909a]">{l.actor_name} ({l.actor_role}) · {new Date(l.created_at).toLocaleString('en-IN')}</div>
            </div>
          ))}
        </div>
      </section>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Create Internal Team Member" eyebrow="RBAC Permissions">
        <form onSubmit={createMember} className="space-y-3">
          <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Full Name" className="w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="Work Email" className="w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} placeholder="Password (min 8 chars)" className="w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          <div className="space-y-1.5 pt-1">
            <TinyLabel>Role Permissions</TinyLabel>
            {[
              ['can_verify', 'Verify Properties (T0–T5)'],
              ['can_manage_properties', 'Manage & Approve Properties'],
              ['can_manage_enquiries', 'Manage Enquiries & Matching'],
              ['can_manage_deals', 'Manage Brokerage CRM & Deals'],
              ['can_manage_owners', 'Manage Owners & Invitations'],
            ].map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 text-[12px]">
                <input type="checkbox" checked={perms[k as keyof typeof perms]} onChange={(e) => setPerms((p) => ({ ...p, [k]: e.target.checked }))} />
                {label}
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">Create Member</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
