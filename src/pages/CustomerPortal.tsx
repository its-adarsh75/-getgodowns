import { useEffect, useState } from 'react'
import {
  Activity, Bookmark, Building2, CalendarDays, CheckCircle2, Edit3, Eye, Home, Loader2,
  LogOut, MessageSquare, PhoneCall, Plus, Search, Settings, Sparkles, Trash2, XCircle,
} from 'lucide-react'
import {
  ConfirmDialog, EmptyState, LOGO, Modal, NotificationBell, ProfileSettingsModal,
  SkeletonCards, StatusPill, TinyLabel,
} from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import type { EnquiryStatus } from '../types'

type Tab = 'overview' | 'enquiries' | 'saved' | 'visits'

type CustomerEnquiry = {
  id: string
  company_name: string
  contact_person: string
  phone: string
  email: string
  required_location: string
  preferred_micro_market: string
  required_area: number
  min_area: number
  max_area: number
  warehouse_type: string
  storage_requirements: string
  required_clear_height: string
  dock_requirements: string
  budget_rent: number
  expected_possession_date: string
  additional_requirements: string
  status: EnquiryStatus
  assigned_team_name?: string
  match_count: number
  shortlisted_count: number
  created_at: string
}

type MatchItem = {
  id: string
  property_id: string
  name: string
  cluster: string
  micro_market: string
  city: string
  area: number
  rent: number
  clear_height: string
  dock_label: string
  verification_tier: string
  availability: string
  property_type: string
  match_score: number
  match_reasons_json: string
  shortlisted: number
  primary_image?: string
}

type SavedRow = {
  id: string
  name: string
  city: string
  cluster: string
  micro_market: string
  area: number
  rent: number
  clear_height: string
  dock_label: string
  property_type: string
  availability: string
  verification_tier: string
  primary_image?: string
}

type VisitRow = {
  id: string
  enquiry_id: string | null
  property_id: string
  property_name: string
  cluster: string
  micro_market: string
  city: string
  scheduled_date: string
  scheduled_time: string
  visitor_name: string
  visitor_phone: string
  status: string
  notes: string
  assigned_team_name?: string
}

const statusTone: Record<string, 'green' | 'blue' | 'amber' | 'slate' | 'red'> = {
  New: 'amber',
  'Under Review': 'blue',
  Matching: 'blue',
  Shortlisted: 'green',
  'Site Visit Scheduled': 'green',
  Negotiation: 'amber',
  Converted: 'green',
  Closed: 'slate',
  Cancelled: 'red',
}

export function CustomerPortal({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { user, logout, notify, refreshNotifications } = useAuth()
  const [tab, setTab] = useState<Tab>('overview')
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({ totalEnquiries: 0, activeEnquiries: 0, matchingWarehouses: 0, scheduledVisits: 0, savedWarehouses: 0 })
  const [recentActivity, setRecentActivity] = useState<{ id: string; action: string; details: string; created_at: string }[]>([])
  const [enquiries, setEnquiries] = useState<CustomerEnquiry[]>([])
  const [saved, setSaved] = useState<SavedRow[]>([])
  const [visits, setVisits] = useState<VisitRow[]>([])

  // Modals
  const [enquiryModal, setEnquiryModal] = useState<{ open: boolean; editing: CustomerEnquiry | null }>({ open: false, editing: null })
  const [viewEnquiry, setViewEnquiry] = useState<CustomerEnquiry | null>(null)
  const [viewVisit, setViewVisit] = useState<VisitRow | null>(null)
  const [matchesModal, setMatchesModal] = useState<{ open: boolean; enquiry: CustomerEnquiry | null; items: MatchItem[]; loading: boolean }>({ open: false, enquiry: null, items: [], loading: false })
  const [visitModal, setVisitModal] = useState<{ open: boolean; propertyId: string; propertyName: string; enquiryId?: string }>({ open: false, propertyId: '', propertyName: '' })
  const [cancelTarget, setCancelTarget] = useState<CustomerEnquiry | null>(null)
  const [contactOpen, setContactOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  const loadAll = async () => {
    setLoading(true)
    try {
      const [dash, enq, sav, vis] = await Promise.all([
        api.get<{ stats: typeof stats; recentActivity: typeof recentActivity }>('/api/customer/dashboard'),
        api.get<{ enquiries: CustomerEnquiry[] }>('/api/customer/enquiries'),
        api.get<{ saved: SavedRow[] }>('/api/customer/saved'),
        api.get<{ visits: VisitRow[] }>('/api/customer/visits'),
      ])
      setStats(dash.stats)
      setRecentActivity(dash.recentActivity)
      setEnquiries(enq.enquiries)
      setSaved(sav.saved)
      setVisits(vis.visits)
      refreshNotifications()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load customer dashboard', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const openMatches = async (enq: CustomerEnquiry) => {
    setMatchesModal({ open: true, enquiry: enq, items: [], loading: true })
    try {
      const res = await api.get<{ matches: MatchItem[] }>(`/api/customer/enquiries/${enq.id}/matches`)
      setMatchesModal({ open: true, enquiry: enq, items: res.matches, loading: false })
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not fetch matching properties', 'error')
      setMatchesModal({ open: false, enquiry: null, items: [], loading: false })
    }
  }

  const removeSaved = async (propertyId: string) => {
    try {
      await api.delete(`/api/customer/saved/${propertyId}`)
      notify('Removed from saved warehouses')
      await loadAll()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to remove', 'error')
    }
  }

  const confirmCancelEnquiry = async () => {
    if (!cancelTarget) return
    try {
      await api.post(`/api/customer/enquiries/${cancelTarget.id}/cancel`)
      notify(`Enquiry ${cancelTarget.id} cancelled`)
      setCancelTarget(null)
      await loadAll()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to cancel enquiry', 'error')
    }
  }

  const cancelVisit = async (id: string) => {
    try {
      await api.patch(`/api/customer/visits/${id}/cancel`)
      notify('Site visit cancelled')
      await loadAll()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to cancel visit', 'error')
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6] text-[#17324d]">
      <header className="sticky top-0 z-30 border-b border-[#dce4e8] bg-white">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <button onClick={() => onNavigate('/')}><img src={LOGO} alt="GetGodowns" className="h-10 object-contain" /></button>
            <span className="hidden rounded-full bg-[#e5eef7] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#285e8f] sm:inline-block">
              Customer Portal
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => onNavigate('/warehouses')} className="hidden items-center gap-1.5 rounded-lg border border-[#dce4e8] bg-white px-3 py-2 text-[12px] font-semibold text-[#49657d] hover:bg-[#f7f8f6] sm:inline-flex">
              <Search size={14} /> Browse Warehouses
            </button>
            <button onClick={() => setEnquiryModal({ open: true, editing: null })} className="inline-flex items-center gap-1.5 rounded-lg bg-[#ed1b2f] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#c91629]">
              <Plus size={14} /> Add Enquiry
            </button>
            <NotificationBell onNavigate={(p) => { if (p.includes('visits')) setTab('visits'); else if (p.includes('enquiries')) setTab('enquiries'); }} />
            <button onClick={() => setProfileOpen(true)} className="rounded-lg border border-[#dce4e8] bg-white p-2.5 text-[#49657d] hover:bg-[#f7f8f6]" title="Profile settings">
              <Settings size={16} />
            </button>
            <button
              onClick={async () => {
                await logout()
                onNavigate('/')
              }}
              className="rounded-lg border border-[#dce4e8] bg-white p-2.5 text-[#49657d] hover:bg-[#f9e7e5] hover:text-[#9e413b]"
              title="Logout"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto border-t border-[#edf1f2] px-4 sm:px-6">
          {[
            ['overview', 'Dashboard', Home],
            ['enquiries', `My Enquiries (${enquiries.length})`, MessageSquare],
            ['saved', `Saved Warehouses (${saved.length})`, Bookmark],
            ['visits', `Site Visits (${visits.length})`, CalendarDays],
          ].map(([id, label, IconComp]) => {
            const Icon = IconComp as typeof Home
            const active = tab === id
            return (
              <button
                key={String(id)}
                onClick={() => setTab(id as Tab)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-[12px] font-semibold transition ${
                  active ? 'border-[#17324d] text-[#17324d]' : 'border-transparent text-[#74828c] hover:text-[#17324d]'
                }`}
              >
                <Icon size={14} /> {String(label)}
              </button>
            )
          })}
          <button onClick={() => setContactOpen(true)} className="ml-auto inline-flex shrink-0 items-center gap-1.5 px-3 py-3 text-[12px] font-semibold text-[#2d6aa8] hover:underline">
            <PhoneCall size={14} /> Contact GetGodowns
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <TinyLabel>Welcome, {user?.name}</TinyLabel>
            <h1 className="mt-1 text-[25px] font-semibold tracking-[-0.03em] text-[#17324d]">
              {user?.company || 'Warehouse Discovery Workspace'}
            </h1>
          </div>
          <div className="flex gap-2">
            <button onClick={() => onNavigate('/warehouses')} className="rounded-lg border border-[#cbd9e1] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#285e8f] sm:hidden">
              Search Space
            </button>
          </div>
        </div>

        {loading ? (
          <SkeletonCards count={3} />
        ) : (
          <>
            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                  {[
                    ['Total Enquiries', stats.totalEnquiries, 'All submitted'],
                    ['Active Enquiries', stats.activeEnquiries, 'In pipeline'],
                    ['Matching Warehouses', stats.matchingWarehouses, 'T3–T5 matches'],
                    ['Scheduled Visits', stats.scheduledVisits, 'Upcoming'],
                    ['Saved Warehouses', stats.savedWarehouses, 'Bookmarked'],
                  ].map(([label, val, sub]) => (
                    <div key={String(label)} className="rounded-xl border border-[#dce4e8] bg-white p-4">
                      <TinyLabel>{label}</TinyLabel>
                      <div className="mt-3 text-[28px] font-semibold tracking-[-0.04em] text-[#17324d]">{val}</div>
                      <div className="mt-1 text-[11px] text-[#74828c]">{sub}</div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
                  <section className="rounded-xl border border-[#dce4e8] bg-white">
                    <div className="flex items-center justify-between border-b border-[#e8edef] px-5 py-4">
                      <div>
                        <TinyLabel>Your Space Requirements</TinyLabel>
                        <h2 className="mt-1 text-[15px] font-semibold text-[#17324d]">Recent Enquiries</h2>
                      </div>
                      <button onClick={() => setTab('enquiries')} className="text-[12px] font-semibold text-[#2d6aa8] hover:underline">View all</button>
                    </div>
                    {enquiries.length === 0 ? (
                      <div className="p-6">
                        <EmptyState
                          title="No enquiries submitted yet"
                          description="Submit your warehouse requirement to get matched with verified T3–T5 spaces."
                          action={<button onClick={() => setEnquiryModal({ open: true, editing: null })} className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">Submit Requirement</button>}
                        />
                      </div>
                    ) : (
                      <div className="divide-y divide-[#edf1f2]">
                        {enquiries.slice(0, 4).map((e) => (
                          <div key={e.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[10px] font-semibold text-[#74828c]">{e.id}</span>
                                <StatusPill tone={statusTone[e.status] || 'blue'}>{e.status}</StatusPill>
                              </div>
                              <div className="mt-1 text-[13px] font-semibold text-[#17324d]">
                                {e.required_area.toLocaleString('en-IN')} sq ft · {e.required_location}
                              </div>
                              <div className="text-[11px] text-[#74828c]">
                                {e.preferred_micro_market || 'Any micro-market'} · {e.match_count} matches
                              </div>
                            </div>
                            <button onClick={() => openMatches(e)} className="inline-flex items-center gap-1 rounded-lg border border-[#cbd9e1] bg-white px-3 py-2 text-[11px] font-semibold text-[#285e8f] hover:bg-[#f4f8fa]">
                              <Sparkles size={13} /> View Matches ({e.match_count})
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="rounded-xl border border-[#dce4e8] bg-white">
                    <div className="border-b border-[#e8edef] px-5 py-4">
                      <TinyLabel>Recent Activity</TinyLabel>
                      <h2 className="mt-1 text-[15px] font-semibold text-[#17324d]">Activity Feed</h2>
                    </div>
                    <div className="divide-y divide-[#edf1f2]">
                      {recentActivity.length === 0 ? (
                        <div className="p-6 text-center text-[12px] text-[#74828c]">No recent activity recorded yet.</div>
                      ) : (
                        recentActivity.slice(0, 6).map((act) => (
                          <div key={act.id} className="px-5 py-3.5">
                            <div className="flex items-center gap-2 text-[12px] font-semibold text-[#17324d]">
                              <Activity size={13} className="text-[#1d8a78]" /> {act.action.replace(/_/g, ' ')}
                            </div>
                            {act.details && <div className="mt-1 text-[11px] text-[#74828c]">{act.details}</div>}
                            <div className="mt-1 font-mono text-[9px] text-[#9aa6ad]">{new Date(act.created_at).toLocaleString('en-IN')}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                </div>
              </div>
            )}

            {tab === 'enquiries' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-[18px] font-semibold text-[#17324d]">Your Warehouse Enquiries</h2>
                  <button onClick={() => setEnquiryModal({ open: true, editing: null })} className="inline-flex items-center gap-1.5 rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">
                    <Plus size={14} /> Submit Requirement
                  </button>
                </div>
                {enquiries.length === 0 ? (
                  <EmptyState title="No enquiries yet" description="Click Submit Requirement to log your space need." />
                ) : (
                  enquiries.map((e) => (
                    <div key={e.id} className="rounded-xl border border-[#dce4e8] bg-white p-5">
                      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-semibold text-[#74828c]">{e.id}</span>
                            <StatusPill tone={statusTone[e.status] || 'blue'}>{e.status}</StatusPill>
                            {e.assigned_team_name && <span className="text-[11px] text-[#74828c]">Assigned to: <strong>{e.assigned_team_name}</strong></span>}
                          </div>
                          <h3 className="mt-2 text-[16px] font-semibold text-[#17324d]">
                            {e.company_name} — {e.required_area.toLocaleString('en-IN')} sq ft in {e.required_location}
                          </h3>
                          <p className="mt-1 text-[12px] text-[#49657d]">
                            Micro-market: {e.preferred_micro_market || 'Flexible'} · Type: {e.warehouse_type} · Budget: {e.budget_rent ? `₹${e.budget_rent}/sq ft` : 'Open'} · Height: {e.required_clear_height || 'Any'} · Docks: {e.dock_requirements || 'Any'}
                          </p>
                          {e.storage_requirements && <p className="mt-1 text-[11px] text-[#74828c]">Storage: {e.storage_requirements}</p>}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button onClick={() => setViewEnquiry(e)} className="inline-flex items-center gap-1 rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] font-semibold text-[#17324d] hover:bg-[#f7f8f6]">
                            <Eye size={13} /> View
                          </button>
                          <button onClick={() => openMatches(e)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#e4f3ee] px-3 py-2 text-[12px] font-semibold text-[#176b5a] hover:bg-[#d4ebe3]">
                            <Sparkles size={14} /> Matching Properties ({e.match_count})
                          </button>
                          {!['Cancelled', 'Closed', 'Converted'].includes(e.status) && (
                            <>
                              <button onClick={() => setEnquiryModal({ open: true, editing: e })} className="inline-flex items-center gap-1 rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] font-semibold text-[#49657d] hover:bg-[#f7f8f6]">
                                <Edit3 size={13} /> Edit
                              </button>
                              <button onClick={() => setCancelTarget(e)} className="inline-flex items-center gap-1 rounded-lg border border-[#f0c7c3] px-3 py-2 text-[12px] font-semibold text-[#9e413b] hover:bg-[#f9e7e5]">
                                <XCircle size={13} /> Cancel
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'saved' && (
              <div>
                <h2 className="mb-4 text-[18px] font-semibold text-[#17324d]">Saved Warehouses</h2>
                {saved.length === 0 ? (
                  <EmptyState
                    title="No saved warehouses"
                    description="Bookmark verified warehouses while browsing to compare specs and schedule site visits."
                    action={<button onClick={() => onNavigate('/warehouses')} className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">Find Warehouses</button>}
                  />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {saved.map((p) => (
                      <div key={p.id} className="overflow-hidden rounded-xl border border-[#dce4e8] bg-white">
                        <img src={p.primary_image || '/assets/warehouses/warehouse-1.jpg'} alt={p.name} className="h-40 w-full object-cover" />
                        <div className="p-4">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] text-[#74828c]">{p.id} · {p.cluster}</span>
                            <StatusPill tone="green">{p.verification_tier}</StatusPill>
                          </div>
                          <h3 className="mt-1.5 text-[15px] font-semibold text-[#17324d]">{p.name}</h3>
                          <div className="mt-2 text-[12px] text-[#49657d]">
                            {p.area.toLocaleString('en-IN')} sq ft · ₹{p.rent}/sq ft · {p.clear_height}
                          </div>
                          <div className="mt-4 flex gap-2">
                            <button onClick={() => onNavigate(`/warehouses/${p.id}`)} className="flex-1 rounded-lg bg-[#17324d] py-2 text-[12px] font-semibold text-white">
                              <Eye size={13} className="mr-1 inline" /> View
                            </button>
                            <button onClick={() => setVisitModal({ open: true, propertyId: p.id, propertyName: p.name })} className="rounded-lg border border-[#cbd9e1] px-3 py-2 text-[12px] font-semibold text-[#285e8f]">
                              Visit
                            </button>
                            <button onClick={() => removeSaved(p.id)} className="rounded-lg border border-[#f0c7c3] p-2 text-[#9e413b] hover:bg-[#f9e7e5]" title="Remove">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'visits' && (
              <div>
                <h2 className="mb-4 text-[18px] font-semibold text-[#17324d]">Scheduled &amp; Requested Site Visits</h2>
                {visits.length === 0 ? (
                  <EmptyState
                    title="No site visits scheduled"
                    description="Open any verified warehouse or matched property to schedule an on-site inspection."
                    action={<button onClick={() => onNavigate('/warehouses')} className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">Browse Warehouses</button>}
                  />
                ) : (
                  <div className="space-y-3">
                    {visits.map((v) => (
                      <div key={v.id} className="flex flex-col justify-between gap-4 rounded-xl border border-[#dce4e8] bg-white p-5 sm:flex-row sm:items-center">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-semibold text-[#74828c]">{v.id}</span>
                            <StatusPill tone={v.status === 'Scheduled' || v.status === 'Completed' ? 'green' : v.status === 'Cancelled' ? 'red' : 'amber'}>{v.status}</StatusPill>
                          </div>
                          <h3 className="mt-1.5 text-[15px] font-semibold text-[#17324d]">{v.property_name} ({v.property_id})</h3>
                          <p className="mt-1 text-[12px] text-[#49657d]">
                            Date: <strong>{v.scheduled_date}</strong> at <strong>{v.scheduled_time}</strong> · Visitor: {v.visitor_name} ({v.visitor_phone})
                          </p>
                          {v.notes && <p className="mt-1 text-[11px] text-[#74828c]">{v.notes}</p>}
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => setViewVisit(v)} className="rounded-lg border border-[#cbd9e1] px-3 py-2 text-[12px] font-semibold text-[#285e8f]">
                            Visit Details
                          </button>
                          <button onClick={() => onNavigate(`/warehouses/${v.property_id}`)} className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] font-semibold text-[#49657d]">
                            View Property
                          </button>
                          {['Requested', 'Scheduled'].includes(v.status) && (
                            <button onClick={() => cancelVisit(v.id)} className="rounded-lg border border-[#f0c7c3] px-3 py-2 text-[12px] font-semibold text-[#9e413b]">
                              Cancel Visit
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Add / Edit Enquiry Modal */}
      <EnquiryFormModal
        open={enquiryModal.open}
        editing={enquiryModal.editing}
        defaultValues={{
          companyName: user?.company || '',
          contactPerson: user?.name || '',
          phone: user?.phone || '',
          email: user?.email || '',
        }}
        onClose={() => setEnquiryModal({ open: false, editing: null })}
        onSaved={async () => {
          setEnquiryModal({ open: false, editing: null })
          await loadAll()
        }}
      />

      {/* Matching Properties Modal */}
      <Modal
        open={matchesModal.open}
        onClose={() => setMatchesModal({ open: false, enquiry: null, items: [], loading: false })}
        title={`Matching Warehouses · ${matchesModal.enquiry?.id || ''}`}
        eyebrow="Explainable matching"
        maxWidth="max-w-3xl"
      >
        {matchesModal.loading ? (
          <div className="py-8 text-center text-[13px] text-[#74828c]">Finding verified warehouses...</div>
        ) : matchesModal.items.length === 0 ? (
          <EmptyState title="No exact T3–T5 matches yet" description="Our ops team has received your requirement and is sourcing additional properties." />
        ) : (
          <div className="space-y-3">
            {matchesModal.items.map((m) => {
              let reasons: string[] = []
              try { reasons = JSON.parse(m.match_reasons_json || '[]') } catch { reasons = [] }
              return (
                <div key={m.id} className="rounded-xl border border-[#dce4e8] bg-[#fafbfb] p-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] font-semibold text-[#74828c]">{m.property_id}</span>
                        <StatusPill tone="green">{m.verification_tier} Verified</StatusPill>
                        <StatusPill tone="blue">{m.match_score}% Match</StatusPill>
                        {Boolean(m.shortlisted) && <StatusPill tone="amber">Shortlisted</StatusPill>}
                      </div>
                      <h4 className="mt-1.5 text-[15px] font-semibold text-[#17324d]">{m.name}</h4>
                      <div className="mt-1 text-[12px] text-[#49657d]">
                        {m.micro_market} · {m.area.toLocaleString('en-IN')} sq ft · ₹{m.rent}/sq ft · {m.clear_height}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {reasons.map((r) => (
                          <span key={r} className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[10px] text-[#49657d] border border-[#e8edef]">
                            <CheckCircle2 size={11} className="text-[#1d8a78]" /> {r}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button onClick={() => onNavigate(`/warehouses/${m.property_id}`)} className="rounded-lg border border-[#dce4e8] bg-white px-3 py-2 text-[11px] font-semibold text-[#17324d]">
                        Details
                      </button>
                      <button
                        onClick={() =>
                          setVisitModal({
                            open: true,
                            propertyId: m.property_id,
                            propertyName: m.name,
                            enquiryId: matchesModal.enquiry?.id,
                          })
                        }
                        className="rounded-lg bg-[#17324d] px-3 py-2 text-[11px] font-semibold text-white"
                      >
                        Request Visit
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Modal>

      {/* Schedule Visit Modal */}
      <ScheduleVisitModal
        open={visitModal.open}
        propertyId={visitModal.propertyId}
        propertyName={visitModal.propertyName}
        enquiryId={visitModal.enquiryId}
        defaultName={user?.name || ''}
        defaultPhone={user?.phone || ''}
        onClose={() => setVisitModal({ open: false, propertyId: '', propertyName: '' })}
        onDone={loadAll}
      />

      {/* Contact GetGodowns Modal */}
      <ContactGetGodownsModal open={contactOpen} onClose={() => setContactOpen(false)} />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={`Cancel Enquiry ${cancelTarget?.id}?`}
        message="This will mark your enquiry as Cancelled and notify the GetGodowns team."
        confirmLabel="Cancel Enquiry"
        destructive
        onCancel={() => setCancelTarget(null)}
        onConfirm={confirmCancelEnquiry}
      />

      {viewEnquiry && (
        <Modal open onClose={() => setViewEnquiry(null)} title={`Enquiry Details · ${viewEnquiry.id}`} eyebrow={viewEnquiry.status} maxWidth="max-w-2xl">
          <div className="grid gap-3 sm:grid-cols-2 text-[12px]">
            {[
              ['Company', viewEnquiry.company_name],
              ['Contact Person', viewEnquiry.contact_person],
              ['Phone', viewEnquiry.phone],
              ['Email', viewEnquiry.email],
              ['Required Location', viewEnquiry.required_location],
              ['Preferred Micro-market', viewEnquiry.preferred_micro_market || 'Flexible'],
              ['Required Area', `${viewEnquiry.required_area.toLocaleString('en-IN')} sq ft`],
              ['Min / Max Area', `${viewEnquiry.min_area || '—'} / ${viewEnquiry.max_area || '—'} sq ft`],
              ['Warehouse Type', viewEnquiry.warehouse_type],
              ['Budget', viewEnquiry.budget_rent ? `₹${viewEnquiry.budget_rent} / sq ft` : 'Open'],
              ['Clear Height', viewEnquiry.required_clear_height || 'Any'],
              ['Dock Requirements', viewEnquiry.dock_requirements || 'Any'],
              ['Expected Possession', viewEnquiry.expected_possession_date || 'Flexible'],
              ['Assigned Advisor', viewEnquiry.assigned_team_name || 'Pending assignment'],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-lg border border-[#edf1f2] bg-[#fafbfb] p-3">
                <TinyLabel>{label}</TinyLabel>
                <div className="mt-1 font-semibold text-[#17324d]">{val}</div>
              </div>
            ))}
          </div>
          {(viewEnquiry.storage_requirements || viewEnquiry.additional_requirements) && (
            <div className="mt-4 rounded-xl border border-[#dce4e8] p-4 text-[12px] text-[#49657d]">
              {viewEnquiry.storage_requirements && <div><strong>Storage:</strong> {viewEnquiry.storage_requirements}</div>}
              {viewEnquiry.additional_requirements && <div className="mt-1"><strong>Notes:</strong> {viewEnquiry.additional_requirements}</div>}
            </div>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setViewEnquiry(null)} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Close</button>
            <button
              onClick={() => {
                const target = viewEnquiry
                setViewEnquiry(null)
                openMatches(target)
              }}
              className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white"
            >
              View Matching Properties
            </button>
          </div>
        </Modal>
      )}

      {viewVisit && (
        <Modal open onClose={() => setViewVisit(null)} title={`Site Visit · ${viewVisit.id}`} eyebrow={viewVisit.status}>
          <div className="space-y-3 text-[12px]">
            <div className="rounded-xl bg-[#f7f8f6] p-4">
              <div className="font-semibold text-[15px] text-[#17324d]">{viewVisit.property_name} ({viewVisit.property_id})</div>
              <div className="mt-1 text-[#74828c]">{viewVisit.micro_market || viewVisit.cluster}, {viewVisit.city}</div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[#edf1f2] p-3"><TinyLabel>Date &amp; Time</TinyLabel><div className="mt-1 font-semibold">{viewVisit.scheduled_date} · {viewVisit.scheduled_time}</div></div>
              <div className="rounded-lg border border-[#edf1f2] p-3"><TinyLabel>Visitor</TinyLabel><div className="mt-1 font-semibold">{viewVisit.visitor_name} ({viewVisit.visitor_phone})</div></div>
              <div className="rounded-lg border border-[#edf1f2] p-3"><TinyLabel>Assigned Advisor</TinyLabel><div className="mt-1 font-semibold">{viewVisit.assigned_team_name || 'Ops Coordinator'}</div></div>
              <div className="rounded-lg border border-[#edf1f2] p-3"><TinyLabel>Linked Enquiry</TinyLabel><div className="mt-1 font-semibold">{viewVisit.enquiry_id || 'Direct Visit'}</div></div>
            </div>
            {viewVisit.notes && <div className="rounded-lg border border-[#dce4e8] p-3 text-[#49657d]"><strong>Notes:</strong> {viewVisit.notes}</div>}
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setViewVisit(null)} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Close</button>
              <button onClick={() => { setViewVisit(null); onNavigate(`/warehouses/${viewVisit.property_id}`) }} className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">Open Property</button>
            </div>
          </div>
        </Modal>
      )}

      <ProfileSettingsModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  )
}

function EnquiryFormModal({
  open,
  editing,
  defaultValues,
  onClose,
  onSaved,
}: {
  open: boolean
  editing: CustomerEnquiry | null
  defaultValues: { companyName: string; contactPerson: string; phone: string; email: string }
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const { notify } = useAuth()
  const [companyName, setCompanyName] = useState('')
  const [contactPerson, setContactPerson] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [requiredLocation, setRequiredLocation] = useState('Bhiwandi')
  const [preferredMicroMarket, setPreferredMicroMarket] = useState('')
  const [requiredArea, setRequiredArea] = useState('')
  const [minArea, setMinArea] = useState('')
  const [maxArea, setMaxArea] = useState('')
  const [warehouseType, setWarehouseType] = useState('Logistics Park')
  const [storageRequirements, setStorageRequirements] = useState('')
  const [requiredClearHeight, setRequiredClearHeight] = useState('')
  const [dockRequirements, setDockRequirements] = useState('')
  const [budgetRent, setBudgetRent] = useState('')
  const [expectedPossessionDate, setExpectedPossessionDate] = useState('')
  const [additionalRequirements, setAdditionalRequirements] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    if (editing) {
      setCompanyName(editing.company_name)
      setContactPerson(editing.contact_person)
      setPhone(editing.phone)
      setEmail(editing.email)
      setRequiredLocation(editing.required_location)
      setPreferredMicroMarket(editing.preferred_micro_market)
      setRequiredArea(String(editing.required_area || ''))
      setMinArea(editing.min_area ? String(editing.min_area) : '')
      setMaxArea(editing.max_area ? String(editing.max_area) : '')
      setWarehouseType(editing.warehouse_type || 'Logistics Park')
      setStorageRequirements(editing.storage_requirements || '')
      setRequiredClearHeight(editing.required_clear_height || '')
      setDockRequirements(editing.dock_requirements || '')
      setBudgetRent(editing.budget_rent ? String(editing.budget_rent) : '')
      setExpectedPossessionDate(editing.expected_possession_date || '')
      setAdditionalRequirements(editing.additional_requirements || '')
    } else {
      setCompanyName(defaultValues.companyName)
      setContactPerson(defaultValues.contactPerson)
      setPhone(defaultValues.phone)
      setEmail(defaultValues.email)
      setRequiredLocation('Bhiwandi')
      setPreferredMicroMarket('')
      setRequiredArea('')
      setMinArea('')
      setMaxArea('')
      setWarehouseType('Logistics Park')
      setStorageRequirements('')
      setRequiredClearHeight('')
      setDockRequirements('')
      setBudgetRent('')
      setExpectedPossessionDate('')
      setAdditionalRequirements('')
    }
  }, [open, editing])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!companyName.trim() || !contactPerson.trim() || !phone.trim() || !requiredLocation.trim() || Number(requiredArea) <= 0) {
      setError('Company name, contact person, phone, location, and required area (> 0 sq ft) are required.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        companyName,
        contactPerson,
        phone,
        email,
        requiredLocation,
        preferredMicroMarket,
        requiredArea: Number(requiredArea),
        minArea: Number(minArea) || 0,
        maxArea: Number(maxArea) || 0,
        warehouseType,
        storageRequirements,
        requiredClearHeight,
        dockRequirements,
        budgetRent: Number(budgetRent) || 0,
        expectedPossessionDate,
        additionalRequirements,
      }
      if (editing) {
        await api.patch(`/api/customer/enquiries/${editing.id}`, payload)
        notify(`Enquiry ${editing.id} updated`)
      } else {
        const res = await api.post<{ enquiry: { id: string } }>('/api/customer/enquiries', payload)
        notify(`Enquiry ${res.enquiry.id} submitted & matched`)
      }
      await onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save enquiry')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? `Edit Enquiry ${editing.id}` : 'Submit Warehouse Requirement'} eyebrow="Customer Requirement Form" maxWidth="max-w-3xl">
      {error && <div className="mb-4 rounded-lg bg-[#f9e7e5] p-3 text-[12px] text-[#9e413b]">{error}</div>}
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Company Name *</label>
            <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Contact Person *</label>
            <input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Phone Number *</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Email Address *</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Required Location / City *</label>
            <input value={requiredLocation} onChange={(e) => setRequiredLocation(e.target.value)} required placeholder="Bhiwandi" className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Preferred Micro-market</label>
            <input value={preferredMicroMarket} onChange={(e) => setPreferredMicroMarket(e.target.value)} placeholder="Mankoli, Sonale, Temghar..." className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Warehouse Type</label>
            <select value={warehouseType} onChange={(e) => setWarehouseType(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none">
              <option>Logistics Park</option>
              <option>PEB Shed</option>
              <option>RCC + PEB Hybrid</option>
              <option>Cross-Dock Hub</option>
              <option>Cold Storage</option>
              <option>Any</option>
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Required Area (sq ft) *</label>
            <input type="number" value={requiredArea} onChange={(e) => setRequiredArea(e.target.value)} required min={100} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Min Area (sq ft)</label>
            <input type="number" value={minArea} onChange={(e) => setMinArea(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Max Area (sq ft)</label>
            <input type="number" value={maxArea} onChange={(e) => setMaxArea(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Budget (₹ / sq ft)</label>
            <input type="number" value={budgetRent} onChange={(e) => setBudgetRent(e.target.value)} placeholder="e.g. 22" className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Required Clear Height</label>
            <input value={requiredClearHeight} onChange={(e) => setRequiredClearHeight(e.target.value)} placeholder="e.g. 32 ft" className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Dock Requirements</label>
            <input value={dockRequirements} onChange={(e) => setDockRequirements(e.target.value)} placeholder="e.g. 4 docks" className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Expected Possession Date</label>
            <input type="date" value={expectedPossessionDate} onChange={(e) => setExpectedPossessionDate(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[#49657d]">Storage Requirements</label>
          <input value={storageRequirements} onChange={(e) => setStorageRequirements(e.target.value)} placeholder="FMCG palletized racking, ambient storage, hazmat compliance, etc." className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[#49657d]">Additional Requirements</label>
          <textarea value={additionalRequirements} onChange={(e) => setAdditionalRequirements(e.target.value)} rows={2} placeholder="Fire NOC, 24x7 power, container yard, etc." className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold text-[#49657d]">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#1d8a78] px-5 py-2 text-[12px] font-semibold text-white">
            {saving && <Loader2 size={13} className="animate-spin" />} {editing ? 'Save Changes' : 'Submit Requirement'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function ScheduleVisitModal({
  open,
  propertyId,
  propertyName,
  enquiryId,
  defaultName,
  defaultPhone,
  onClose,
  onDone,
}: {
  open: boolean
  propertyId: string
  propertyName: string
  enquiryId?: string
  defaultName: string
  defaultPhone: string
  onClose: () => void
  onDone: () => Promise<void>
}) {
  const { notify } = useAuth()
  const [date, setDate] = useState('')
  const [time, setTime] = useState('11:00')
  const [name, setName] = useState(defaultName)
  const [phone, setPhone] = useState(defaultPhone)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setName(defaultName)
      setPhone(defaultPhone)
      setNotes('')
    }
  }, [open, defaultName, defaultPhone])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.post('/api/customer/visits', {
        propertyId,
        enquiryId,
        scheduledDate: date,
        scheduledTime: time,
        visitorName: name,
        visitorPhone: phone,
        notes,
      })
      notify(`Site visit requested for ${propertyName}`)
      onClose()
      await onDone()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to schedule site visit', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Schedule Site Visit · ${propertyName}`} eyebrow={propertyId}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Visit Date *</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Preferred Time</label>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Visitor Name *</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Visitor Phone *</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          </div>
        </div>
        <div>
          <label className="text-[11px] font-semibold text-[#49657d]">Notes</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">
            {saving && <Loader2 size={13} className="animate-spin" />} Confirm Request
          </button>
        </div>
      </form>
    </Modal>
  )
}

function ContactGetGodownsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, notify } = useAuth()
  const [subject, setSubject] = useState('Customer Support / Advisory')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSending(true)
    try {
      await api.post('/api/public/contact', {
        name: user?.name || 'Customer',
        company: user?.company || '',
        email: user?.email || '',
        phone: user?.phone || '',
        subject,
        message,
      })
      notify('Message sent to GetGodowns advisory team')
      setMessage('')
      onClose()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to send message', 'error')
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Contact GetGodowns Team" eyebrow="Direct Support">
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="text-[11px] font-semibold text-[#49657d]">Subject</label>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
        </div>
        <div>
          <label className="text-[11px] font-semibold text-[#49657d]">Message *</label>
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} required rows={4} placeholder="How can our warehouse advisory team help?" className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
          <button type="submit" disabled={sending} className="inline-flex items-center gap-2 rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">
            {sending && <Loader2 size={13} className="animate-spin" />} Send Message
          </button>
        </div>
      </form>
    </Modal>
  )
}
