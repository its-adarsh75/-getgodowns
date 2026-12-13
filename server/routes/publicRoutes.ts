import { Router } from 'express'
import type { SQLInputValue } from 'node:sqlite'
import { optionalAuth, rateLimit, type AuthedRequest } from '../auth'
import { execute, queryAll, queryOne } from '../db'
import { createNotification } from '../services'
import { daysAgo, formatShortDate, nextCode, nowIso, parseEmail, sanitizeText } from '../utils'

export const publicRouter = Router()

function formatPublicProperty(p: Record<string, unknown>, savedSet?: Set<string>) {
  const images = queryAll<{ id: string; file_path: string; original_name: string; is_primary: number }>(
    'SELECT id, file_path, original_name, is_primary FROM property_images WHERE property_id = ? ORDER BY is_primary DESC, created_at ASC',
    String(p.id),
  )
  const ver = queryOne<{
    info_verified: number
    owner_identity_verified: number
    documents_reviewed: number
    physical_inspection_done: number
    photos_verified: number
    availability_confirmed: number
    commercial_terms_confirmed: number
    verification_date: string
  }>(
    `SELECT info_verified, owner_identity_verified, documents_reviewed, physical_inspection_done,
            photos_verified, availability_confirmed, commercial_terms_confirmed, verification_date
     FROM verification_records WHERE property_id = ?`,
    String(p.id),
  )

  return {
    id: p.id,
    name: p.name,
    city: p.city,
    state: p.state,
    cluster: p.cluster,
    microMarket: p.micro_market,
    address: p.address,
    pinCode: p.pin_code,
    mapsLocation: p.maps_location,
    totalLandArea: p.total_land_area,
    builtUpArea: p.built_up_area,
    area: p.area,
    clearHeight: p.clear_height,
    clearHeightFt: p.clear_height_ft,
    flooringType: p.flooring_type,
    loadingDocks: p.loading_docks,
    dockLabel: p.dock_label,
    powerAvailability: p.power_availability,
    fireSafety: p.fire_safety,
    parkingFacilities: p.parking_facilities,
    warehouseCategory: p.warehouse_category,
    propertyType: p.property_type,
    rent: p.rent,
    expectedDeposit: p.expected_deposit,
    maintenanceCharges: p.maintenance_charges,
    lockInPeriod: p.lock_in_period,
    leaseDuration: p.lease_duration,
    availabilityDate: p.availability_date,
    pricingType: p.pricing_type,
    availability: p.availability,
    verificationTier: p.verification_tier,
    tierLabel: p.tier_label,
    lastConfirmed: p.last_confirmed,
    lastConfirmedLabel: formatShortDate(String(p.last_confirmed)),
    updatedDaysAgo: daysAgo(String(p.last_confirmed)),
    publicSummary: p.public_summary,
    isFeatured: Boolean(p.is_featured),
    images,
    verificationSummary: ver
      ? {
          infoVerified: Boolean(ver.info_verified),
          ownerIdentityVerified: Boolean(ver.owner_identity_verified),
          documentsReviewed: Boolean(ver.documents_reviewed),
          physicalInspectionDone: Boolean(ver.physical_inspection_done),
          photosVerified: Boolean(ver.photos_verified),
          availabilityConfirmed: Boolean(ver.availability_confirmed),
          commercialTermsConfirmed: Boolean(ver.commercial_terms_confirmed),
          verificationDate: ver.verification_date,
        }
      : null,
    isSaved: savedSet ? savedSet.has(String(p.id)) : false,
  }
}

publicRouter.get('/properties', optionalAuth, (req: AuthedRequest, res) => {
  const q = sanitizeText(req.query.q, 120).toLowerCase()
  const city = sanitizeText(req.query.city, 80)
  const microMarket = sanitizeText(req.query.microMarket, 100)
  const warehouseType = sanitizeText(req.query.warehouseType, 80)
  const availability = sanitizeText(req.query.availability, 40)
  const tier = sanitizeText(req.query.tier, 20)
  const featured = req.query.featured === '1' || req.query.featured === 'true'
  const minArea = Number(req.query.minArea) || 0
  const maxArea = Number(req.query.maxArea) || 0
  const maxBudget = Number(req.query.maxBudget) || 0
  const minHeight = Number(req.query.minHeight) || 0
  const minDocks = Number(req.query.minDocks) || 0
  const sort = sanitizeText(req.query.sort, 40) || 'featured'
  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12))

  // Public visibility rule: Approved + T3+ + Owner consent signed + not archived
  const conditions: string[] = [
    'archived_at IS NULL',
    "approval_status = 'Approved'",
    "verification_tier IN ('T3', 'T4', 'T5')",
    "owner_consent_status = 'Consent signed'",
  ]
  const params: SQLInputValue[] = []

  if (q) {
    conditions.push('(LOWER(name) LIKE ? OR LOWER(cluster) LIKE ? OR LOWER(micro_market) LIKE ? OR LOWER(city) LIKE ? OR LOWER(id) LIKE ?)')
    const like = `%${q}%`
    params.push(like, like, like, like, like)
  }
  if (city && city !== 'All') {
    conditions.push('LOWER(city) = LOWER(?)')
    params.push(city)
  }
  if (microMarket && microMarket !== 'All') {
    conditions.push('(LOWER(cluster) = LOWER(?) OR LOWER(micro_market) LIKE ?)')
    params.push(microMarket, `%${microMarket.toLowerCase()}%`)
  }
  if (warehouseType && warehouseType !== 'All') {
    conditions.push('(LOWER(property_type) = LOWER(?) OR LOWER(warehouse_category) = LOWER(?))')
    params.push(warehouseType, warehouseType)
  }
  if (availability && availability !== 'All') {
    conditions.push('availability = ?')
    params.push(availability)
  }
  if (tier && tier !== 'All') {
    conditions.push('verification_tier = ?')
    params.push(tier)
  }
  if (featured) {
    conditions.push('is_featured = 1')
  }
  if (minArea > 0) {
    conditions.push('area >= ?')
    params.push(minArea)
  }
  if (maxArea > 0) {
    conditions.push('area <= ?')
    params.push(maxArea)
  }
  if (maxBudget > 0) {
    conditions.push('rent <= ?')
    params.push(maxBudget)
  }
  if (minHeight > 0) {
    conditions.push('clear_height_ft >= ?')
    params.push(minHeight)
  }
  if (minDocks > 0) {
    conditions.push('loading_docks >= ?')
    params.push(minDocks)
  }

  let orderBy = 'is_featured DESC, verification_tier DESC, last_confirmed DESC'
  if (sort === 'rent_asc') orderBy = 'rent ASC'
  else if (sort === 'rent_desc') orderBy = 'rent DESC'
  else if (sort === 'area_desc') orderBy = 'area DESC'
  else if (sort === 'area_asc') orderBy = 'area ASC'
  else if (sort === 'newest') orderBy = 'created_at DESC'

  const where = conditions.join(' AND ')
  const totalRow = queryOne<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM properties WHERE ${where}`, ...params)
  const total = totalRow?.cnt || 0

  const rows = queryAll<Record<string, unknown>>(
    `SELECT * FROM properties WHERE ${where} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
    ...params,
    limit,
    (page - 1) * limit,
  )

  let savedSet: Set<string> | undefined
  if (req.user) {
    const saved = queryAll<{ property_id: string }>('SELECT property_id FROM saved_properties WHERE user_id = ?', req.user.id)
    savedSet = new Set(saved.map((s) => s.property_id))
  }

  const facets = {
    cities: queryAll<{ city: string }>(
      `SELECT DISTINCT city FROM properties WHERE archived_at IS NULL AND approval_status = 'Approved' AND verification_tier IN ('T3','T4','T5')`,
    ).map((r) => r.city),
    clusters: queryAll<{ cluster: string }>(
      `SELECT DISTINCT cluster FROM properties WHERE archived_at IS NULL AND approval_status = 'Approved' AND verification_tier IN ('T3','T4','T5')`,
    ).map((r) => r.cluster),
    types: queryAll<{ property_type: string }>(
      `SELECT DISTINCT property_type FROM properties WHERE archived_at IS NULL AND approval_status = 'Approved' AND verification_tier IN ('T3','T4','T5')`,
    ).map((r) => r.property_type),
  }

  res.json({
    items: rows.map((r) => formatPublicProperty(r, savedSet)),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    facets,
  })
})

publicRouter.get('/properties/:id', optionalAuth, (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const row = queryOne<Record<string, unknown>>(
    `SELECT * FROM properties
     WHERE id = ? AND archived_at IS NULL AND approval_status = 'Approved' AND verification_tier IN ('T3', 'T4', 'T5') AND owner_consent_status = 'Consent signed'`,
    id,
  )
  if (!row) {
    res.status(404).json({ error: 'Verified warehouse listing not found.' })
    return
  }
  let savedSet: Set<string> | undefined
  if (req.user) {
    const saved = queryAll<{ property_id: string }>('SELECT property_id FROM saved_properties WHERE user_id = ?', req.user.id)
    savedSet = new Set(saved.map((s) => s.property_id))
  }
  res.json({ property: formatPublicProperty(row, savedSet) })
})

publicRouter.post('/contact', optionalAuth, rateLimit('contact', 10, 15 * 60 * 1000), (req: AuthedRequest, res) => {
  const name = sanitizeText(req.body?.name, 120)
  const company = sanitizeText(req.body?.company, 140)
  const email = parseEmail(req.body?.email)
  const phone = sanitizeText(req.body?.phone, 30)
  const subject = sanitizeText(req.body?.subject, 160) || 'General Enquiry'
  const message = sanitizeText(req.body?.message, 2000)

  if (!name || !email || !message) {
    res.status(400).json({ error: 'Name, valid email, and message are required.' })
    return
  }

  const ids = queryAll<{ id: string }>('SELECT id FROM contact_messages').map((r) => r.id)
  const id = nextCode('MSG', ids, 1, 4)
  execute(
    `INSERT INTO contact_messages (id, name, company, email, phone, subject, message, user_id, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'New', ?)`,
    id, name, company, email, phone, subject, message, req.user?.id ?? null, nowIso(),
  )

  createNotification({
    targetRole: 'admin',
    type: 'contact',
    title: `New Contact Message: ${subject}`,
    message: `${name}${company ? ` (${company})` : ''} sent a message: ${message.slice(0, 80)}`,
    linkPath: '/admin/enquiries',
  })

  res.status(201).json({ id, message: 'Message received. Our team will respond shortly.' })
})
