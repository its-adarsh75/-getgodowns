import { useEffect, useState } from 'react'
import {
  ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, Bookmark, BookmarkCheck, Building2,
  CalendarDays, Check, CheckCircle2, ChevronLeft, ChevronRight, Compass, Copy, ExternalLink,
  Loader2, LogIn, MapPin, Menu, PhoneCall, Printer, Search, ShieldCheck, SlidersHorizontal,
  Sparkles, Truck, Warehouse, X,
} from 'lucide-react'
import { EmptyState, LOGO, Modal, SkeletonCards, StatusPill, TinyLabel } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import type { PublicProperty } from '../types'
import { dashboardPathForRole } from './AuthPages'

export function PublicNavbar({
  currentPath,
  onNavigate,
}: {
  currentPath: string
  onNavigate: (path: string) => void
}) {
  const { user, logout } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  const links = [
    { label: 'Home', path: '/' },
    { label: 'Find Warehouses', path: '/warehouses' },
    { label: 'Verification (T0–T5)', path: '/#verification' },
    { label: 'Contact', path: '/#contact' },
  ]

  const go = (p: string) => {
    setMobileOpen(false)
    if (p.startsWith('/#')) {
      const id = p.slice(2)
      if (currentPath !== '/') {
        onNavigate('/')
        window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 120)
      } else {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
      }
      return
    }
    onNavigate(p)
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#dce4e8] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <button onClick={() => go('/')} className="flex items-center gap-3 text-left">
          <img src={LOGO} alt="GetGodowns · Space Made Simple" className="h-11 object-contain" />
        </button>

        <nav className="hidden items-center gap-6 md:flex">
          {links.map((l) => (
            <button
              key={l.label}
              onClick={() => go(l.path)}
              className={`text-[13px] font-medium transition ${
                currentPath === l.path ? 'text-[#17324d] underline underline-offset-8' : 'text-[#49657d] hover:text-[#17324d]'
              }`}
            >
              {l.label}
            </button>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {user ? (
            <>
              <button
                onClick={() => onNavigate(dashboardPathForRole(user.role))}
                className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#224a6c]"
              >
                Open {user.role === 'team' ? 'Ops' : user.role} Portal
              </button>
              <button
                onClick={async () => {
                  await logout()
                  onNavigate('/')
                }}
                className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] font-semibold text-[#49657d] hover:bg-[#f7f8f6]"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => onNavigate('/signup?role=owner')}
                className="rounded-lg border border-[#cbd9e1] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#17324d] hover:bg-[#f4f8fa]"
              >
                List Warehouse
              </button>
              <button
                onClick={() => onNavigate('/login')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#224a6c]"
              >
                <LogIn size={14} /> Login / Signup
              </button>
            </>
          )}
        </div>

        <button onClick={() => setMobileOpen((v) => !v)} className="rounded-lg p-2 text-[#49657d] md:hidden" aria-label="Menu">
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#e8edef] bg-white px-4 py-4 md:hidden">
          <div className="space-y-2">
            {links.map((l) => (
              <button key={l.label} onClick={() => go(l.path)} className="block w-full rounded-lg px-3 py-2 text-left text-[13px] font-medium text-[#17324d] hover:bg-[#f7f8f6]">
                {l.label}
              </button>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              {user ? (
                <button onClick={() => go(dashboardPathForRole(user.role))} className="w-full rounded-lg bg-[#17324d] py-2.5 text-[12px] font-semibold text-white">
                  Go to Dashboard
                </button>
              ) : (
                <>
                  <button onClick={() => go('/login')} className="w-full rounded-lg bg-[#17324d] py-2.5 text-[12px] font-semibold text-white">
                    Login / Signup
                  </button>
                  <button onClick={() => go('/signup?role=owner')} className="w-full rounded-lg border border-[#dce4e8] py-2.5 text-[12px] font-semibold text-[#17324d]">
                    List Your Warehouse
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  )
}

export function PublicFooter({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <footer className="border-t border-[#dce4e8] bg-[#17324d] text-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="inline-block rounded-lg bg-white px-3 py-2">
              <img src={LOGO} alt="GetGodowns" className="h-9 object-contain" />
            </div>
            <p className="mt-4 max-w-md text-[13px] leading-6 text-[#bfd0de]">
              Space Made Simple. India&apos;s evidence-first B2B warehouse discovery, T0–T5 verification, and institutional brokerage platform.
            </p>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8ea8be]">Platform</div>
            <ul className="mt-3 space-y-2 text-[13px] text-[#dce7ef]">
              <li><button onClick={() => onNavigate('/warehouses')} className="hover:underline">Find Warehouses</button></li>
              <li><button onClick={() => onNavigate('/signup?role=owner')} className="hover:underline">List Your Warehouse</button></li>
              <li><button onClick={() => onNavigate('/signup?role=customer')} className="hover:underline">Submit Requirement</button></li>
              <li><button onClick={() => onNavigate('/login')} className="hover:underline">Portal Login</button></li>
            </ul>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8ea8be]">Corridors</div>
            <ul className="mt-3 space-y-2 text-[13px] text-[#dce7ef]">
              <li>Mankoli · Bhiwandi</li>
              <li>Dhamankar Naka · Bhiwandi</li>
              <li>Anjurphata &amp; Sonale</li>
              <li>Temghar &amp; Vadpe</li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#294969] pt-6 text-[11px] text-[#8ea8be] sm:flex-row sm:items-center">
          <span>© 2026 GetGodowns · B2B Warehouse Discovery &amp; Brokerage</span>
          <span>Every public listing is T3–T5 verified with owner consent.</span>
        </div>
      </div>
    </footer>
  )
}

export function HomePage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { user, notify } = useAuth()
  const [featured, setFeatured] = useState<PublicProperty[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [minArea, setMinArea] = useState('')
  const [warehouseType, setWarehouseType] = useState('All')

  // Contact form
  const [cName, setCName] = useState(user?.name || '')
  const [cCompany, setCCompany] = useState(user?.company || '')
  const [cEmail, setCEmail] = useState(user?.email || '')
  const [cPhone, setCPhone] = useState(user?.phone || '')
  const [cMessage, setCMessage] = useState('')
  const [cSending, setCSending] = useState(false)
  const [cSent, setCSent] = useState(false)

  useEffect(() => {
    api
      .get<{ items: PublicProperty[] }>('/api/public/properties?featured=1&limit=6')
      .then((res) => setFeatured(res.items))
      .catch(() => setFeatured([]))
      .finally(() => setLoading(false))
  }, [])

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (searchQuery.trim()) params.set('q', searchQuery.trim())
    if (minArea) params.set('minArea', minArea)
    if (warehouseType !== 'All') params.set('warehouseType', warehouseType)
    onNavigate(`/warehouses${params.toString() ? `?${params.toString()}` : ''}`)
  }

  const submitContact = async (e: React.FormEvent) => {
    e.preventDefault()
    setCSending(true)
    try {
      await api.post('/api/public/contact', {
        name: cName,
        company: cCompany,
        email: cEmail,
        phone: cPhone,
        subject: 'Homepage Consultation Request',
        message: cMessage,
      })
      setCSent(true)
      setCMessage('')
      notify('Message sent to GetGodowns team')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to send message', 'error')
    } finally {
      setCSending(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6] text-[#17324d]">
      <PublicNavbar currentPath="/" onNavigate={onNavigate} />

      {/* Hero Section */}
      <section className="border-b border-[#e8d5cc] bg-gradient-to-br from-[#fffaf6] via-white to-[#edf3f6]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:px-8 lg:py-16">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#fce9df] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a44b30]">
              <Sparkles size={12} /> Verified B2B Industrial Real Estate
            </div>
            <h1 className="mt-4 text-[34px] font-semibold leading-[1.08] tracking-[-0.04em] text-[#17324d] sm:text-[48px]">
              Know exactly what you are renting before you visit.
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-7 text-[#49657d]">
              GetGodowns brings institutional clarity to B2B warehousing. Every public facility goes through physical site verification, document checks, and direct owner mandate confirmation.
            </p>

            {/* Hero Search Bar */}
            <form onSubmit={submitSearch} className="mt-7 grid gap-2.5 rounded-2xl border border-[#dce4e8] bg-white p-3 shadow-sm sm:grid-cols-[1.3fr_0.8fr_0.9fr_auto]">
              <div className="flex items-center gap-2 rounded-lg bg-[#f7f8f6] px-3 py-2.5">
                <Search size={16} className="shrink-0 text-[#74828c]" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="City, micro-market (e.g. Mankoli)..."
                  className="w-full bg-transparent text-[13px] outline-none placeholder:text-[#8a979f]"
                />
              </div>
              <select
                value={minArea}
                onChange={(e) => setMinArea(e.target.value)}
                className="rounded-lg bg-[#f7f8f6] px-3 py-2.5 text-[12px] font-medium text-[#49657d] outline-none"
              >
                <option value="">Any Area</option>
                <option value="15000">15,000+ sq ft</option>
                <option value="20000">20,000+ sq ft</option>
                <option value="30000">30,000+ sq ft</option>
                <option value="50000">50,000+ sq ft</option>
              </select>
              <select
                value={warehouseType}
                onChange={(e) => setWarehouseType(e.target.value)}
                className="rounded-lg bg-[#f7f8f6] px-3 py-2.5 text-[12px] font-medium text-[#49657d] outline-none"
              >
                <option value="All">All Types</option>
                <option value="Logistics Park">Logistics Park</option>
                <option value="PEB Shed">PEB Shed</option>
                <option value="Cross-Dock Hub">Cross-Dock Hub</option>
                <option value="Grade A">Grade A</option>
              </select>
              <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#ed1b2f] px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-[#c91629]">
                Find Warehouse <ArrowRight size={15} />
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                onClick={() => onNavigate(user?.role === 'owner' ? '/owner' : '/signup?role=owner')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#cbd9e1] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#17324d] hover:bg-[#edf3f6]"
              >
                <Warehouse size={15} className="text-[#1d8a78]" /> List Your Warehouse
              </button>
              <button
                onClick={() => onNavigate(user?.role === 'customer' ? '/customer' : '/signup?role=customer')}
                className="inline-flex items-center gap-2 rounded-lg border border-transparent px-3 py-2.5 text-[13px] font-semibold text-[#2d6aa8] hover:underline"
              >
                Submit Custom Requirement <ArrowUpRight size={15} />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-center">
            {featured[0] ? (
              <div className="w-full overflow-hidden rounded-2xl border border-[#dce4e8] bg-white shadow-md">
                <div className="relative h-56 overflow-hidden">
                  <img src={featured[0].images?.[0]?.file_path || '/assets/warehouses/warehouse-1.jpg'} alt={featured[0].name} className="h-full w-full object-cover" />
                  <div className="absolute left-3 top-3 flex gap-2">
                    <StatusPill tone="green">{featured[0].verificationTier} Verified</StatusPill>
                    <StatusPill tone="blue" dot={false}>Featured Preview</StatusPill>
                  </div>
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <TinyLabel>{featured[0].id} · {featured[0].microMarket}</TinyLabel>
                      <h3 className="mt-1 text-[17px] font-semibold text-[#17324d]">{featured[0].name}</h3>
                    </div>
                    <div className="text-right">
                      <div className="text-[16px] font-semibold text-[#17324d]">₹{featured[0].rent}/sq ft</div>
                      <div className="font-mono text-[10px] text-[#74828c]">{featured[0].area.toLocaleString('en-IN')} sq ft</div>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-[#f7f8f6] p-2">
                      <div className="text-[12px] font-semibold text-[#17324d]">{featured[0].clearHeight}</div>
                      <div className="text-[10px] text-[#74828c]">Clear Height</div>
                    </div>
                    <div className="rounded-lg bg-[#f7f8f6] p-2">
                      <div className="text-[12px] font-semibold text-[#1d8a78]">{featured[0].dockLabel}</div>
                      <div className="text-[10px] text-[#74828c]">Loading</div>
                    </div>
                    <div className="rounded-lg bg-[#f7f8f6] p-2">
                      <div className="text-[12px] font-semibold text-[#17324d]">{featured[0].lastConfirmedLabel}</div>
                      <div className="text-[10px] text-[#74828c]">Confirmed</div>
                    </div>
                  </div>
                  <button
                    onClick={() => onNavigate(`/warehouses/${featured[0].id}`)}
                    className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#17324d] py-2.5 text-[12px] font-semibold text-white hover:bg-[#224a6c]"
                  >
                    Inspect Property Preview <ArrowUpRight size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full overflow-hidden rounded-2xl border border-[#dce4e8] bg-white shadow-md">
                <img src="/assets/warehouses/warehouse-1.jpg" alt="Verified Grade-A Logistics Park" className="h-56 w-full object-cover" />
                <div className="p-5">
                  <div className="flex items-center justify-between">
                    <TinyLabel>Evidence-backed inventory</TinyLabel>
                    <StatusPill tone="green">T3–T5 Verified</StatusPill>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-lg bg-[#f7f8f6] p-2.5">
                      <div className="text-[17px] font-semibold text-[#17324d]">T0–T5</div>
                      <div className="text-[10px] text-[#74828c]">Verification Ladder</div>
                    </div>
                    <div className="rounded-lg bg-[#f7f8f6] p-2.5">
                      <div className="text-[17px] font-semibold text-[#1d8a78]">&lt;48h</div>
                      <div className="text-[10px] text-[#74828c]">Verified Shortlist</div>
                    </div>
                    <div className="rounded-lg bg-[#f7f8f6] p-2.5">
                      <div className="text-[17px] font-semibold text-[#17324d]">100%</div>
                      <div className="text-[10px] text-[#74828c]">Owner Consent</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Featured Properties */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <TinyLabel>Live Verified Inventory</TinyLabel>
            <h2 className="mt-1 text-[26px] font-semibold tracking-[-0.03em] text-[#17324d]">Featured Warehouses</h2>
          </div>
          <button onClick={() => onNavigate('/warehouses')} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#2d6aa8] hover:underline">
            Explore all verified listings <ArrowRight size={15} />
          </button>
        </div>

        {loading ? (
          <SkeletonCards count={3} />
        ) : featured.length === 0 ? (
          <EmptyState title="No featured properties right now" description="Browse the full warehouse catalog or submit a custom requirement." action={<button onClick={() => onNavigate('/warehouses')} className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">Browse catalog</button>} />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {featured.map((prop) => (
              <WarehouseCard key={prop.id} property={prop} onView={() => onNavigate(`/warehouses/${prop.id}`)} />
            ))}
          </div>
        )}
      </section>

      {/* How It Works & Why Choose GetGodowns */}
      <section className="border-y border-[#dce4e8] bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <TinyLabel>How It Works</TinyLabel>
              <h2 className="mt-1 text-[25px] font-semibold tracking-[-0.03em] text-[#17324d]">From requirement to lease without guesswork</h2>
              <div className="mt-6 space-y-4">
                {[
                  ['01', 'Submit Requirement or Search', 'Filter verified spaces by sq. ft., clear height, dock doors, micro-market, and monthly rent budget.'],
                  ['02', 'Get Explainable Shortlists', 'Every match is scored on area fit, specs, owner consent, and T3–T5 evidence status.'],
                  ['03', 'Inspect & Close Transparently', 'Schedule guided site visits and negotiate commercial terms directly with mandate-verified owners.'],
                ].map(([num, title, desc]) => (
                  <div key={num} className="flex gap-4 rounded-xl border border-[#e8edef] bg-[#fafbfb] p-4">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#17324d] font-mono text-[12px] font-semibold text-white">{num}</div>
                    <div>
                      <h3 className="text-[14px] font-semibold text-[#17324d]">{title}</h3>
                      <p className="mt-1 text-[12px] leading-5 text-[#74828c]">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <TinyLabel>Why Choose GetGodowns</TinyLabel>
              <h2 className="mt-1 text-[25px] font-semibold tracking-[-0.03em] text-[#17324d]">Built for industrial teams and 3PL operators</h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {[
                  { icon: ShieldCheck, title: 'Zero Unverified Claims', desc: 'Unverified listings stay internal. Public buyers only see site-visited T3+ properties.' },
                  { icon: CalendarDays, title: 'Freshness Guarantee', desc: 'Availability and commercial asks are actively reconfirmed so you never tour leased sheds.' },
                  { icon: Truck, title: 'Spec-Level Accuracy', desc: 'Clear height, dock levelers, Tremix flooring, and Fire NOC details confirmed on-site.' },
                  { icon: Compass, title: 'Direct Mandate Clarity', desc: 'Owner identity and listing authorization verified before shortlisting.' },
                ].map((f) => {
                  const Icon = f.icon
                  return (
                    <div key={f.title} className="rounded-xl border border-[#dce4e8] bg-white p-4">
                      <div className="inline-flex rounded-lg bg-[#e4f3ee] p-2 text-[#176b5a]">
                        <Icon size={17} />
                      </div>
                      <h3 className="mt-3 text-[13px] font-semibold text-[#17324d]">{f.title}</h3>
                      <p className="mt-1 text-[12px] leading-5 text-[#74828c]">{f.desc}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Verification T0-T5 Process */}
      <section id="verification" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-7 max-w-2xl">
          <TinyLabel>T0–T5 Verification Standard</TinyLabel>
          <h2 className="mt-1 text-[26px] font-semibold tracking-[-0.03em] text-[#17324d]">Progressive trust before any space goes live</h2>
          <p className="mt-2 text-[13px] leading-6 text-[#74828c]">
            Submitting a warehouse does not mark it verified. Our operations team advances each facility through six explicit gates.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {[
            ['T0', 'Raw Lead', 'Initial property lead logged internally.'],
            ['T1', 'Identity Captured', 'Address, area, and specs captured.'],
            ['T2', 'Owner Verified', 'Owner contact and mandate confirmed.'],
            ['T3', 'Site Visited', 'Physical inspection & photos completed.'],
            ['T4', 'Docs Checked', 'Ownership, layout & Fire NOC reviewed.'],
            ['T5', 'Customer-Ready', 'Full commercial & availability sign-off.'],
          ].map(([tier, name, desc], i) => (
            <div key={tier} className="rounded-xl border border-[#dce4e8] bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[14px] font-bold text-[#17324d]">{tier}</span>
                <StatusPill tone={i >= 3 ? 'green' : i === 2 ? 'blue' : 'slate'} dot={false}>
                  {i >= 3 ? 'Public eligible' : 'Internal'}
                </StatusPill>
              </div>
              <div className="mt-2.5 text-[13px] font-semibold text-[#17324d]">{name}</div>
              <p className="mt-1 text-[11px] leading-4 text-[#74828c]">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Locations We Serve */}
      <section className="border-t border-[#dce4e8] bg-[#edf3f6]/55 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <TinyLabel>Locations We Serve</TinyLabel>
          <h2 className="mt-1 text-[24px] font-semibold text-[#17324d]">Deep micro-market coverage in Bhiwandi &amp; MMR</h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            {[
              ['Mankoli', 'Grade-A e-commerce & D2C corridor'],
              ['Dhamankar Naka', 'High-throughput urban distribution'],
              ['Anjurphata', 'Heavy freight & regional parks'],
              ['Vadpe · Sonale · Temghar', 'NH-3 highway-connected industrial belts'],
            ].map(([name, note]) => (
              <button
                key={name}
                onClick={() => onNavigate(`/warehouses?q=${encodeURIComponent(name.split(' ')[0])}`)}
                className="rounded-xl border border-[#dce4e8] bg-white p-4 text-left transition hover:border-[#2d6aa8]"
              >
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#17324d]">
                  <MapPin size={14} className="text-[#ed1b2f]" /> {name}
                </div>
                <p className="mt-1 text-[11px] text-[#74828c]">{note}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 rounded-2xl border border-[#dce4e8] bg-white p-6 sm:p-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <TinyLabel>Contact GetGodowns</TinyLabel>
            <h2 className="mt-1 text-[26px] font-semibold tracking-[-0.03em] text-[#17324d]">Talk to our industrial advisory desk</h2>
            <p className="mt-2 text-[13px] leading-6 text-[#74828c]">
              Need a multi-city shortlist, cold storage specs, or build-to-suit warehousing? Send us a message directly — our team logs every request in the operations queue.
            </p>
            <div className="mt-6 space-y-3 text-[13px] text-[#49657d]">
              <div className="flex items-center gap-2.5"><PhoneCall size={15} className="text-[#1d8a78]" /> +91 98200 10001 · Bhiwandi &amp; Mumbai Ops</div>
              <div className="flex items-center gap-2.5"><Building2 size={15} className="text-[#2d6aa8]" /> Mankoli Naka Operations Desk, Bhiwandi 421302</div>
            </div>
          </div>

          <form onSubmit={submitContact} className="space-y-3">
            {cSent && (
              <div className="rounded-lg border border-[#cfe2dc] bg-[#eff8f4] px-3.5 py-2.5 text-[12px] text-[#176b5a]">
                Thank you! Your message has been logged in our system and our team has been notified.
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={cName} onChange={(e) => setCName(e.target.value)} required placeholder="Your Name *" className="rounded-lg border border-[#dce4e8] px-3.5 py-2.5 text-[12px] outline-none focus:border-[#2d6aa8]" />
              <input value={cCompany} onChange={(e) => setCCompany(e.target.value)} placeholder="Company Name" className="rounded-lg border border-[#dce4e8] px-3.5 py-2.5 text-[12px] outline-none focus:border-[#2d6aa8]" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input type="email" value={cEmail} onChange={(e) => setCEmail(e.target.value)} required placeholder="Work Email *" className="rounded-lg border border-[#dce4e8] px-3.5 py-2.5 text-[12px] outline-none focus:border-[#2d6aa8]" />
              <input value={cPhone} onChange={(e) => setCPhone(e.target.value)} placeholder="Phone Number" className="rounded-lg border border-[#dce4e8] px-3.5 py-2.5 text-[12px] outline-none focus:border-[#2d6aa8]" />
            </div>
            <textarea value={cMessage} onChange={(e) => setCMessage(e.target.value)} required rows={3} placeholder="Tell us about your warehouse requirement or listing..." className="w-full rounded-lg border border-[#dce4e8] px-3.5 py-2.5 text-[12px] outline-none focus:border-[#2d6aa8]" />
            <button type="submit" disabled={cSending} className="inline-flex items-center gap-2 rounded-lg bg-[#17324d] px-5 py-2.5 text-[12px] font-semibold text-white hover:bg-[#224a6c] disabled:opacity-60">
              {cSending && <Loader2 size={14} className="animate-spin" />} Send Message
            </button>
          </form>
        </div>
      </section>

      <PublicFooter onNavigate={onNavigate} />
    </div>
  )
}

export function WarehouseCard({
  property,
  onView,
  onToggleSave,
}: {
  property: PublicProperty
  onView: () => void
  onToggleSave?: (property: PublicProperty) => void
}) {
  const img = property.images?.[0]?.file_path || '/assets/warehouses/warehouse-1.jpg'
  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border border-[#dce4e8] bg-white transition hover:-translate-y-0.5 hover:border-[#b7cddb] hover:shadow-md">
      <div className="relative h-44 overflow-hidden bg-[#edf3f6]">
        <img src={img} alt={property.name} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <StatusPill tone="green">{property.verificationTier} Verified</StatusPill>
        </div>
        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          <StatusPill tone={property.availability === 'Available' ? 'blue' : property.availability === 'Hold' ? 'amber' : 'slate'} dot={false}>
            {property.availability}
          </StatusPill>
          {onToggleSave && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                onToggleSave(property)
              }}
              className="rounded-full bg-white/95 p-1.5 text-[#17324d] shadow-sm hover:bg-white"
              title={property.isSaved ? 'Remove from saved' : 'Save warehouse'}
            >
              {property.isSaved ? <BookmarkCheck size={15} className="text-[#1d8a78]" /> : <Bookmark size={15} />}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#83909a]">
          {property.id} · {property.microMarket || property.cluster}
        </div>
        <h3 className="mt-1.5 text-[16px] font-semibold text-[#17324d]">{property.name}</h3>
        <div className="mt-1 flex items-center gap-1.5 text-[12px] text-[#74828c]">
          <MapPin size={13} className="shrink-0 text-[#ed1b2f]" /> {property.city}, {property.state}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-[#f7f8f6] p-3">
          <div>
            <TinyLabel>Available Area</TinyLabel>
            <div className="mt-0.5 text-[13px] font-semibold text-[#17324d]">{property.area.toLocaleString('en-IN')} sq ft</div>
          </div>
          <div>
            <TinyLabel>Rent</TinyLabel>
            <div className="mt-0.5 text-[13px] font-semibold text-[#17324d]">
              {property.rent > 0 ? `₹${property.rent} / sq ft` : 'Contact for Pricing'}
            </div>
          </div>
          <div>
            <TinyLabel>Clear Height</TinyLabel>
            <div className="mt-0.5 text-[12px] font-medium text-[#49657d]">{property.clearHeight}</div>
          </div>
          <div>
            <TinyLabel>Type</TinyLabel>
            <div className="mt-0.5 text-[12px] font-medium text-[#49657d]">{property.propertyType}</div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#edf1f2] pt-3">
          <span className="text-[11px] text-[#74828c]">Confirmed {property.lastConfirmedLabel}</span>
          <button onClick={onView} className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2d6aa8] hover:underline">
            View Details <ArrowUpRight size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}

export function WarehouseSearchPage({
  initialParams,
  onNavigate,
}: {
  initialParams: URLSearchParams
  onNavigate: (path: string) => void
}) {
  const { user, notify } = useAuth()
  const [q, setQ] = useState(initialParams.get('q') || '')
  const [city, setCity] = useState(initialParams.get('city') || 'All')
  const [microMarket, setMicroMarket] = useState(initialParams.get('microMarket') || 'All')
  const [minArea, setMinArea] = useState(initialParams.get('minArea') || '')
  const [maxArea, setMaxArea] = useState(initialParams.get('maxArea') || '')
  const [warehouseType, setWarehouseType] = useState(initialParams.get('warehouseType') || 'All')
  const [maxBudget, setMaxBudget] = useState(initialParams.get('maxBudget') || '')
  const [minHeight, setMinHeight] = useState(initialParams.get('minHeight') || '')
  const [minDocks, setMinDocks] = useState(initialParams.get('minDocks') || '')
  const [tier, setTier] = useState(initialParams.get('tier') || 'All')
  const [availability, setAvailability] = useState(initialParams.get('availability') || 'All')
  const [sort, setSort] = useState('featured')
  const [page, setPage] = useState(1)

  const [items, setItems] = useState<PublicProperty[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [facets, setFacets] = useState<{ cities: string[]; clusters: string[]; types: string[] }>({ cities: [], clusters: [], types: [] })
  const [loading, setLoading] = useState(true)
  const [showFilters, setShowFilters] = useState(true)

  const load = async (targetPage = page) => {
    setLoading(true)
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (city !== 'All') params.set('city', city)
    if (microMarket !== 'All') params.set('microMarket', microMarket)
    if (minArea) params.set('minArea', minArea)
    if (maxArea) params.set('maxArea', maxArea)
    if (warehouseType !== 'All') params.set('warehouseType', warehouseType)
    if (maxBudget) params.set('maxBudget', maxBudget)
    if (minHeight) params.set('minHeight', minHeight)
    if (minDocks) params.set('minDocks', minDocks)
    if (tier !== 'All') params.set('tier', tier)
    if (availability !== 'All') params.set('availability', availability)
    params.set('sort', sort)
    params.set('page', String(targetPage))
    params.set('limit', '9')

    try {
      const res = await api.get<{
        items: PublicProperty[]
        total: number
        totalPages: number
        facets: { cities: string[]; clusters: string[]; types: string[] }
      }>(`/api/public/properties?${params.toString()}`)
      setItems(res.items)
      setTotal(res.total)
      setTotalPages(res.totalPages)
      setFacets(res.facets)
    } catch {
      notify('Failed to load warehouse listings', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(page)
  }, [page, sort])

  const resetFilters = async () => {
    setQ('')
    setCity('All')
    setMicroMarket('All')
    setMinArea('')
    setMaxArea('')
    setWarehouseType('All')
    setMaxBudget('')
    setMinHeight('')
    setMinDocks('')
    setTier('All')
    setAvailability('All')
    setPage(1)
    setLoading(true)
    try {
      const res = await api.get<{
        items: PublicProperty[]
        total: number
        totalPages: number
        facets: { cities: string[]; clusters: string[]; types: string[] }
      }>(`/api/public/properties?sort=${encodeURIComponent(sort)}&page=1&limit=9`)
      setItems(res.items)
      setTotal(res.total)
      setTotalPages(res.totalPages)
      setFacets(res.facets)
    } catch {
      notify('Failed to load warehouse listings', 'error')
    } finally {
      setLoading(false)
    }
  }

  const toggleSave = async (prop: PublicProperty) => {
    if (!user) {
      notify('Please sign in as a customer to save warehouses', 'info')
      onNavigate('/login')
      return
    }
    if (user.role !== 'customer' && user.role !== 'admin') {
      notify('Only customer accounts can bookmark properties', 'info')
      return
    }
    try {
      if (prop.isSaved) {
        await api.delete(`/api/customer/saved/${prop.id}`)
        notify(`Removed ${prop.name} from saved`)
      } else {
        await api.post(`/api/customer/saved/${prop.id}`)
        notify(`Saved ${prop.name}`)
      }
      setItems((prev) => prev.map((it) => (it.id === prop.id ? { ...it, isSaved: !it.isSaved } : it)))
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Action failed', 'error')
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6] text-[#17324d]">
      <PublicNavbar currentPath="/warehouses" onNavigate={onNavigate} />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <TinyLabel>Verified Warehouse Search</TinyLabel>
            <h1 className="mt-1 text-[28px] font-semibold tracking-[-0.03em] text-[#17324d]">
              Explore T3–T5 Verified Spaces
            </h1>
            <p className="mt-1 text-[13px] text-[#74828c]">{total} database-verified {total === 1 ? 'listing' : 'listings'} matching your filters.</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowFilters((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce4e8] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#49657d]">
              <SlidersHorizontal size={14} /> {showFilters ? 'Hide filters' : 'Show filters'}
            </button>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-lg border border-[#dce4e8] bg-white px-3 py-2 text-[12px] font-medium text-[#49657d] outline-none">
              <option value="featured">Sort: Featured &amp; Verified</option>
              <option value="rent_asc">Rent: Low to High</option>
              <option value="rent_desc">Rent: High to Low</option>
              <option value="area_desc">Area: Largest First</option>
              <option value="area_asc">Area: Smallest First</option>
              <option value="newest">Newest Listed</option>
            </select>
          </div>
        </div>

        {showFilters && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setPage(1)
              load(1)
            }}
            className="mb-6 rounded-xl border border-[#dce4e8] bg-white p-5 shadow-sm"
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="lg:col-span-2">
                <label className="text-[11px] font-semibold text-[#49657d]">Search location, cluster, or property</label>
                <div className="mt-1 flex items-center gap-2 rounded-lg border border-[#dce4e8] bg-[#fafbfb] px-3 py-2">
                  <Search size={14} className="text-[#8a979f]" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mankoli, Saptarshi, GG-024..." className="w-full bg-transparent text-[12px] outline-none" />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#49657d]">City</label>
                <select value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none">
                  <option value="All">All Cities</option>
                  {facets.cities.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#49657d]">Micro-market</label>
                <select value={microMarket} onChange={(e) => setMicroMarket(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none">
                  <option value="All">All Micro-markets</option>
                  {facets.clusters.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#49657d]">Warehouse Type</label>
                <select value={warehouseType} onChange={(e) => setWarehouseType(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none">
                  <option value="All">All Types</option>
                  {facets.types.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#49657d]">Min Area (sq ft)</label>
                <input type="number" value={minArea} onChange={(e) => setMinArea(e.target.value)} placeholder="e.g. 15000" className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#49657d]">Max Area (sq ft)</label>
                <input type="number" value={maxArea} onChange={(e) => setMaxArea(e.target.value)} placeholder="e.g. 60000" className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#49657d]">Max Budget (₹/sq ft)</label>
                <input type="number" value={maxBudget} onChange={(e) => setMaxBudget(e.target.value)} placeholder="e.g. 25" className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#49657d]">Min Clear Height (ft)</label>
                <input type="number" value={minHeight} onChange={(e) => setMinHeight(e.target.value)} placeholder="e.g. 30" className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-[#49657d]">Min Docks</label>
                  <input type="number" value={minDocks} onChange={(e) => setMinDocks(e.target.value)} placeholder="e.g. 4" className="mt-1 w-full rounded-lg border border-[#dce4e8] px-2.5 py-2 text-[12px] outline-none" />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#49657d]">Tier</label>
                  <select value={tier} onChange={(e) => setTier(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-2 py-2 text-[12px] outline-none">
                    <option value="All">T3–T5</option>
                    <option value="T5">T5</option>
                    <option value="T4">T4</option>
                    <option value="T3">T3</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#edf1f2] pt-3">
              <div className="flex items-center gap-2 text-[12px]">
                <span className="font-semibold text-[#49657d]">Availability:</span>
                {['All', 'Available', 'Hold'].map((av) => (
                  <button
                    key={av}
                    type="button"
                    onClick={() => setAvailability(av)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                      availability === av ? 'bg-[#17324d] text-white' : 'bg-[#f2f5f6] text-[#49657d]'
                    }`}
                  >
                    {av}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={resetFilters} className="rounded-lg border border-[#dce4e8] px-3.5 py-2 text-[12px] font-semibold text-[#49657d] hover:bg-[#f7f8f6]">
                  Reset
                </button>
                <button type="submit" className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#224a6c]">
                  Apply Filters
                </button>
              </div>
            </div>
          </form>
        )}

        {loading ? (
          <SkeletonCards count={6} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No verified warehouses match these filters"
            description="Try widening your area or budget range, or submit a custom requirement so our team can source matching units."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <button onClick={resetFilters} className="rounded-lg border border-[#dce4e8] bg-white px-4 py-2 text-[12px] font-semibold text-[#17324d]">
                  Clear filters
                </button>
                <button onClick={() => onNavigate(user ? '/customer' : '/signup?role=customer')} className="rounded-lg bg-[#1d8a78] px-4 py-2 text-[12px] font-semibold text-white">
                  Submit custom requirement
                </button>
              </div>
            }
          />
        ) : (
          <>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {items.map((prop) => (
                <WarehouseCard key={prop.id} property={prop} onView={() => onNavigate(`/warehouses/${prop.id}`)} onToggleSave={toggleSave} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#dce4e8] bg-white px-3 py-2 text-[12px] font-semibold text-[#49657d] disabled:opacity-40"
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <span className="px-3 font-mono text-[12px] text-[#49657d]">
                  Page {page} of {totalPages}
                </span>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#dce4e8] bg-white px-3 py-2 text-[12px] font-semibold text-[#49657d] disabled:opacity-40"
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <PublicFooter onNavigate={onNavigate} />
    </div>
  )
}

export function WarehouseDetailPage({
  propertyId,
  onNavigate,
}: {
  propertyId: string
  onNavigate: (path: string) => void
}) {
  const { user, notify } = useAuth()
  const [property, setProperty] = useState<PublicProperty | null>(null)
  const [similar, setSimilar] = useState<PublicProperty[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeImage, setActiveImage] = useState(0)
  const [visitOpen, setVisitOpen] = useState(false)
  const [callbackOpen, setCallbackOpen] = useState(false)
  const [cbName, setCbName] = useState(user?.name || '')
  const [cbPhone, setCbPhone] = useState(user?.phone || '')
  const [cbEmail, setCbEmail] = useState(user?.email || '')
  const [cbNote, setCbNote] = useState('')
  const [cbSending, setCbSending] = useState(false)
  const [visitDate, setVisitDate] = useState('')
  const [visitTime, setVisitTime] = useState('11:00')
  const [visitorName, setVisitorName] = useState(user?.name || '')
  const [visitorPhone, setVisitorPhone] = useState(user?.phone || '')
  const [visitNotes, setVisitNotes] = useState('')
  const [submittingVisit, setSubmittingVisit] = useState(false)

  useEffect(() => {
    setLoading(true)
    setActiveImage(0)
    Promise.all([
      api.get<{ property: PublicProperty }>(`/api/public/properties/${encodeURIComponent(propertyId)}`),
      api.get<{ items: PublicProperty[] }>('/api/public/properties?limit=4'),
    ])
      .then(([res, listRes]) => {
        setProperty(res.property)
        setSimilar(listRes.items.filter((x) => x.id !== res.property.id).slice(0, 3))
        setError('')
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Warehouse not found.'))
      .finally(() => setLoading(false))
  }, [propertyId])

  const handleSave = async () => {
    if (!property) return
    if (!user) {
      notify('Sign in as a customer to save properties', 'info')
      onNavigate('/login')
      return
    }
    try {
      if (property.isSaved) {
        await api.delete(`/api/customer/saved/${property.id}`)
        setProperty({ ...property, isSaved: false })
        notify('Removed from saved warehouses')
      } else {
        await api.post(`/api/customer/saved/${property.id}`)
        setProperty({ ...property, isSaved: true })
        notify('Warehouse saved to your portal')
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update bookmark', 'error')
    }
  }

  const handleScheduleVisit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!property) return
    setSubmittingVisit(true)
    try {
      await api.post('/api/customer/visits', {
        propertyId: property.id,
        scheduledDate: visitDate,
        scheduledTime: visitTime,
        visitorName,
        visitorPhone,
        notes: visitNotes,
      })
      notify('Site visit request submitted!')
      setVisitOpen(false)
      setVisitNotes('')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to schedule visit', 'error')
    } finally {
      setSubmittingVisit(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f8f6]">
        <PublicNavbar currentPath="/warehouses" onNavigate={onNavigate} />
        <div className="mx-auto max-w-6xl px-4 py-10">
          <SkeletonCards count={2} />
        </div>
      </div>
    )
  }

  if (error || !property) {
    return (
      <div className="min-h-screen bg-[#f7f8f6]">
        <PublicNavbar currentPath="/warehouses" onNavigate={onNavigate} />
        <div className="mx-auto max-w-3xl px-4 py-16">
          <EmptyState
            title="Warehouse listing unavailable"
            description={error || 'This property may still be under verification or archived.'}
            action={<button onClick={() => onNavigate('/warehouses')} className="rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">Back to verified catalog</button>}
          />
        </div>
      </div>
    )
  }

  const copyShareLink = async () => {
    await navigator.clipboard.writeText(window.location.href)
    notify('Listing preview link copied')
  }

  const submitCallback = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!property) return
    setCbSending(true)
    try {
      await api.post('/api/public/contact', {
        name: cbName,
        company: user?.company || '',
        email: cbEmail,
        phone: cbPhone,
        subject: `Property Callback: ${property.id} · ${property.name}`,
        message: cbNote || `Interested in ${property.name} (${property.area.toLocaleString('en-IN')} sq ft). Please share commercial deck.`,
      })
      notify('Advisory desk notified — we will call you shortly')
      setCallbackOpen(false)
      setCbNote('')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to send request', 'error')
    } finally {
      setCbSending(false)
    }
  }

  const gallery = property.images.length > 0 ? property.images : [{ id: 'default', file_path: '/assets/warehouses/warehouse-1.jpg', original_name: property.name, is_primary: 1 }]
  const mapsHref = property.mapsLocation
    ? property.mapsLocation.startsWith('http')
      ? property.mapsLocation
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(property.mapsLocation)}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${property.cluster}, ${property.city}, ${property.state}`)}`

  return (
    <div className="min-h-screen bg-[#f7f8f6] text-[#17324d]">
      <PublicNavbar currentPath="/warehouses" onNavigate={onNavigate} />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#74828c]">
            <button onClick={() => onNavigate('/')} className="hover:text-[#17324d]">Home</button>
            <span>/</span>
            <button onClick={() => onNavigate('/warehouses')} className="hover:text-[#17324d]">Warehouses</button>
            <span>/</span>
            <span className="font-mono text-[#17324d] font-semibold">{property.id}</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={copyShareLink} className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce4e8] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#49657d] hover:bg-[#f7f8f6]">
              <Copy size={13} /> Share Link
            </button>
            <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce4e8] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#49657d] hover:bg-[#f7f8f6]">
              <Printer size={13} /> Print Spec Sheet
            </button>
            <button onClick={() => onNavigate('/warehouses')} className="inline-flex items-center gap-1 rounded-lg border border-[#dce4e8] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#49657d] hover:bg-[#f7f8f6]">
              <ArrowLeft size={13} /> All Listings
            </button>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1.35fr_0.85fr]">
          {/* Left column: Gallery + Specs + Verification */}
          <div className="space-y-6">
            <div className="overflow-hidden rounded-2xl border border-[#dce4e8] bg-white">
              <div className="relative h-[340px] bg-[#edf3f6] sm:h-[420px]">
                <img src={gallery[activeImage]?.file_path} alt={property.name} className="h-full w-full object-cover" />
                <div className="absolute left-4 top-4 flex gap-2">
                  <StatusPill tone="green">{property.verificationTier} Verified</StatusPill>
                  <StatusPill tone={property.availability === 'Available' ? 'blue' : 'amber'}>{property.availability}</StatusPill>
                </div>
              </div>
              {gallery.length > 1 && (
                <div className="flex gap-2 overflow-x-auto border-t border-[#e8edef] p-3">
                  {gallery.map((img, i) => (
                    <button
                      key={img.id}
                      onClick={() => setActiveImage(i)}
                      className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 ${i === activeImage ? 'border-[#17324d]' : 'border-transparent opacity-75'}`}
                    >
                      <img src={img.file_path} alt={img.original_name} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#dce4e8] bg-white p-6">
              <TinyLabel>Warehouse Specifications</TinyLabel>
              <h2 className="mt-1 text-[18px] font-semibold text-[#17324d]">Technical &amp; Facility Overview</h2>
              {property.publicSummary && <p className="mt-2 text-[13px] leading-6 text-[#49657d]">{property.publicSummary}</p>}
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {[
                  ['Available Area', `${property.area.toLocaleString('en-IN')} sq ft`],
                  ['Built-up Area', property.builtUpArea ? `${property.builtUpArea.toLocaleString('en-IN')} sq ft` : 'Same as usable'],
                  ['Total Land Area', property.totalLandArea ? `${property.totalLandArea.toLocaleString('en-IN')} sq ft` : 'Park campus'],
                  ['Clear Height', property.clearHeight],
                  ['Loading Docks', property.dockLabel],
                  ['Flooring Type', property.flooringType],
                  ['Warehouse Category', property.warehouseCategory],
                  ['Property Type', property.propertyType],
                  ['Power Availability', property.powerAvailability],
                  ['Fire Safety', property.fireSafety],
                  ['Parking & Yard', property.parkingFacilities],
                  ['PIN Code', property.pinCode || '421302'],
                ].map(([label, val]) => (
                  <div key={label} className="rounded-lg border border-[#edf1f2] bg-[#fafbfb] p-3">
                    <TinyLabel>{label}</TinyLabel>
                    <div className="mt-1 text-[13px] font-semibold text-[#17324d]">{val}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Public Verification Summary */}
            <div className="rounded-2xl border border-[#cfe2dc] bg-[#eff8f4] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <BadgeCheck size={20} className="text-[#176b5a]" />
                  <div>
                    <TinyLabel>Evidence Ledger Verification</TinyLabel>
                    <h3 className="text-[16px] font-semibold text-[#17324d]">Verified at {property.verificationTier}</h3>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#176b5a]">
                  Last confirmed: {property.lastConfirmedLabel}
                </span>
              </div>
              {property.verificationSummary && (
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {[
                    ['Property info verified', property.verificationSummary.infoVerified],
                    ['Owner identity & mandate verified', property.verificationSummary.ownerIdentityVerified],
                    ['Physical site inspection completed', property.verificationSummary.physicalInspectionDone],
                    ['Photographic evidence verified', property.verificationSummary.photosVerified],
                    ['Compliance documents reviewed', property.verificationSummary.documentsReviewed],
                    ['Availability & commercials confirmed', property.verificationSummary.availabilityConfirmed],
                  ].map(([label, ok]) => (
                    <div key={String(label)} className="flex items-center gap-2 rounded-lg bg-white/80 px-3 py-2 text-[12px] text-[#17324d]">
                      <Check size={14} className={ok ? 'text-[#1d8a78]' : 'text-[#a0abb1]'} />
                      <span className={ok ? 'font-medium' : 'text-[#74828c]'}>{label}</span>
                    </div>
                  ))}
                </div>
              )}
              <p className="mt-3 text-[11px] text-[#568275]">
                Note: Private ownership papers and internal audit notes are protected and never exposed publicly.
              </p>
            </div>
          </div>

          {/* Right column: Commercials + Actions */}
          <div className="space-y-5">
            <div className="sticky top-24 rounded-2xl border border-[#dce4e8] bg-white p-6 shadow-sm">
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#83909a]">
                {property.id} · {property.microMarket}
              </div>
              <h1 className="mt-1.5 text-[24px] font-semibold tracking-[-0.03em] text-[#17324d]">{property.name}</h1>
              <div className="mt-2 flex items-start gap-1.5 text-[12px] text-[#74828c]">
                <MapPin size={14} className="mt-0.5 shrink-0 text-[#ed1b2f]" />
                <span>{property.address || `${property.cluster}, ${property.city}, ${property.state}`}</span>
              </div>

              <div className="mt-5 rounded-xl bg-[#f7f8f6] p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-[12px] font-medium text-[#49657d]">Monthly Rent</span>
                  <span className="text-[22px] font-semibold text-[#17324d]">
                    {property.rent > 0 ? `₹${property.rent} / sq ft` : 'Contact for Pricing'}
                  </span>
                </div>
                {property.rent > 0 && (
                  <div className="mt-1 text-right font-mono text-[11px] text-[#74828c]">
                    Approx ₹{(property.rent * property.area).toLocaleString('en-IN')} / month ({property.pricingType})
                  </div>
                )}
              </div>

              <div className="mt-4 divide-y divide-[#edf1f2] text-[12px]">
                <div className="flex justify-between py-2.5"><span className="text-[#74828c]">Security Deposit</span><span className="font-semibold">{property.expectedDeposit}</span></div>
                <div className="flex justify-between py-2.5"><span className="text-[#74828c]">Maintenance</span><span className="font-semibold">{property.maintenanceCharges}</span></div>
                <div className="flex justify-between py-2.5"><span className="text-[#74828c]">Lock-in Period</span><span className="font-semibold">{property.lockInPeriod}</span></div>
                <div className="flex justify-between py-2.5"><span className="text-[#74828c]">Lease Duration</span><span className="font-semibold">{property.leaseDuration}</span></div>
                <div className="flex justify-between py-2.5"><span className="text-[#74828c]">Possession</span><span className="font-semibold text-[#1d8a78]">{property.availabilityDate}</span></div>
              </div>

              <div className="mt-6 space-y-2.5">
                <button
                  onClick={() => {
                    if (!user) {
                      notify('Please sign in or register as a Customer to schedule a site visit', 'info')
                      onNavigate('/login')
                      return
                    }
                    if (user.role !== 'customer' && user.role !== 'admin') {
                      notify('Switch to a Customer account to schedule a site visit', 'info')
                      return
                    }
                    setVisitorName(user.name)
                    setVisitorPhone(user.phone)
                    setVisitOpen(true)
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#ed1b2f] px-4 py-3 text-[13px] font-semibold text-white hover:bg-[#c91629]"
                >
                  <CalendarDays size={15} /> Schedule Site Visit
                </button>
                <button
                  onClick={() => {
                    if (!user) {
                      onNavigate('/signup?role=customer')
                    } else {
                      onNavigate(dashboardPathForRole(user.role))
                    }
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#17324d] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#224a6c]"
                >
                  Submit Requirement / Enquiry
                </button>
                <button
                  onClick={handleSave}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#dce4e8] bg-white px-4 py-2.5 text-[12px] font-semibold text-[#49657d] hover:bg-[#f7f8f6]"
                >
                  {property.isSaved ? <BookmarkCheck size={15} className="text-[#1d8a78]" /> : <Bookmark size={15} />}
                  {property.isSaved ? 'Saved in Portal' : 'Save Warehouse'}
                </button>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    onClick={() => setCallbackOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#cbd9e1] bg-[#f7f8f6] px-3 py-2 text-[11px] font-semibold text-[#17324d] hover:bg-[#edf3f6]"
                  >
                    <PhoneCall size={13} /> Request Callback
                  </button>
                  <a
                    href={mapsHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#cbd9e1] bg-[#f7f8f6] px-3 py-2 text-[11px] font-semibold text-[#285e8f] hover:bg-[#edf3f6]"
                  >
                    <MapPin size={13} /> Open Map <ExternalLink size={11} />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {similar.length > 0 && (
          <section className="mt-12 border-t border-[#dce4e8] pt-8">
            <div className="mb-5 flex items-end justify-between">
              <div>
                <TinyLabel>Comparable Verified Inventory</TinyLabel>
                <h2 className="mt-1 text-[20px] font-semibold text-[#17324d]">Similar Verified Warehouses</h2>
              </div>
              <button onClick={() => onNavigate('/warehouses')} className="text-[12px] font-semibold text-[#2d6aa8] hover:underline">
                View all
              </button>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {similar.map((item) => (
                <WarehouseCard key={item.id} property={item} onView={() => onNavigate(`/warehouses/${item.id}`)} />
              ))}
            </div>
          </section>
        )}
      </div>

      <Modal open={callbackOpen} onClose={() => setCallbackOpen(false)} title={`Request Callback · ${property.name}`} eyebrow={property.id}>
        <form onSubmit={submitCallback} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={cbName} onChange={(e) => setCbName(e.target.value)} required placeholder="Your Name *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
            <input value={cbPhone} onChange={(e) => setCbPhone(e.target.value)} required placeholder="Phone Number *" className="rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          </div>
          <input type="email" value={cbEmail} onChange={(e) => setCbEmail(e.target.value)} required placeholder="Work Email *" className="w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          <textarea value={cbNote} onChange={(e) => setCbNote(e.target.value)} rows={3} placeholder="Preferred lease tenure, racking requirements, or questions..." className="w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px]" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCallbackOpen(false)} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold">Cancel</button>
            <button type="submit" disabled={cbSending} className="inline-flex items-center gap-2 rounded-lg bg-[#17324d] px-4 py-2 text-[12px] font-semibold text-white">
              {cbSending && <Loader2 size={13} className="animate-spin" />} Request Callback
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={visitOpen} onClose={() => setVisitOpen(false)} title={`Schedule Visit · ${property.name}`} eyebrow={property.id}>
        <form onSubmit={handleScheduleVisit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[12px] font-semibold text-[#49657d]">Preferred Date *</label>
              <input type="date" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
            </div>
            <div>
              <label className="text-[12px] font-semibold text-[#49657d]">Preferred Time</label>
              <input type="time" value={visitTime} onChange={(e) => setVisitTime(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[12px] font-semibold text-[#49657d]">Visitor Name *</label>
              <input value={visitorName} onChange={(e) => setVisitorName(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
            </div>
            <div>
              <label className="text-[12px] font-semibold text-[#49657d]">Phone Number *</label>
              <input value={visitorPhone} onChange={(e) => setVisitorPhone(e.target.value)} required className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
            </div>
          </div>
          <div>
            <label className="text-[12px] font-semibold text-[#49657d]">Visit Notes</label>
            <textarea value={visitNotes} onChange={(e) => setVisitNotes(e.target.value)} rows={3} placeholder="Truck size check, racking layout review, etc." className="mt-1 w-full rounded-lg border border-[#dce4e8] px-3 py-2 text-[12px] outline-none" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setVisitOpen(false)} className="rounded-lg border border-[#dce4e8] px-4 py-2 text-[12px] font-semibold text-[#49657d]">Cancel</button>
            <button type="submit" disabled={submittingVisit} className="inline-flex items-center gap-2 rounded-lg bg-[#1d8a78] px-4 py-2 text-[12px] font-semibold text-white">
              {submittingVisit && <Loader2 size={13} className="animate-spin" />} Request Site Visit
            </button>
          </div>
        </form>
      </Modal>

      <PublicFooter onNavigate={onNavigate} />
    </div>
  )
}
