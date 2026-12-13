import { useEffect, useState } from 'react'
import {
  Activity, Building2, CalendarDays, Check, Download, Edit3, FileCheck2, Home, Loader2,
  LogOut, MessageSquare, Plus, Settings, ShieldCheck, Upload,
} from 'lucide-react'
import {
  EmptyState, LOGO, Modal, NotificationBell, ProfileSettingsModal, SkeletonCards,
  StatusPill, TinyLabel,
} from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import type { PropertyDocument, PropertyImage } from '../types'

type Tab = 'overview' | 'properties' | 'enquiries' | 'visits'

type OwnerProperty = {
  id: string
  name: string
  owner_name: string
  company_name: string
  address: string
  city: string
  state: string
  cluster: string
  micro_market: string
  area: number
  built_up_area: number
  rent: number
  clear_height: string
  dock_label: string
  warehouse_category: string
  property_type: string
  availability: 'Available' | 'Hold' | 'Leased'
  availability_date: string
  pricing_type: 'Negotiable' | 'Fixed'
  approval_status: 'Pending Verification' | 'Approved' | 'Rejected' | 'Archived'
  rejection_reason: string
  verification_tier: string
  owner_consent_status: string
  lastConfirmedLabel: string
  images: PropertyImage[]
  documents: PropertyDocument[]
}

export function OwnerPortal({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { user, logout, notify, refreshNotifications } = useAuth()
  const [tab, setTab] = useState<Tab>('overview')
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({ totalProperties: 0, activeListings: 0, pendingVerification: 0, availableArea: 0, customerEnquiries: 0 })
  const [recentActivity, setRecentActivity] = useState<{ id: string; action: string; details: string; created_at: string }[]>([])
  const [properties, setProperties] = useState<OwnerProperty[]>([])
  const [enquiries, setEnquiries] = useState<{
    id: string
    property_id: string
    property_name: string
    required_location: string
    preferred_micro_market: string
    required_area: number
    warehouse_type: string
    budget_rent: number
    expected_possession_date: string
    status: string
    match_score: number
  }[]>([])
  const [visits, setVisits] = useState<{ id: string; property_id: string; property_name: string; scheduled_date: string; scheduled_time: string; status: string; notes: string }[]>([])

  const [addOpen, setAddOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<OwnerProperty | null>(null)
  const [uploadTarget, setUploadTarget] = useState<OwnerProperty | null>(null)
  const [profileOpen, setProfileOpen] = useState(false)

  const loadAll = async () => {
    setLoading(true)
    try {
      const [dash, props, enq, vis] = await Promise.all([
        api.get<{ stats: typeof stats; recentActivity: typeof recentActivity }>('/api/owner/dashboard'),
        api.get<{ properties: OwnerProperty[] }>('/api/owner/properties'),
        api.get<{ enquiries: typeof enquiries }>('/api/owner/enquiries'),
        api.get<{ visits: typeof visits }>('/api/owner/visits'),
      ])
      setStats(dash.stats)
      setRecentActivity(dash.recentActivity)
      setProperties(props.properties)
      setEnquiries(enq.enquiries)
      setVisits(vis.visits)
      refreshNotifications()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load owner portal', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const signConsent = async (propId: string) => {
    try {
      await api.post(`/api/owner/properties/${propId}/consent`)
      notify(`Listing mandate signed for ${propId}`)
      await loadAll()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to sign consent', 'error')
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6] text-[#17324d]">
      <header className="sticky top-0 z-30 border-b border-[#dce4e8] bg-white">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <button onClick={() => onNavigate('/')}><img src={LOGO} alt="GetGodowns" className="h-10 object-contain" /></button>
            <span className="hidden rounded-full bg-[#fce9df] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#a44b30] sm:inline-block">
              Owner Portal
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setAddOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#17324d] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#224a6c]">
              <Plus size={14} /> Add Property
            </button>
            <NotificationBell onNavigate={(p) => { if (p.includes('visits')) setTab('visits'); else setTab('properties'); }} />
            <button onClick={() => setProfileOpen(true)} className="rounded-lg border border-[#dce4e8] bg-white p-2.5 text-[#49657d] hover:bg-[#f7f8f6]" title="Profile">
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
            ['overview', 'Owner Dashboard', Home],
            ['properties', `My Properties (${properties.length})`, Building2],
            ['enquiries', `Customer Enquiries (${enquiries.length})`, MessageSquare],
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
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6">
        <div className="mb-6">
          <TinyLabel>Warehouse Owner Workspace</TinyLabel>
          <h1 className="mt-1 text-[25px] font-semibold tracking-[-0.03em] text-[#17324d]">
            {user?.name} {user?.company ? `· ${user.company}` : ''}
          </h1>
        </div>

        {loading ? (
          <SkeletonCards count={3} />
        ) : (
          <>
            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                  {[
                    ['Total Properties', stats.totalProperties, 'Owned records'],
                    ['Active Listings', stats.activeListings, 'Approved & Available'],
                    ['Pending Verification', stats.pendingVerification, 'Under ops review'],
                    ['Available Area', `${stats.availableArea.toLocaleString('en-IN')} sq ft`, 'Ready to lease'],
                    ['Customer Enquiries', stats.customerEnquiries, 'Matched demand'],
                  ].map(([label, val, sub]) => (
                    <div key={String(label)} className="rounded-xl border border-[#dce4e8] bg-white p-4">
                      <TinyLabel>{label}</TinyLabel>
                      <div className="mt-3 text-[26px] font-semibold tracking-[-0.04em] text-[#17324d]">{val}</div>
                      <div className="mt-1 text-[11px] text-[#74828c]">{sub}</div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
                  <section className="rounded-xl border border-[#dce4e8] bg-white">
                    <div className="flex items-center justify-between border-b border-[#e8edef] px-5 py-4">
                      <div>
                        <TinyLabel>Portfolio</TinyLabel>
                        <h2 className="mt-1 text-[15px] font-semibold text-[#17324d]">Your Warehouse Listings</h2>
                      </div>
                      <button onClick={() => setTab('properties')} className="text-[12px] font-semibold text-[#2d6aa8] hover:underline">Manage all</button>
                    </div>
                    {properties.length === 0 ? (
                      <div className="p-6">
                        <EmptyState
                          title="No properties listed yet"
                          description="Submit your warehouse details, photos, and documents. Our ops team verifies every listing through T0–T5."
                          action={<button onClick={() => setAddOpen(true)} className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">Add Property</button>}
                        />
                      </div>
                    ) : (
                      <div className="divide-y divide-[#edf1f2]">
                        {properties.map((p) => (
                          <div key={p.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-[10px] font-semibold text-[#74828c]">{p.id}</span>
                                <StatusPill tone={p.approval_status === 'Approved' ? 'green' : p.approval_status === 'Rejected' ? 'red' : 'amber'}>
                                  {p.approval_status}
                                </StatusPill>
                                <StatusPill tone="blue" dot={false}>{p.verification_tier}</StatusPill>
                              </div>
                              <div className="mt-1 text-[14px] font-semibold text-[#17324d]">{p.name}</div>
                              <div className="text-[11px] text-[#74828c]">
                                {p.area.toLocaleString('en-IN')} sq ft · ₹{p.rent}/sq ft · {p.availability}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {p.owner_consent_status !== 'Consent signed' && (
                                <button onClick={() => signConsent(p.id)} className="inline-flex items-center gap-1 rounded-lg bg-[#e4f3ee] px-3 py-2 text-[11px] font-semibold text-[#176b5a]">
                                  <Check size={13} /> Sign Mandate
                                </button>
                              )}
                              <button onClick={() => setEditTarget(p)} className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[11px] font-semibold text-[#49657d]">
                                Edit / Availability
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="rounded-xl border border-[#dce4e8] bg-white">
                    <div className="border-b border-[#e8edef] px-5 py-4">
                      <TinyLabel>Recent Activity</TinyLabel>
                      <h2 className="mt-1 text-[15px] font-semibold text-[#17324d]">Audit Trail</h2>
                    </div>
                    <div className="divide-y divide-[#edf1f2]">
                      {recentActivity.length === 0 ? (
                        <div className="p-6 text-center text-[12px] text-[#74828c]">No activity yet.</div>
                      ) : (
                        recentActivity.slice(0, 7).map((a) => (
                          <div key={a.id} className="px-5 py-3.5">
                            <div className="flex items-center gap-2 text-[12px] font-semibold text-[#17324d]">
                              <Activity size={13} className="text-[#2d6aa8]" /> {a.action.replace(/_/g, ' ')}
                            </div>
                            {a.details && <div className="mt-1 text-[11px] text-[#74828c]">{a.details}</div>}
                            <div className="mt-1 font-mono text-[9px] text-[#9aa6ad]">{new Date(a.created_at).toLocaleString('en-IN')}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                </div>
              </div>
            )}

            {tab === 'properties' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-[18px] font-semibold text-[#17324d]">My Warehouse Properties</h2>
                  <button onClick={() => setAddOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">
                    <Plus size={14} /> Add Property
                  </button>
                </div>

                {properties.length === 0 ? (
                  <EmptyState title="No properties added" description="Use Add Property to submit your facility for verification." />
                ) : (
                  properties.map((p) => (
                    <div key={p.id} className="rounded-xl border border-[#dce4e8] bg-white p-5">
                      <div className="flex flex-col justify-between gap-4 lg:flex-row">
                        <div className="flex flex-col gap-4 sm:flex-row">
                          <img
                            src={p.images?.[0]?.file_path || '/assets/warehouses/warehouse-2.jpg'}
                            alt={p.name}
                            className="h-28 w-full rounded-xl object-cover sm:w-44"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] font-semibold text-[#74828c]">{p.id}</span>
                              <StatusPill tone={p.approval_status === 'Approved' ? 'green' : p.approval_status === 'Rejected' ? 'red' : 'amber'}>
                                {p.approval_status}
                              </StatusPill>
                              <StatusPill tone="blue" dot={false}>Verification {p.verification_tier}</StatusPill>
                              <StatusPill tone={p.availability === 'Available' ? 'green' : 'amber'} dot={false}>{p.availability}</StatusPill>
                            </div>
                            <h3 className="mt-2 text-[16px] font-semibold text-[#17324d]">{p.name}</h3>
                            <p className="mt-1 text-[12px] text-[#49657d]">
                              {p.address}, {p.city}, {p.state} · {p.area.toLocaleString('en-IN')} sq ft · ₹{p.rent}/sq ft ({p.pricing_type})
                            </p>
                            <p className="mt-1 text-[11px] text-[#74828c]">
                              {p.warehouse_category} · {p.property_type} · {p.clear_height} · {p.dock_label} · Mandate: <strong>{p.owner_consent_status}</strong>
                            </p>
                            {p.approval_status === 'Rejected' && p.rejection_reason && (
                              <div className="mt-2 rounded-lg bg-[#f9e7e5] px-3 py-1.5 text-[11px] text-[#9e413b]">
                                Feedback: {p.rejection_reason}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-start gap-2">
                          {p.owner_consent_status !== 'Consent signed' && (
                            <button onClick={() => signConsent(p.id)} className="inline-flex items-center gap-1 rounded-lg bg-[#1d8a78] px-3 py-2 text-[11px] font-semibold text-white">
                              <ShieldCheck size={13} /> Sign Consent
                            </button>
                          )}
                          <button onClick={() => setEditTarget(p)} className="inline-flex items-center gap-1 rounded-lg border border-[#dce4e8] px-3 py-2 text-[11px] font-semibold text-[#49657d]">
                            <Edit3 size={13} /> Edit / Availability
                          </button>
                          <button onClick={() => setUploadTarget(p)} className="inline-flex items-center gap-1 rounded-lg border border-[#cbd9e1] px-3 py-2 text-[11px] font-semibold text-[#285e8f]">
                            <Upload size={13} /> Upload Files
                          </button>
                        </div>
                      </div>

                      {p.documents && p.documents.length > 0 && (
                        <div className="mt-4 border-t border-[#edf1f2] pt-3">
                          <TinyLabel>Private Uploaded Documents ({p.documents.length})</TinyLabel>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {p.documents.map((d) => (
                              <a
                                key={d.id}
                                href={`/api/documents/${d.id}/download`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce4e8] bg-[#fafbfb] px-3 py-1.5 text-[11px] font-medium text-[#285e8f] hover:bg-[#edf3f6]"
                              >
                                <FileCheck2 size={13} /> {d.doc_type}: {d.original_name} <Download size={12} />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'enquiries' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-[18px] font-semibold text-[#17324d]">Matched Customer Enquiries</h2>
                  <p className="text-[12px] text-[#74828c]">Tenant identities remain confidential until a site visit or deal mandate is confirmed by GetGodowns.</p>
                </div>
                {enquiries.length === 0 ? (
                  <EmptyState title="No matched enquiries yet" description="Once your properties are approved at T3+, matching requirements will appear here." />
                ) : (
                  <div className="space-y-3">
                    {enquiries.map((e) => (
                      <div key={`${e.id}-${e.property_id}`} className="rounded-xl border border-[#dce4e8] bg-white p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-semibold text-[#74828c]">{e.id}</span>
                            <StatusPill tone="blue">{e.match_score}% Fit</StatusPill>
                            <StatusPill tone="green" dot={false}>{e.status}</StatusPill>
                          </div>
                          <span className="text-[12px] font-semibold text-[#17324d]">For: {e.property_name} ({e.property_id})</span>
                        </div>
                        <div className="mt-2 text-[13px] text-[#49657d]">
                          Requirement: <strong>{e.required_area.toLocaleString('en-IN')} sq ft</strong> in {e.required_location} ({e.preferred_micro_market || 'Any'}) · Type: {e.warehouse_type} · Budget: {e.budget_rent ? `₹${e.budget_rent}/sq ft` : 'Market'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'visits' && (
              <div className="space-y-4">
                <h2 className="text-[18px] font-semibold text-[#17324d]">Scheduled Visits to Your Warehouses</h2>
                {visits.length === 0 ? (
                  <EmptyState title="No site visits scheduled" description="Site visit schedules coordinated by GetGodowns ops will show up here." />
                ) : (
                  visits.map((v) => (
                    <div key={v.id} className="rounded-xl border border-[#dce4e8] bg-white p-5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] text-[#74828c]">{v.id} · {v.property_id}</span>
                        <StatusPill tone={v.status === 'Scheduled' ? 'green' : 'amber'}>{v.status}</StatusPill>
                      </div>
                      <h3 className="mt-1.5 text-[15px] font-semibold text-[#17324d]">{v.property_name}</h3>
                      <p className="mt-1 text-[12px] text-[#49657d]">Scheduled: {v.scheduled_date} at {v.scheduled_time}</p>
                      {v.notes && <p className="mt-1 text-[11px] text-[#74828c]">{v.notes}</p>}
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </main>

      <AddPropertyModal
        open={addOpen}
        defaultOwner={{
          ownerName: user?.name || '',
          companyName: user?.company || '',
          contactNumber: user?.phone || '',
          contactEmail: user?.email || '',
        }}
        onClose={() => setAddOpen(false)}
        onCreated={async () => {
          setAddOpen(false)
          await loadAll()
        }}
      />

      {editTarget && (
        <EditOwnerPropertyModal
          property={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={async () => {
            setEditTarget(null)
            await loadAll()
          }}
        />
      )}

      {uploadTarget && (
        <UploadOwnerFilesModal
          property={uploadTarget}
          onClose={() => setUploadTarget(null)}
          onUploaded={async () => {
            setUploadTarget(null)
            await loadAll()
          }}
        />
      )}

      <ProfileSettingsModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  )
}

function AddPropertyModal({
  open,
  defaultOwner,
  onClose,
  onCreated,
}: {
  open: boolean
  defaultOwner: { ownerName: string; companyName: string; contactNumber: string; contactEmail: string }
  onClose: () => void
  onCreated: () => Promise<void>
}) {
  const { notify } = useAuth()
  const [name, setName] = useState('')
  const [ownerName, setOwnerName] = useState(defaultOwner.ownerName)
  const [companyName, setCompanyName] = useState(defaultOwner.companyName)
  const [contactNumber, setContactNumber] = useState(defaultOwner.contactNumber)
  const [contactEmail, setContactEmail] = useState(defaultOwner.contactEmail)
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('Bhiwandi')
  const [state, setState] = useState('Maharashtra')
  const [pinCode, setPinCode] = useState('')
  const [microMarket, setMicroMarket] = useState('Mankoli')
  const [mapsLocation, setMapsLocation] = useState('')

  const [totalLandArea, setTotalLandArea] = useState('')
  const [builtUpArea, setBuiltUpArea] = useState('')
  const [area, setArea] = useState('')
  const [clearHeightFt, setClearHeightFt] = useState('')
  const [flooringType, setFlooringType] = useState('FM2 Tremix')
  const [loadingDocks, setLoadingDocks] = useState('')
  const [powerAvailability, setPowerAvailability] = useState('150 kVA')
  const [fireSafety, setFireSafety] = useState('Sprinklers + Hydrant')
  const [parkingFacilities, setParkingFacilities] = useState('Container bays available')
  const [warehouseCategory, setWarehouseCategory] = useState('Grade A')
  const [propertyType, setPropertyType] = useState('PEB Shed')

  const [rent, setRent] = useState('')
  const [expectedDeposit, setExpectedDeposit] = useState('6 months rent')
  const [maintenanceCharges, setMaintenanceCharges] = useState('₹1.00 / sq ft')
  const [lockInPeriod, setLockInPeriod] = useState('12 months')
  const [leaseDuration, setLeaseDuration] = useState('36 months')
  const [availabilityDate, setAvailabilityDate] = useState('Immediate')
  const [pricingType, setPricingType] = useState<'Negotiable' | 'Fixed'>('Negotiable')

  const [images, setImages] = useState<FileList | null>(null)
  const [layoutDocs, setLayoutDocs] = useState<FileList | null>(null)
  const [ownershipDocs, setOwnershipDocs] = useState<FileList | null>(null)
  const [otherDocs, setOtherDocs] = useState<FileList | null>(null)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!name.trim() || !address.trim() || !city.trim() || Number(area) <= 0 || Number(rent) <= 0) {
      setError('Property name, full address, city, available area (> 0), and monthly rent (> 0) are required.')
      return
    }
    setSaving(true)
    try {
      const fd = new FormData()
      fd.append('name', name)
      fd.append('ownerName', ownerName)
      fd.append('companyName', companyName)
      fd.append('contactNumber', contactNumber)
      fd.append('contactEmail', contactEmail)
      fd.append('address', address)
      fd.append('city', city)
      fd.append('state', state)
      fd.append('pinCode', pinCode)
      fd.append('cluster', microMarket)
      fd.append('microMarket', `${microMarket} · ${city}`)
      fd.append('mapsLocation', mapsLocation)
      fd.append('totalLandArea', totalLandArea)
      fd.append('builtUpArea', builtUpArea)
      fd.append('area', area)
      fd.append('clearHeightFt', clearHeightFt)
      fd.append('flooringType', flooringType)
      fd.append('loadingDocks', loadingDocks)
      fd.append('powerAvailability', powerAvailability)
      fd.append('fireSafety', fireSafety)
      fd.append('parkingFacilities', parkingFacilities)
      fd.append('warehouseCategory', warehouseCategory)
      fd.append('propertyType', propertyType)
      fd.append('rent', rent)
      fd.append('expectedDeposit', expectedDeposit)
      fd.append('maintenanceCharges', maintenanceCharges)
      fd.append('lockInPeriod', lockInPeriod)
      fd.append('leaseDuration', leaseDuration)
      fd.append('availabilityDate', availabilityDate)
      fd.append('pricingType', pricingType)

      if (images) Array.from(images).forEach((f) => fd.append('images', f))
      if (layoutDocs) Array.from(layoutDocs).forEach((f) => fd.append('layoutDocs', f))
      if (ownershipDocs) Array.from(ownershipDocs).forEach((f) => fd.append('ownershipDocs', f))
      if (otherDocs) Array.from(otherDocs).forEach((f) => fd.append('otherDocs', f))

      const res = await api.post<{ property: { id: string } }>('/api/owner/properties', fd)
      notify(`Property ${res.property.id} submitted with status Pending Verification`)
      setName('')
      setAddress('')
      setArea('')
      setRent('')
      await onCreated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Property submission failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Submit Warehouse Property" eyebrow="New Listing · Pending Verification" maxWidth="max-w-4xl">
      {error && <div className="mb-4 rounded-lg bg-[#f9e7e5] p-3 text-[12px] text-[#9e413b]">{error}</div>}
      <form onSubmit={submit} className="space-y-6">
        <section>
          <TinyLabel>1. Basic Information</TinyLabel>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Property Name *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required placeholder="Owner Name *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company Name" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} required placeholder="Contact Number *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} required placeholder="Email *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={microMarket} onChange={(e) => setMicroMarket(e.target.value)} placeholder="Micro-market (e.g. Mankoli)" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={address} onChange={(e) => setAddress(e.target.value)} required placeholder="Full Address *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] sm:col-span-2" />
            <input value={mapsLocation} onChange={(e) => setMapsLocation(e.target.value)} placeholder="Google Maps Link / Lat,Lng" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={city} onChange={(e) => setCity(e.target.value)} required placeholder="City *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={state} onChange={(e) => setState(e.target.value)} placeholder="State" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={pinCode} onChange={(e) => setPinCode(e.target.value)} placeholder="PIN Code" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          </div>
        </section>

        <section>
          <TinyLabel>2. Warehouse Specifications</TinyLabel>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            <input type="number" value={totalLandArea} onChange={(e) => setTotalLandArea(e.target.value)} placeholder="Total Land Area (sq ft)" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input type="number" value={builtUpArea} onChange={(e) => setBuiltUpArea(e.target.value)} placeholder="Built-up Area (sq ft)" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input type="number" value={area} onChange={(e) => setArea(e.target.value)} required placeholder="Available Area (sq ft) *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input type="number" value={clearHeightFt} onChange={(e) => setClearHeightFt(e.target.value)} placeholder="Clear Height (ft)" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={flooringType} onChange={(e) => setFlooringType(e.target.value)} placeholder="Flooring Type" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input type="number" value={loadingDocks} onChange={(e) => setLoadingDocks(e.target.value)} placeholder="Number of Loading Docks" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={powerAvailability} onChange={(e) => setPowerAvailability(e.target.value)} placeholder="Power Availability" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={fireSafety} onChange={(e) => setFireSafety(e.target.value)} placeholder="Fire Safety Facilities" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={parkingFacilities} onChange={(e) => setParkingFacilities(e.target.value)} placeholder="Parking Facilities" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <select value={warehouseCategory} onChange={(e) => setWarehouseCategory(e.target.value)} className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
              <option>Grade A</option><option>Grade A-</option><option>Grade B+</option><option>Grade B</option>
            </select>
            <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)} className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
              <option>PEB Shed</option><option>Logistics Park</option><option>RCC + PEB Hybrid</option><option>Cross-Dock Hub</option><option>Cold Storage</option>
            </select>
          </div>
        </section>

        <section>
          <TinyLabel>3. Commercial Details</TinyLabel>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            <input type="number" value={rent} onChange={(e) => setRent(e.target.value)} required placeholder="Monthly Rent (₹ / sq ft) *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={expectedDeposit} onChange={(e) => setExpectedDeposit(e.target.value)} placeholder="Expected Deposit" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={maintenanceCharges} onChange={(e) => setMaintenanceCharges(e.target.value)} placeholder="Maintenance Charges" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={lockInPeriod} onChange={(e) => setLockInPeriod(e.target.value)} placeholder="Lock-in Period" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={leaseDuration} onChange={(e) => setLeaseDuration(e.target.value)} placeholder="Lease Duration" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={availabilityDate} onChange={(e) => setAvailabilityDate(e.target.value)} placeholder="Availability Date" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <select value={pricingType} onChange={(e) => setPricingType(e.target.value as 'Negotiable' | 'Fixed')} className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
              <option value="Negotiable">Negotiable Pricing</option>
              <option value="Fixed">Fixed Pricing</option>
            </select>
          </div>
        </section>

        <section>
          <TinyLabel>4. Secure Uploads (Photos &amp; Private Documents)</TinyLabel>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[#dce4e8] bg-[#fafbfb] p-3">
              <label className="text-[11px] font-semibold text-[#17324d]">Property Photographs (JPG/PNG/WebP)</label>
              <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={(e) => setImages(e.target.files)} className="mt-1.5 block w-full text-[11px]" />
            </div>
            <div className="rounded-lg border border-[#dce4e8] bg-[#fafbfb] p-3">
              <label className="text-[11px] font-semibold text-[#17324d]">Warehouse Layout (PDF/Image)</label>
              <input type="file" multiple accept=".pdf,.doc,.docx,image/*" onChange={(e) => setLayoutDocs(e.target.files)} className="mt-1.5 block w-full text-[11px]" />
            </div>
            <div className="rounded-lg border border-[#dce4e8] bg-[#fafbfb] p-3">
              <label className="text-[11px] font-semibold text-[#17324d]">Ownership / Authorization Docs (Private)</label>
              <input type="file" multiple accept=".pdf,.doc,.docx,image/*" onChange={(e) => setOwnershipDocs(e.target.files)} className="mt-1.5 block w-full text-[11px]" />
            </div>
            <div className="rounded-lg border border-[#dce4e8] bg-[#fafbfb] p-3">
              <label className="text-[11px] font-semibold text-[#17324d]">Other Relevant Docs (Fire NOC, Tax)</label>
              <input type="file" multiple accept=".pdf,.doc,.docx,image/*" onChange={(e) => setOtherDocs(e.target.files)} className="mt-1.5 block w-full text-[11px]" />
            </div>
          </div>
          <p className="mt-2 text-[11px] text-[#74828c]">
            Note: Submitted properties enter as <strong>Pending Verification</strong> and are reviewed by GetGodowns ops before going live.
          </p>
        </section>

        <div className="flex justify-end gap-2 border-t border-[#e8edef] pt-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#1d8a78] px-5 py-2.5 text-[12px] font-semibold text-white">
            {saving && <Loader2 size={14} className="animate-spin" />} Submit Property
          </button>
        </div>
      </form>
    </Modal>
  )
}

function EditOwnerPropertyModal({
  property,
  onClose,
  onSaved,
}: {
  property: OwnerProperty
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const { notify } = useAuth()
  const [name, setName] = useState(property.name)
  const [availability, setAvailability] = useState(property.availability)
  const [area, setArea] = useState(String(property.area))
  const [rent, setRent] = useState(String(property.rent))
  const [availabilityDate, setAvailabilityDate] = useState(property.availability_date)
  const [pricingType, setPricingType] = useState<'Negotiable' | 'Fixed'>(property.pricing_type)
  const [saving, setSaving] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.patch(`/api/owner/properties/${property.id}`, {
        name,
        availability,
        area: Number(area),
        rent: Number(rent),
        availabilityDate,
        pricingType,
      })
      notify(`Updated ${property.id}`)
      await onSaved()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={`Edit Listing · ${property.name}`} eyebrow={property.id}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="text-[11px] font-semibold text-[#49657d]">Property Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Availability Status</label>
            <select value={availability} onChange={(e) => setAvailability(e.target.value as 'Available' | 'Hold' | 'Leased')} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
              <option value="Available">Available</option>
              <option value="Hold">Hold</option>
              <option value="Leased">Leased</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Available Area (sq ft)</label>
            <input type="number" value={area} onChange={(e) => setArea(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Monthly Rent (₹ / sq ft)</label>
            <input type="number" value={rent} onChange={(e) => setRent(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#49657d]">Pricing Type</label>
            <select value={pricingType} onChange={(e) => setPricingType(e.target.value as 'Negotiable' | 'Fixed')} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]">
              <option value="Negotiable">Negotiable</option>
              <option value="Fixed">Fixed</option>
            </select>
          </div>
        </div>
        <div>
          <label className="text-[11px] font-semibold text-[#49657d]">Availability Date</label>
          <input value={availabilityDate} onChange={(e) => setAvailabilityDate(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">
            {saving && <Loader2 size={13} className="animate-spin" />} Save Changes
          </button>
        </div>
      </form>
    </Modal>
  )
}

function UploadOwnerFilesModal({
  property,
  onClose,
  onUploaded,
}: {
  property: OwnerProperty
  onClose: () => void
  onUploaded: () => Promise<void>
}) {
  const { notify } = useAuth()
  const [images, setImages] = useState<FileList | null>(null)
  const [layoutDocs, setLayoutDocs] = useState<FileList | null>(null)
  const [ownershipDocs, setOwnershipDocs] = useState<FileList | null>(null)
  const [otherDocs, setOtherDocs] = useState<FileList | null>(null)
  const [uploading, setUploading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setUploading(true)
    try {
      const fd = new FormData()
      if (images) Array.from(images).forEach((f) => fd.append('images', f))
      if (layoutDocs) Array.from(layoutDocs).forEach((f) => fd.append('layoutDocs', f))
      if (ownershipDocs) Array.from(ownershipDocs).forEach((f) => fd.append('ownershipDocs', f))
      if (otherDocs) Array.from(otherDocs).forEach((f) => fd.append('otherDocs', f))
      await api.post(`/api/owner/properties/${property.id}/upload`, fd)
      notify(`Uploaded files to ${property.id}`)
      await onUploaded()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed', 'error')
    } finally {
      setUploading(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={`Upload Photos & Docs · ${property.name}`} eyebrow={property.id}>
      <form onSubmit={submit} className="space-y-3">
        <div className="rounded-lg border border-[#dce4e8] p-3">
          <label className="text-[11px] font-semibold">Property Photographs</label>
          <input type="file" multiple accept="image/*" onChange={(e) => setImages(e.target.files)} className="mt-1 block w-full text-[11px]" />
        </div>
        <div className="rounded-lg border border-[#dce4e8] p-3">
          <label className="text-[11px] font-semibold">Layout Plan</label>
          <input type="file" multiple accept=".pdf,.doc,.docx,image/*" onChange={(e) => setLayoutDocs(e.target.files)} className="mt-1 block w-full text-[11px]" />
        </div>
        <div className="rounded-lg border border-[#dce4e8] p-3">
          <label className="text-[11px] font-semibold">Ownership / Mandate Documents</label>
          <input type="file" multiple accept=".pdf,.doc,.docx,image/*" onChange={(e) => setOwnershipDocs(e.target.files)} className="mt-1 block w-full text-[11px]" />
        </div>
        <div className="rounded-lg border border-[#dce4e8] p-3">
          <label className="text-[11px] font-semibold">Fire NOC / Other Docs</label>
          <input type="file" multiple accept=".pdf,.doc,.docx,image/*" onChange={(e) => setOtherDocs(e.target.files)} className="mt-1 block w-full text-[11px]" />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
          <button type="submit" disabled={uploading} className="inline-flex items-center gap-2 rounded-lg bg-[#1d8a78] px-4 py-2 text-[12px] font-semibold text-white">
            {uploading && <Loader2 size={13} className="animate-spin" />} Upload Files
          </button>
        </div>
      </form>
    </Modal>
  )
}
