import bcrypt from 'bcryptjs'
import { Router } from 'express'
import {
  requireAuth,
  requirePermission,
  requireRole,
  uploadPropertyBundle,
  type AuthedRequest,
} from '../auth'
import { execute, queryAll, queryOne, runTransaction } from '../db'
import { computeMatchesForEnquiry, createNotification, logActivity } from '../services'
import {
  daysAgo,
  escapeCsv,
  formatShortDate,
  isSmtpConfigured,
  nextCode,
  nowIso,
  parseEmail,
  randomToken,
  sanitizeNumber,
  sanitizeText,
  tierToLegacyLabel,
} from '../utils'

export const adminRouter = Router()
adminRouter.use(requireAuth, requireRole('admin', 'team'))

const bundleFields = uploadPropertyBundle.fields([
  { name: 'images', maxCount: 8 },
  { name: 'layoutDocs', maxCount: 4 },
  { name: 'ownershipDocs', maxCount: 4 },
  { name: 'evidenceDocs', maxCount: 6 },
  { name: 'otherDocs', maxCount: 6 },
])

adminRouter.get('/overview', (_req, res) => {
  const activeProps = queryAll<{
    id: string
    cluster: string
    verification_tier: string
    approval_status: string
    availability: string
    owner_consent_status: string
    last_confirmed: string
  }>('SELECT id, cluster, verification_tier, approval_status, availability, owner_consent_status, last_confirmed FROM properties WHERE archived_at IS NULL')

  const totalProperties = activeProps.length
  const verifiedProperties = activeProps.filter(
    (p) => p.approval_status === 'Approved' && ['T3', 'T4', 'T5'].includes(p.verification_tier),
  ).length
  const pendingVerification = activeProps.filter((p) => p.approval_status === 'Pending Verification').length
  const t5Ready = activeProps.filter((p) => p.verification_tier === 'T5' && p.approval_status === 'Approved').length
  const freshCount = activeProps.filter((p) => daysAgo(p.last_confirmed) <= 45).length

  const activeOwners = queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM owners WHERE status IN ('Active', 'Pending Verification', 'Invited')`)?.c || 0
  const totalCustomers = queryOne<{ c: number }>('SELECT COUNT(*) AS c FROM customers')?.c || 0
  const newEnquiries = queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM enquiries WHERE status IN ('New', 'Under Review')`)?.c || 0
  const openEnquiries = queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM enquiries WHERE status NOT IN ('Converted', 'Closed', 'Cancelled')`)?.c || 0
  const siteVisitsCount = queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM site_visits WHERE status IN ('Requested', 'Scheduled')`)?.c || 0
  const activeDeals = queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM deals WHERE stage NOT IN ('Deal Won', 'Deal Lost')`)?.c || 0
  const closedDeals = queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM deals WHERE stage = 'Deal Won'`)?.c || 0
  const expectedPipeline = queryOne<{ s: number }>(`SELECT COALESCE(SUM(expected_brokerage), 0) AS s FROM deals WHERE stage NOT IN ('Deal Won', 'Deal Lost')`)?.s || 0
  const brokerageRevenue = queryOne<{ s: number }>(`SELECT COALESCE(SUM(amount), 0) AS s FROM brokerage_records WHERE status = 'Collected'`)?.s || 0
  const pendingInvitations = queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM owner_invitations WHERE status = 'Pending'`)?.c || 0

  const tierBreakdown = (['T0', 'T1', 'T2', 'T3', 'T4', 'T5'] as const).map((tier) => ({
    tier,
    count: activeProps.filter((p) => p.verification_tier === tier).length,
  }))

  const clusterMap = new Map<string, { name: string; records: number; verified: number }>()
  for (const p of activeProps) {
    const cur = clusterMap.get(p.cluster) || { name: p.cluster, records: 0, verified: 0 }
    cur.records += 1
    if (['T3', 'T4', 'T5'].includes(p.verification_tier) && p.approval_status === 'Approved') {
      cur.verified += 1
    }
    clusterMap.set(p.cluster, cur)
  }

  const recentActivity = queryAll('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 15')
  const teamMembers = queryAll(`SELECT id, name, email, role, permissions_json, is_active FROM users WHERE role IN ('admin', 'team') ORDER BY role ASC, name ASC`)
  const priorityProperties = queryAll<Record<string, unknown>>(
    `SELECT p.id, p.name, p.cluster, p.city, p.area, p.rent, p.availability, p.approval_status,
            p.verification_tier, p.owner_consent_status, p.last_confirmed,
            (SELECT file_path FROM property_images pi WHERE pi.property_id = p.id ORDER BY pi.is_primary DESC, pi.created_at ASC LIMIT 1) AS primary_image
     FROM properties p
     WHERE p.archived_at IS NULL
     ORDER BY CASE p.approval_status WHEN 'Pending Verification' THEN 1 ELSE 2 END, p.last_confirmed DESC
     LIMIT 6`,
  ).map((p) => ({
    ...p,
    lastConfirmedLabel: formatShortDate(String(p.last_confirmed)),
    updatedDaysAgo: daysAgo(String(p.last_confirmed)),
  }))

  res.json({
    stats: {
      totalProperties,
      verifiedProperties,
      pendingVerification,
      t5Ready,
      activeOwners,
      totalCustomers,
      newEnquiries,
      openEnquiries,
      siteVisitsCount,
      activeDeals,
      closedDeals,
      expectedPipeline,
      brokerageRevenue,
      pendingInvitations,
      freshnessPct: totalProperties ? Math.round((freshCount / totalProperties) * 100) : 0,
      verifiedPct: totalProperties ? Math.round((verifiedProperties / totalProperties) * 100) : 0,
    },
    tierBreakdown,
    clusters: Array.from(clusterMap.values()).sort((a, b) => b.records - a.records),
    priorityProperties,
    recentActivity,
    teamMembers,
  })
})

// Team management (Admin only)
adminRouter.get('/team', (_req, res) => {
  const members = queryAll(
    `SELECT id, email, name, phone, company, role, permissions_json, is_active, created_at
     FROM users WHERE role IN ('admin', 'team') ORDER BY role ASC, created_at ASC`,
  )
  res.json({ members })
})

adminRouter.post('/team', requireRole('admin'), (req: AuthedRequest, res) => {
  const name = sanitizeText(req.body?.name, 120)
  const email = parseEmail(req.body?.email)
  const phone = sanitizeText(req.body?.phone, 30)
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  const permissions = req.body?.permissions || {}

  if (!name || !email || password.length < 8) {
    res.status(400).json({ error: 'Name, valid email, and password (min 8 chars) are required.' })
    return
  }
  const existing = queryOne<{ id: string }>('SELECT id FROM users WHERE email = ?', email)
  if (existing) {
    res.status(409).json({ error: 'Email already exists.' })
    return
  }
  const ids = queryAll<{ id: string }>('SELECT id FROM users').map((r) => r.id)
  const id = nextCode('USR', ids, 1, 3)
  const now = nowIso()
  const permsJson = JSON.stringify({
    can_verify: Boolean(permissions.can_verify),
    can_manage_properties: Boolean(permissions.can_manage_properties),
    can_manage_enquiries: Boolean(permissions.can_manage_enquiries),
    can_manage_deals: Boolean(permissions.can_manage_deals),
    can_manage_owners: Boolean(permissions.can_manage_owners),
  })
  execute(
    `INSERT INTO users (id, email, password_hash, name, phone, company, role, permissions_json, email_verified, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'GetGodowns Ops', 'team', ?, 1, 1, ?, ?)`,
    id, email, bcrypt.hashSync(password, 10), name, phone, permsJson, now, now,
  )
  logActivity({
    actorUserId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'TEAM_MEMBER_CREATED',
    entityType: 'user',
    entityId: id,
    details: `${name} (${email})`,
  })
  res.status(201).json({ id })
})

adminRouter.patch('/team/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const row = queryOne<{ id: string; role: string }>('SELECT id, role FROM users WHERE id = ?', id)
  if (!row || row.role !== 'team') {
    res.status(404).json({ error: 'Team member not found.' })
    return
  }
  const isActive = req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : undefined
  const permissions = req.body?.permissions
  const permsJson = permissions ? JSON.stringify(permissions) : undefined
  execute(
    `UPDATE users SET
      is_active = COALESCE(?, is_active),
      permissions_json = COALESCE(?, permissions_json),
      updated_at = ?
     WHERE id = ?`,
    isActive ?? null, permsJson ?? null, nowIso(), id,
  )
  res.json({ ok: true })
})

// Properties Management
adminRouter.get('/properties', (req, res) => {
  const includeArchived = req.query.archived === '1'
  const q = sanitizeText(req.query.q, 120).toLowerCase()
  const approval = sanitizeText(req.query.approval, 40)
  const tier = sanitizeText(req.query.tier, 20)
  const availability = sanitizeText(req.query.availability, 40)

  const rows = queryAll<Record<string, unknown>>(
    `SELECT p.*, vr.assigned_to_user_id, u.name AS verifier_name
     FROM properties p
     LEFT JOIN verification_records vr ON vr.property_id = p.id
     LEFT JOIN users u ON u.id = vr.assigned_to_user_id
     WHERE ${includeArchived ? '1=1' : 'p.archived_at IS NULL'}
     ORDER BY p.created_at DESC`,
  )

  const filtered = rows
    .filter((p) => {
      if (q && ![p.id, p.name, p.cluster, p.micro_market, p.city, p.owner_name].some((v) => String(v || '').toLowerCase().includes(q))) {
        return false
      }
      if (approval && approval !== 'All' && p.approval_status !== approval) return false
      if (tier && tier !== 'All' && p.verification_tier !== tier) return false
      if (availability && availability !== 'All' && p.availability !== availability) return false
      return true
    })
    .map((p) => ({
      ...p,
      lastConfirmedLabel: formatShortDate(String(p.last_confirmed)),
      updatedDaysAgo: daysAgo(String(p.last_confirmed)),
      images: queryAll('SELECT * FROM property_images WHERE property_id = ? ORDER BY is_primary DESC, created_at ASC', String(p.id)),
      documents: queryAll('SELECT id, property_id, doc_type, original_name, mime_type, size_bytes, created_at FROM property_documents WHERE property_id = ? ORDER BY created_at DESC', String(p.id)),
      verification: queryOne('SELECT * FROM verification_records WHERE property_id = ?', String(p.id)),
      history: queryAll('SELECT * FROM verification_history WHERE property_id = ? ORDER BY created_at DESC', String(p.id)),
    }))

  res.json({ properties: filtered })
})

adminRouter.post('/properties', requirePermission('can_manage_properties'), (req: AuthedRequest, res) => {
  bundleFields(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Upload failed.' })
      return
    }
    const b = req.body || {}
    const name = sanitizeText(b.name, 160)
    const ownerId = sanitizeText(b.ownerId, 30) || null
    const ownerName = sanitizeText(b.ownerName, 120)
    const companyName = sanitizeText(b.companyName, 140)
    const contactNumber = sanitizeText(b.contactNumber, 30)
    const contactEmail = sanitizeText(b.contactEmail, 120)
    const address = sanitizeText(b.address, 260)
    const city = sanitizeText(b.city, 80) || 'Bhiwandi'
    const state = sanitizeText(b.state, 80) || 'Maharashtra'
    const pinCode = sanitizeText(b.pinCode, 16)
    const cluster = sanitizeText(b.cluster, 80) || 'Mankoli'
    const microMarket = sanitizeText(b.microMarket, 120) || `${cluster} · ${city}`
    const mapsLocation = sanitizeText(b.mapsLocation, 200)
    const totalLandArea = sanitizeNumber(b.totalLandArea)
    const builtUpArea = sanitizeNumber(b.builtUpArea)
    const area = sanitizeNumber(b.area)
    const clearHeightFt = sanitizeNumber(b.clearHeightFt)
    const clearHeight = sanitizeText(b.clearHeight, 40) || (clearHeightFt ? `${clearHeightFt} ft clear` : 'To verify')
    const flooringType = sanitizeText(b.flooringType, 80) || 'RCC / Tremix'
    const loadingDocks = Math.round(sanitizeNumber(b.loadingDocks))
    const dockLabel = loadingDocks ? `${loadingDocks} dock doors` : 'To verify'
    const powerAvailability = sanitizeText(b.powerAvailability, 100) || 'To verify'
    const fireSafety = sanitizeText(b.fireSafety, 120) || 'To verify'
    const parkingFacilities = sanitizeText(b.parkingFacilities, 120) || 'Available'
    const warehouseCategory = sanitizeText(b.warehouseCategory, 60) || 'Grade A'
    const propertyType = sanitizeText(b.propertyType, 60) || 'PEB Shed'
    const rent = sanitizeNumber(b.rent)
    const expectedDeposit = sanitizeText(b.expectedDeposit, 80) || '6 months rent'
    const maintenanceCharges = sanitizeText(b.maintenanceCharges, 80) || 'As actual'
    const lockInPeriod = sanitizeText(b.lockInPeriod, 60) || '12 months'
    const leaseDuration = sanitizeText(b.leaseDuration, 60) || '36 months'
    const availabilityDate = sanitizeText(b.availabilityDate, 60) || 'Immediate'
    const pricingType = b.pricingType === 'Fixed' ? 'Fixed' : 'Negotiable'
    const availability = ['Available', 'Hold', 'Leased'].includes(b.availability) ? b.availability : 'Available'
    const notes = sanitizeText(b.notes, 1000)

    if (!name || area <= 0 || rent <= 0) {
      res.status(400).json({ error: 'Property name, area (sq ft), and monthly rent are required.' })
      return
    }

    const propIds = queryAll<{ id: string }>('SELECT id FROM properties').map((r) => r.id)
    const id = nextCode('GG', propIds, 50, 3)
    const now = nowIso()
    const files = (req.files || {}) as Record<string, Express.Multer.File[]>

    runTransaction(() => {
      execute(
        `INSERT INTO properties (
          id, owner_id, name, owner_name, company_name, contact_number, contact_email,
          address, city, state, pin_code, cluster, micro_market, maps_location,
          total_land_area, built_up_area, area, clear_height, clear_height_ft, flooring_type,
          loading_docks, dock_label, power_availability, fire_safety, parking_facilities,
          warehouse_category, property_type, rent, expected_deposit, maintenance_charges,
          lock_in_period, lease_duration, availability_date, pricing_type, availability,
          approval_status, verification_tier, tier_label, owner_consent_status, last_confirmed,
          notes, public_summary, source, created_at, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          'Pending Verification', 'T1', 'Tier 1', 'Consent pending', ?,
          ?, ?, 'Admin entry', ?, ?
        )`,
        id, ownerId, name, ownerName, companyName, contactNumber, contactEmail,
        address, city, state, pinCode, cluster, microMarket, mapsLocation,
        totalLandArea, builtUpArea, area, clearHeight, clearHeightFt, flooringType,
        loadingDocks, dockLabel, powerAvailability, fireSafety, parkingFacilities,
        warehouseCategory, propertyType, rent, expectedDeposit, maintenanceCharges,
        lockInPeriod, leaseDuration, availabilityDate, pricingType, availability,
        now, notes, `${area.toLocaleString('en-IN')} sq ft ${warehouseCategory} ${propertyType} in ${microMarket}.`, now, now,
      )

      const imgIds = queryAll<{ id: string }>('SELECT id FROM property_images').map((r) => r.id)
      ;(files.images || []).forEach((f, idx) => {
        const imgId = nextCode('IMG', imgIds, 1, 3)
        imgIds.push(imgId)
        execute(
          `INSERT INTO property_images (id, property_id, file_path, original_name, mime_type, size_bytes, is_primary, uploaded_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          imgId, id, `/uploads/images/${f.filename}`, f.originalname, f.mimetype, f.size, idx === 0 ? 1 : 0, req.user!.id, now,
        )
      })

      const docIds = queryAll<{ id: string }>('SELECT id FROM property_documents').map((r) => r.id)
      const docGroups: Array<{ list?: Express.Multer.File[]; type: 'layout' | 'ownership' | 'other' }> = [
        { list: files.layoutDocs, type: 'layout' },
        { list: files.ownershipDocs, type: 'ownership' },
        { list: files.otherDocs, type: 'other' },
      ]
      for (const g of docGroups) {
        for (const f of g.list || []) {
          const docId = nextCode('DOC', docIds, 1, 3)
          docIds.push(docId)
          execute(
            `INSERT INTO property_documents (id, property_id, doc_type, file_path, original_name, mime_type, size_bytes, is_private, uploaded_by, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
            docId, id, g.type, f.filename, f.originalname, f.mimetype, f.size, req.user!.id, now,
          )
        }
      }

      const verIds = queryAll<{ id: string }>('SELECT id FROM verification_records').map((r) => r.id)
      const verId = nextCode('VER', verIds, 1, 3)
      execute(
        `INSERT INTO verification_records (id, property_id, current_tier, priority, internal_notes, created_at, updated_at)
         VALUES (?, ?, 'T1', 'High', ?, ?, ?)`,
        verId, id, notes || 'Queued for T0-T5 verification.', now, now,
      )
      const vhIds = queryAll<{ id: string }>('SELECT id FROM verification_history').map((r) => r.id)
      const vhId = nextCode('VH', vhIds, 1, 3)
      execute(
        `INSERT INTO verification_history (id, property_id, verification_id, stage, from_tier, to_tier, status, notes, actor_user_id, actor_name, created_at)
         VALUES (?, ?, ?, 'Admin Entry', 'T0', 'T1', 'Pending Review', 'Added by operations team; queued for verification.', ?, ?, ?)`,
        vhId, id, verId, req.user!.id, req.user!.name, now,
      )
    })

    logActivity({
      actorUserId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'ADMIN_PROPERTY_CREATED',
      entityType: 'property',
      entityId: id,
      details: `${name} (${area} sq ft)`,
    })

    res.status(201).json({ property: queryOne('SELECT * FROM properties WHERE id = ?', id) })
  })
})

adminRouter.patch('/properties/:id', requirePermission('can_manage_properties'), (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const existing = queryOne<{ id: string }>('SELECT id FROM properties WHERE id = ?', id)
  if (!existing) {
    res.status(404).json({ error: 'Property not found.' })
    return
  }
  const b = req.body || {}
  const now = nowIso()

  const allowedAvailability = ['Available', 'Hold', 'Leased'].includes(b.availability) ? b.availability : undefined
  const allowedConsent = ['Consent signed', 'Consent pending', 'No response'].includes(b.ownerConsentStatus) ? b.ownerConsentStatus : undefined
  const clearHeightFt = b.clearHeightFt !== undefined ? sanitizeNumber(b.clearHeightFt) : undefined
  const clearHeight = b.clearHeight !== undefined ? sanitizeText(b.clearHeight, 40) : clearHeightFt ? `${clearHeightFt} ft clear` : undefined
  const loadingDocks = b.loadingDocks !== undefined ? Math.round(sanitizeNumber(b.loadingDocks)) : undefined
  const dockLabel = loadingDocks !== undefined ? `${loadingDocks} dock doors` : undefined

  execute(
    `UPDATE properties SET
      name = COALESCE(NULLIF(?, ''), name),
      owner_id = COALESCE(NULLIF(?, ''), owner_id),
      owner_name = COALESCE(NULLIF(?, ''), owner_name),
      company_name = COALESCE(NULLIF(?, ''), company_name),
      contact_number = COALESCE(NULLIF(?, ''), contact_number),
      contact_email = COALESCE(NULLIF(?, ''), contact_email),
      address = COALESCE(NULLIF(?, ''), address),
      city = COALESCE(NULLIF(?, ''), city),
      state = COALESCE(NULLIF(?, ''), state),
      cluster = COALESCE(NULLIF(?, ''), cluster),
      micro_market = COALESCE(NULLIF(?, ''), micro_market),
      area = CASE WHEN ? > 0 THEN ? ELSE area END,
      rent = CASE WHEN ? > 0 THEN ? ELSE rent END,
      clear_height = COALESCE(NULLIF(?, ''), clear_height),
      clear_height_ft = COALESCE(?, clear_height_ft),
      loading_docks = COALESCE(?, loading_docks),
      dock_label = COALESCE(NULLIF(?, ''), dock_label),
      fire_safety = COALESCE(NULLIF(?, ''), fire_safety),
      warehouse_category = COALESCE(NULLIF(?, ''), warehouse_category),
      property_type = COALESCE(NULLIF(?, ''), property_type),
      availability = COALESCE(?, availability),
      owner_consent_status = COALESCE(?, owner_consent_status),
      is_featured = COALESCE(?, is_featured),
      notes = COALESCE(?, notes),
      public_summary = COALESCE(?, public_summary),
      last_confirmed = ?,
      updated_at = ?
     WHERE id = ?`,
    sanitizeText(b.name, 160),
    sanitizeText(b.ownerId, 30),
    sanitizeText(b.ownerName, 120),
    sanitizeText(b.companyName, 140),
    sanitizeText(b.contactNumber, 30),
    sanitizeText(b.contactEmail, 120),
    sanitizeText(b.address, 260),
    sanitizeText(b.city, 80),
    sanitizeText(b.state, 80),
    sanitizeText(b.cluster, 80),
    sanitizeText(b.microMarket, 120),
    sanitizeNumber(b.area), sanitizeNumber(b.area),
    sanitizeNumber(b.rent), sanitizeNumber(b.rent),
    clearHeight ?? '',
    clearHeightFt ?? null,
    loadingDocks ?? null,
    dockLabel ?? '',
    sanitizeText(b.fireSafety, 120),
    sanitizeText(b.warehouseCategory, 60),
    sanitizeText(b.propertyType, 60),
    allowedAvailability ?? null,
    allowedConsent ?? null,
    b.isFeatured !== undefined ? (b.isFeatured ? 1 : 0) : null,
    b.notes !== undefined ? sanitizeText(b.notes, 1000) : null,
    b.publicSummary !== undefined ? sanitizeText(b.publicSummary, 500) : null,
    now,
    now,
    id,
  )

  logActivity({
    actorUserId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'ADMIN_PROPERTY_UPDATED',
    entityType: 'property',
    entityId: id,
  })
  res.json({ property: queryOne('SELECT * FROM properties WHERE id = ?', id) })
})

adminRouter.post('/properties/:id/approve', requirePermission('can_manage_properties'), (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const prop = queryOne<{ id: string; name: string; owner_id: string | null; verification_tier: string }>(
    'SELECT id, name, owner_id, verification_tier FROM properties WHERE id = ? AND archived_at IS NULL',
    id,
  )
  if (!prop) {
    res.status(404).json({ error: 'Property not found.' })
    return
  }
  const now = nowIso()
  // Approving unlocks listing status; verification tier must still be T3+ with consent for public visibility
  const newTier = ['T0', 'T1', 'T2'].includes(prop.verification_tier) && req.body?.promoteToT3 ? 'T3' : prop.verification_tier
  execute(
    `UPDATE properties SET approval_status = 'Approved', rejection_reason = '', verification_tier = ?, tier_label = ?, last_confirmed = ?, updated_at = ? WHERE id = ?`,
    newTier, tierToLegacyLabel(newTier), now, now, id,
  )
  if (prop.owner_id) {
    const owner = queryOne<{ user_id: string | null }>('SELECT user_id FROM owners WHERE id = ?', prop.owner_id)
    if (owner?.user_id) {
      createNotification({
        userId: owner.user_id,
        targetRole: 'owner',
        type: 'property',
        title: `Property Approved: ${prop.id}`,
        message: `${prop.name} has been approved by GetGodowns operations (${newTier}).`,
        linkPath: '/owner/properties',
      })
    }
  }
  logActivity({
    actorUserId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'PROPERTY_APPROVED',
    entityType: 'property',
    entityId: id,
    details: `Approved at ${newTier}`,
  })
  res.json({ ok: true })
})

adminRouter.post('/properties/:id/reject', requirePermission('can_manage_properties'), (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const reason = sanitizeText(req.body?.reason, 400) || 'Verification documents or specifications need correction.'
  const prop = queryOne<{ id: string; name: string; owner_id: string | null }>('SELECT id, name, owner_id FROM properties WHERE id = ?', id)
  if (!prop) {
    res.status(404).json({ error: 'Property not found.' })
    return
  }
  execute(`UPDATE properties SET approval_status = 'Rejected', rejection_reason = ?, updated_at = ? WHERE id = ?`, reason, nowIso(), id)
  if (prop.owner_id) {
    const owner = queryOne<{ user_id: string | null }>('SELECT user_id FROM owners WHERE id = ?', prop.owner_id)
    if (owner?.user_id) {
      createNotification({
        userId: owner.user_id,
        targetRole: 'owner',
        type: 'property',
        title: `Action Required: ${prop.id}`,
        message: `${prop.name} was marked as rejected/needs changes: ${reason}`,
        linkPath: '/owner/properties',
      })
    }
  }
  logActivity({
    actorUserId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'PROPERTY_REJECTED',
    entityType: 'property',
    entityId: id,
    details: reason,
  })
  res.json({ ok: true })
})

adminRouter.delete('/properties/:id', requirePermission('can_manage_properties'), (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const hard = req.query.hard === '1'
  const prop = queryOne<{ id: string }>('SELECT id FROM properties WHERE id = ?', id)
  if (!prop) {
    res.status(404).json({ error: 'Property not found.' })
    return
  }
  if (hard && req.user!.role === 'admin') {
    execute('DELETE FROM properties WHERE id = ?', id)
    logActivity({ actorUserId: req.user!.id, actorName: req.user!.name, actorRole: req.user!.role, action: 'PROPERTY_DELETED', entityType: 'property', entityId: id })
  } else {
    execute(`UPDATE properties SET approval_status = 'Archived', archived_at = ?, updated_at = ? WHERE id = ?`, nowIso(), nowIso(), id)
    logActivity({ actorUserId: req.user!.id, actorName: req.user!.name, actorRole: req.user!.role, action: 'PROPERTY_ARCHIVED', entityType: 'property', entityId: id })
  }
  res.json({ ok: true })
})

adminRouter.post('/properties/:id/upload', requirePermission('can_manage_properties'), (req: AuthedRequest, res) => {
  bundleFields(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Upload failed.' })
      return
    }
    const id = sanitizeText(req.params.id, 30)
    const prop = queryOne<{ id: string }>('SELECT id FROM properties WHERE id = ?', id)
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' })
      return
    }
    const now = nowIso()
    const files = (req.files || {}) as Record<string, Express.Multer.File[]>
    const imgIds = queryAll<{ id: string }>('SELECT id FROM property_images').map((r) => r.id)
    for (const f of files.images || []) {
      const imgId = nextCode('IMG', imgIds, 1, 3)
      imgIds.push(imgId)
      execute(
        `INSERT INTO property_images (id, property_id, file_path, original_name, mime_type, size_bytes, is_primary, uploaded_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        imgId, id, `/uploads/images/${f.filename}`, f.originalname, f.mimetype, f.size, req.user!.id, now,
      )
    }
    const docIds = queryAll<{ id: string }>('SELECT id FROM property_documents').map((r) => r.id)
    const groups: Array<{ list?: Express.Multer.File[]; type: 'layout' | 'ownership' | 'verification_evidence' | 'other' }> = [
      { list: files.layoutDocs, type: 'layout' },
      { list: files.ownershipDocs, type: 'ownership' },
      { list: files.evidenceDocs, type: 'verification_evidence' },
      { list: files.otherDocs, type: 'other' },
    ]
    for (const g of groups) {
      for (const f of g.list || []) {
        const docId = nextCode('DOC', docIds, 1, 3)
        docIds.push(docId)
        execute(
          `INSERT INTO property_documents (id, property_id, doc_type, file_path, original_name, mime_type, size_bytes, is_private, uploaded_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
          docId, id, g.type, f.filename, f.originalname, f.mimetype, f.size, req.user!.id, now,
        )
      }
    }
    res.json({ ok: true })
  })
})

// T0–T5 Verification System
adminRouter.get('/verification', (_req, res) => {
  const items = queryAll<Record<string, unknown>>(
    `SELECT vr.*, p.name AS property_name, p.cluster, p.micro_market, p.city, p.owner_name,
            p.owner_consent_status, p.approval_status, p.availability, u.name AS assigned_name
     FROM verification_records vr
     JOIN properties p ON p.id = vr.property_id
     LEFT JOIN users u ON u.id = vr.assigned_to_user_id
     WHERE p.archived_at IS NULL
     ORDER BY CASE vr.priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END, vr.current_tier ASC`,
  ).map((item) => ({
    ...item,
    documents: queryAll('SELECT id, doc_type, original_name, created_at FROM property_documents WHERE property_id = ? ORDER BY created_at DESC', String(item.property_id)),
    history: queryAll('SELECT * FROM verification_history WHERE property_id = ? ORDER BY created_at DESC', String(item.property_id)),
  }))

  res.json({ items })
})

adminRouter.patch('/verification/:propertyId', requirePermission('can_verify'), (req: AuthedRequest, res) => {
  bundleFields(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Evidence upload failed.' })
      return
    }
    const propertyId = sanitizeText(req.params.propertyId, 30)
    const vr = queryOne<{ id: string; current_tier: string }>('SELECT id, current_tier FROM verification_records WHERE property_id = ?', propertyId)
    const prop = queryOne<{ id: string; name: string; owner_id: string | null }>('SELECT id, name, owner_id FROM properties WHERE id = ?', propertyId)
    if (!vr || !prop) {
      res.status(404).json({ error: 'Verification record not found.' })
      return
    }

    const b = req.body || {}
    const now = nowIso()
    const validTiers = ['T0', 'T1', 'T2', 'T3', 'T4', 'T5']
    const nextTier = validTiers.includes(b.currentTier) ? b.currentTier : vr.current_tier
    const stageNote = sanitizeText(b.stageNote, 600) || `Updated verification stage (${vr.current_tier} -> ${nextTier})`
    const boolFlag = (val: unknown, fallback?: number) => (val === undefined ? fallback : val === true || val === 'true' || val === '1' || val === 1 ? 1 : 0)

    const currentFull = queryOne<Record<string, unknown>>('SELECT * FROM verification_records WHERE id = ?', vr.id)!
    const infoVerified = boolFlag(b.infoVerified, Number(currentFull.info_verified))
    const ownerIdentityVerified = boolFlag(b.ownerIdentityVerified, Number(currentFull.owner_identity_verified))
    const documentsReviewed = boolFlag(b.documentsReviewed, Number(currentFull.documents_reviewed))
    const physicalInspectionDone = boolFlag(b.physicalInspectionDone, Number(currentFull.physical_inspection_done))
    const photosVerified = boolFlag(b.photosVerified, Number(currentFull.photos_verified))
    const availabilityConfirmed = boolFlag(b.availabilityConfirmed, Number(currentFull.availability_confirmed))
    const commercialTermsConfirmed = boolFlag(b.commercialTermsConfirmed, Number(currentFull.commercial_terms_confirmed))
    const assignedToUserId = b.assignedToUserId !== undefined ? (sanitizeText(b.assignedToUserId, 30) || null) : String(currentFull.assigned_to_user_id || '') || null
    const priority = ['High', 'Medium', 'Low'].includes(b.priority) ? b.priority : String(currentFull.priority || 'Medium')
    const dueDate = b.dueDate !== undefined ? sanitizeText(b.dueDate, 30) : String(currentFull.due_date || '')
    const internalNotes = b.internalNotes !== undefined ? sanitizeText(b.internalNotes, 1000) : String(currentFull.internal_notes || '')

    const files = (req.files || {}) as Record<string, Express.Multer.File[]>
    let lastEvidenceDocId: string | null = null

    runTransaction(() => {
      const docIds = queryAll<{ id: string }>('SELECT id FROM property_documents').map((r) => r.id)
      for (const f of files.evidenceDocs || []) {
        const docId = nextCode('DOC', docIds, 1, 3)
        docIds.push(docId)
        lastEvidenceDocId = docId
        execute(
          `INSERT INTO property_documents (id, property_id, doc_type, file_path, original_name, mime_type, size_bytes, is_private, uploaded_by, created_at)
           VALUES (?, ?, 'verification_evidence', ?, ?, ?, ?, 1, ?, ?)`,
          docId, propertyId, f.filename, f.originalname, f.mimetype, f.size, req.user!.id, now,
        )
      }

      const imgIds = queryAll<{ id: string }>('SELECT id FROM property_images').map((r) => r.id)
      for (const f of files.images || []) {
        const imgId = nextCode('IMG', imgIds, 1, 3)
        imgIds.push(imgId)
        execute(
          `INSERT INTO property_images (id, property_id, file_path, original_name, mime_type, size_bytes, is_primary, uploaded_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
          imgId, propertyId, `/uploads/images/${f.filename}`, f.originalname, f.mimetype, f.size, req.user!.id, now,
        )
      }

      execute(
        `UPDATE verification_records SET
          assigned_to_user_id = ?,
          current_tier = ?,
          info_verified = ?,
          owner_identity_verified = ?,
          documents_reviewed = ?,
          physical_inspection_done = ?,
          photos_verified = ?,
          availability_confirmed = ?,
          commercial_terms_confirmed = ?,
          verification_date = ?,
          internal_notes = ?,
          due_date = ?,
          priority = ?,
          updated_at = ?
         WHERE id = ?`,
        assignedToUserId, nextTier, infoVerified ?? 0, ownerIdentityVerified ?? 0, documentsReviewed ?? 0,
        physicalInspectionDone ?? 0, photosVerified ?? 0, availabilityConfirmed ?? 0, commercialTermsConfirmed ?? 0,
        formatShortDate(now), internalNotes, dueDate, priority, now, vr.id,
      )

      execute(
        `UPDATE properties SET verification_tier = ?, tier_label = ?, last_confirmed = ?, updated_at = ? WHERE id = ?`,
        nextTier, tierToLegacyLabel(nextTier), now, now, propertyId,
      )

      const vhIds = queryAll<{ id: string }>('SELECT id FROM verification_history').map((r) => r.id)
      const vhId = nextCode('VH', vhIds, 1, 3)
      execute(
        `INSERT INTO verification_history (id, property_id, verification_id, stage, from_tier, to_tier, status, notes, evidence_doc_id, actor_user_id, actor_name, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        vhId, propertyId, vr.id, `Stage ${nextTier}`, vr.current_tier, nextTier,
        nextTier === 'T5' ? 'Verified' : 'Updated',
        stageNote, lastEvidenceDocId, req.user!.id, req.user!.name, now,
      )
    })

    if (nextTier === 'T5' && vr.current_tier !== 'T5' && prop.owner_id) {
      const owner = queryOne<{ user_id: string | null }>('SELECT user_id FROM owners WHERE id = ?', prop.owner_id)
      if (owner?.user_id) {
        createNotification({
          userId: owner.user_id,
          targetRole: 'owner',
          type: 'verification',
          title: `Verification Completed (T5): ${prop.id}`,
          message: `${prop.name} completed full T5 verification.`,
          linkPath: '/owner/properties',
        })
      }
    }

    logActivity({
      actorUserId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'VERIFICATION_UPDATED',
      entityType: 'property',
      entityId: propertyId,
      details: `${vr.current_tier} -> ${nextTier}: ${stageNote}`,
    })

    res.json({ ok: true })
  })
})

// Owners & Invitations
adminRouter.get('/owners', (_req, res) => {
  const owners = queryAll<Record<string, unknown>>(
    `SELECT o.*,
            (SELECT COUNT(*) FROM properties p WHERE p.owner_id = o.id AND p.archived_at IS NULL) AS property_count
     FROM owners o ORDER BY o.created_at DESC`,
  )
  res.json({ owners })
})

adminRouter.post('/owners', requirePermission('can_manage_owners'), (req: AuthedRequest, res) => {
  const name = sanitizeText(req.body?.name, 120)
  const company = sanitizeText(req.body?.company, 140)
  const email = parseEmail(req.body?.email)
  const phone = sanitizeText(req.body?.phone, 30)
  const city = sanitizeText(req.body?.city, 80) || 'Bhiwandi'
  const notes = sanitizeText(req.body?.notes, 500)

  if (!name || !email) {
    res.status(400).json({ error: 'Owner name and valid email are required.' })
    return
  }
  const ids = queryAll<{ id: string }>('SELECT id FROM owners').map((r) => r.id)
  const id = nextCode('OWN', ids, 1, 3)
  const now = nowIso()
  execute(
    `INSERT INTO owners (id, name, company, email, phone, city, status, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'Active', ?, ?, ?)`,
    id, name, company, email, phone, city, notes, now, now,
  )
  logActivity({ actorUserId: req.user!.id, actorName: req.user!.name, actorRole: req.user!.role, action: 'OWNER_CREATED', entityType: 'owner', entityId: id, details: name })
  res.status(201).json({ owner: queryOne('SELECT * FROM owners WHERE id = ?', id) })
})

adminRouter.patch('/owners/:id', requirePermission('can_manage_owners'), (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const existing = queryOne<{ id: string; user_id: string | null }>('SELECT id, user_id FROM owners WHERE id = ?', id)
  if (!existing) {
    res.status(404).json({ error: 'Owner not found.' })
    return
  }
  const b = req.body || {}
  const status = ['Active', 'Inactive', 'Invited', 'Pending Verification'].includes(b.status) ? b.status : undefined
  const now = nowIso()
  execute(
    `UPDATE owners SET
      name = COALESCE(NULLIF(?, ''), name),
      company = COALESCE(?, company),
      email = COALESCE(NULLIF(?, ''), email),
      phone = COALESCE(?, phone),
      city = COALESCE(NULLIF(?, ''), city),
      status = COALESCE(?, status),
      notes = COALESCE(?, notes),
      follow_up_date = COALESCE(?, follow_up_date),
      last_follow_up = COALESCE(?, last_follow_up),
      updated_at = ?
     WHERE id = ?`,
    sanitizeText(b.name, 120),
    b.company !== undefined ? sanitizeText(b.company, 140) : null,
    parseEmail(b.email) || '',
    b.phone !== undefined ? sanitizeText(b.phone, 30) : null,
    sanitizeText(b.city, 80),
    status ?? null,
    b.notes !== undefined ? sanitizeText(b.notes, 500) : null,
    b.followUpDate !== undefined ? sanitizeText(b.followUpDate, 40) : null,
    b.lastFollowUp !== undefined ? sanitizeText(b.lastFollowUp, 40) : null,
    now, id,
  )

  if (status && existing.user_id) {
    execute('UPDATE users SET is_active = ?, updated_at = ? WHERE id = ?', status === 'Inactive' ? 0 : 1, now, existing.user_id)
  }

  logActivity({ actorUserId: req.user!.id, actorName: req.user!.name, actorRole: req.user!.role, action: 'OWNER_UPDATED', entityType: 'owner', entityId: id, details: status || 'Updated details' })
  res.json({ owner: queryOne('SELECT * FROM owners WHERE id = ?', id) })
})

adminRouter.get('/invitations', (_req, res) => {
  // Automatically expire overdue pending invites
  execute(`UPDATE owner_invitations SET status = 'Expired', updated_at = ? WHERE status = 'Pending' AND expires_at < ?`, nowIso(), nowIso())
  const invitations = queryAll('SELECT * FROM owner_invitations ORDER BY created_at DESC')
  res.json({ invitations, smtpConfigured: isSmtpConfigured() })
})

adminRouter.post('/invitations', requirePermission('can_manage_owners'), (req: AuthedRequest, res) => {
  const ownerName = sanitizeText(req.body?.ownerName, 120)
  const email = parseEmail(req.body?.email)
  const phone = sanitizeText(req.body?.phone, 30)
  const company = sanitizeText(req.body?.company, 140)
  const message = sanitizeText(req.body?.message, 600)

  if (!ownerName || !email) {
    res.status(400).json({ error: 'Owner name and valid email address are required.' })
    return
  }

  const existingUser = queryOne<{ id: string }>('SELECT id FROM users WHERE email = ?', email)
  if (existingUser) {
    res.status(409).json({ error: 'A user account with this email already exists.' })
    return
  }

  const now = nowIso()
  const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString()
  const token = randomToken(18)
  const deliveryStatus = isSmtpConfigured()
    ? 'Email queued via configured SMTP'
    : 'Link generated (SMTP email not configured — copy and share link)'

  let owner = queryOne<{ id: string }>('SELECT id FROM owners WHERE email = ?', email)
  const invIds = queryAll<{ id: string }>('SELECT id FROM owner_invitations').map((r) => r.id)
  const invId = nextCode('INV', invIds, 1, 3)

  runTransaction(() => {
    if (!owner) {
      const ownerIds = queryAll<{ id: string }>('SELECT id FROM owners').map((r) => r.id)
      const ownerId = nextCode('OWN', ownerIds, 1, 3)
      execute(
        `INSERT INTO owners (id, name, company, email, phone, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'Invited', ?, ?)`,
        ownerId, ownerName, company, email, phone, now, now,
      )
      owner = { id: ownerId }
    }
    execute(
      `INSERT INTO owner_invitations (id, owner_id, owner_name, email, phone, company, message, token, status, delivery_status, invited_by, expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?, ?, ?)`,
      invId, owner.id, ownerName, email, phone, company, message, token, deliveryStatus, req.user!.id, expiresAt, now, now,
    )
  })

  createNotification({
    targetRole: 'admin',
    type: 'invitation',
    title: `Owner Invitation Created: ${ownerName}`,
    message: `Invitation ${invId} generated for ${email}. ${deliveryStatus}.`,
    linkPath: '/admin/owners',
  })

  logActivity({
    actorUserId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'OWNER_INVITED',
    entityType: 'invitation',
    entityId: invId,
    details: `${ownerName} (${email})`,
  })

  res.status(201).json({
    invitation: queryOne('SELECT * FROM owner_invitations WHERE id = ?', invId),
    invitePath: `/register/owner?token=${token}`,
    smtpConfigured: isSmtpConfigured(),
  })
})

adminRouter.post('/invitations/:id/revoke', requirePermission('can_manage_owners'), (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  execute(`UPDATE owner_invitations SET status = 'Revoked', updated_at = ? WHERE id = ? AND status = 'Pending'`, nowIso(), id)
  logActivity({ actorUserId: req.user!.id, actorName: req.user!.name, actorRole: req.user!.role, action: 'INVITATION_REVOKED', entityType: 'invitation', entityId: id })
  res.json({ ok: true })
})

// Customers
adminRouter.get('/customers', (_req, res) => {
  const customers = queryAll(
    `SELECT c.*, u.name AS assigned_team_name,
            (SELECT COUNT(*) FROM enquiries e WHERE e.customer_id = c.id) AS enquiry_count,
            (SELECT COUNT(*) FROM site_visits sv WHERE sv.customer_user_id = c.user_id) AS visit_count
     FROM customers c
     LEFT JOIN users u ON u.id = c.assigned_team_id
     ORDER BY c.created_at DESC`,
  )
  res.json({ customers })
})

adminRouter.patch('/customers/:id', (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const b = req.body || {}
  execute(
    `UPDATE customers SET
      name = COALESCE(NULLIF(?, ''), name),
      company = COALESCE(?, company),
      phone = COALESCE(?, phone),
      city = COALESCE(?, city),
      assigned_team_id = COALESCE(NULLIF(?, ''), assigned_team_id),
      notes = COALESCE(?, notes),
      updated_at = ?
     WHERE id = ?`,
    sanitizeText(b.name, 120),
    b.company !== undefined ? sanitizeText(b.company, 140) : null,
    b.phone !== undefined ? sanitizeText(b.phone, 30) : null,
    b.city !== undefined ? sanitizeText(b.city, 80) : null,
    sanitizeText(b.assignedTeamId, 30),
    b.notes !== undefined ? sanitizeText(b.notes, 500) : null,
    nowIso(), id,
  )
  res.json({ customer: queryOne('SELECT * FROM customers WHERE id = ?', id) })
})

// Enquiries & Matching
adminRouter.get('/enquiries', (_req, res) => {
  const enquiries = queryAll<Record<string, unknown>>(
    `SELECT e.*, u.name AS assigned_team_name
     FROM enquiries e
     LEFT JOIN users u ON u.id = e.assigned_team_id
     ORDER BY e.created_at DESC`,
  ).map((e) => ({
    ...e,
    matches: queryAll(
      `SELECT pm.*, p.name AS property_name, p.cluster, p.area, p.rent, p.verification_tier, p.availability
       FROM property_matches pm
       JOIN properties p ON p.id = pm.property_id
       WHERE pm.enquiry_id = ?
       ORDER BY pm.shortlisted DESC, pm.match_score DESC`,
      String(e.id),
    ),
  }))
  res.json({ enquiries })
})

adminRouter.patch('/enquiries/:id', requirePermission('can_manage_enquiries'), (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const existing = queryOne<{ id: string; user_id: string | null; status: string }>('SELECT id, user_id, status FROM enquiries WHERE id = ?', id)
  if (!existing) {
    res.status(404).json({ error: 'Enquiry not found.' })
    return
  }
  const b = req.body || {}
  const validStatuses = ['New', 'Under Review', 'Matching', 'Shortlisted', 'Site Visit Scheduled', 'Negotiation', 'Converted', 'Closed', 'Cancelled']
  const status = validStatuses.includes(b.status) ? b.status : undefined
  const assignedTeamId = b.assignedTeamId !== undefined ? (sanitizeText(b.assignedTeamId, 30) || null) : undefined

  execute(
    `UPDATE enquiries SET
      status = COALESCE(?, status),
      assigned_team_id = COALESCE(?, assigned_team_id),
      internal_notes = COALESCE(?, internal_notes),
      follow_up_date = COALESCE(?, follow_up_date),
      required_location = COALESCE(NULLIF(?, ''), required_location),
      preferred_micro_market = COALESCE(?, preferred_micro_market),
      required_area = CASE WHEN ? > 0 THEN ? ELSE required_area END,
      budget_rent = CASE WHEN ? > 0 THEN ? ELSE budget_rent END,
      updated_at = ?
     WHERE id = ?`,
    status ?? null,
    assignedTeamId === undefined ? null : assignedTeamId,
    b.internalNotes !== undefined ? sanitizeText(b.internalNotes, 1000) : null,
    b.followUpDate !== undefined ? sanitizeText(b.followUpDate, 40) : null,
    sanitizeText(b.requiredLocation, 120),
    b.preferredMicroMarket !== undefined ? sanitizeText(b.preferredMicroMarket, 120) : null,
    sanitizeNumber(b.requiredArea), sanitizeNumber(b.requiredArea),
    sanitizeNumber(b.budgetRent), sanitizeNumber(b.budgetRent),
    nowIso(), id,
  )

  if (status && status !== existing.status && existing.user_id) {
    createNotification({
      userId: existing.user_id,
      targetRole: 'customer',
      type: 'enquiry',
      title: `Enquiry ${id} Status Updated`,
      message: `Your warehouse enquiry ${id} is now "${status}".`,
      linkPath: '/customer/enquiries',
    })
  }

  logActivity({
    actorUserId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'ENQUIRY_UPDATED',
    entityType: 'enquiry',
    entityId: id,
    details: status ? `Status -> ${status}` : 'Updated assignment / notes',
  })

  res.json({ enquiry: queryOne('SELECT * FROM enquiries WHERE id = ?', id) })
})

adminRouter.post('/enquiries/:id/match', requirePermission('can_manage_enquiries'), (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const matches = computeMatchesForEnquiry(id, req.user!.id)
  res.json({ matches })
})

adminRouter.post('/enquiries/:id/shortlist', requirePermission('can_manage_enquiries'), (req: AuthedRequest, res) => {
  const enquiryId = sanitizeText(req.params.id, 30)
  const propertyId = sanitizeText(req.body?.propertyId, 30)
  const shortlisted = req.body?.shortlisted === false ? 0 : 1
  if (!propertyId) {
    res.status(400).json({ error: 'propertyId is required.' })
    return
  }
  const existing = queryOne<{ id: string }>('SELECT id FROM property_matches WHERE enquiry_id = ? AND property_id = ?', enquiryId, propertyId)
  if (existing) {
    execute('UPDATE property_matches SET shortlisted = ? WHERE id = ?', shortlisted, existing.id)
  } else {
    const ids = queryAll<{ id: string }>('SELECT id FROM property_matches').map((r) => r.id)
    const id = nextCode('MCH', ids, 1, 4)
    execute(
      `INSERT INTO property_matches (id, enquiry_id, property_id, match_score, match_reasons_json, shortlisted, added_by, created_at)
       VALUES (?, ?, ?, 80, '["Manually shortlisted by ops"]', ?, ?, ?)`,
      id, enquiryId, propertyId, shortlisted, req.user!.id, nowIso(),
    )
  }
  if (shortlisted) {
    execute(`UPDATE enquiries SET status = 'Shortlisted', updated_at = ? WHERE id = ? AND status IN ('New', 'Under Review', 'Matching')`, nowIso(), enquiryId)
  }
  res.json({ ok: true })
})

adminRouter.post('/enquiries/:id/convert-deal', requirePermission('can_manage_deals'), (req: AuthedRequest, res) => {
  const enquiryId = sanitizeText(req.params.id, 30)
  const enq = queryOne<{
    id: string
    customer_id: string | null
    company_name: string
    contact_person: string
    required_area: number
    budget_rent: number
    assigned_team_id: string | null
  }>('SELECT * FROM enquiries WHERE id = ?', enquiryId)
  if (!enq) {
    res.status(404).json({ error: 'Enquiry not found.' })
    return
  }

  const propertyId = sanitizeText(req.body?.propertyId, 30) || null
  let ownerId: string | null = null
  let monthlyRent = enq.required_area * (enq.budget_rent || 20)
  if (propertyId) {
    const prop = queryOne<{ owner_id: string | null; area: number; rent: number }>('SELECT owner_id, area, rent FROM properties WHERE id = ?', propertyId)
    if (prop) {
      ownerId = prop.owner_id
      monthlyRent = prop.area * prop.rent
    }
  }

  const ids = queryAll<{ id: string }>('SELECT id FROM deals').map((r) => r.id)
  const dealId = nextCode('DEAL', ids, 42, 3)
  const now = nowIso()

  execute(
    `INSERT INTO deals (id, enquiry_id, customer_id, owner_id, property_id, company_name, contact_name, stage, expected_rent, brokerage_type, brokerage_rate, expected_brokerage, actual_brokerage, follow_up_date, next_action, assigned_team_id, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'Requirement Confirmed', ?, 'One Month Rent', 100, ?, 0, ?, 'Review matched shortlist with customer', ?, ?, ?, ?)`,
    dealId, enq.id, enq.customer_id, ownerId, propertyId, enq.company_name, enq.contact_person,
    monthlyRent, monthlyRent, new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString().slice(0, 10),
    enq.assigned_team_id || req.user!.id, `Converted from ${enq.id}`, now, now,
  )
  execute(`UPDATE enquiries SET status = 'Converted', updated_at = ? WHERE id = ?`, now, enq.id)

  logActivity({
    actorUserId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'ENQUIRY_CONVERTED_TO_DEAL',
    entityType: 'deal',
    entityId: dealId,
    details: `Converted ${enq.id} (${enq.company_name})`,
  })

  res.status(201).json({ deal: queryOne('SELECT * FROM deals WHERE id = ?', dealId) })
})

// Site Visits
adminRouter.get('/visits', (_req, res) => {
  const visits = queryAll(
    `SELECT sv.*, p.name AS property_name, p.cluster, u.name AS assigned_team_name
     FROM site_visits sv
     JOIN properties p ON p.id = sv.property_id
     LEFT JOIN users u ON u.id = sv.assigned_team_id
     ORDER BY sv.scheduled_date ASC, sv.created_at DESC`,
  )
  res.json({ visits })
})

adminRouter.post('/visits', (req: AuthedRequest, res) => {
  const propertyId = sanitizeText(req.body?.propertyId, 30)
  const enquiryId = sanitizeText(req.body?.enquiryId, 30) || null
  const scheduledDate = sanitizeText(req.body?.scheduledDate, 30)
  const scheduledTime = sanitizeText(req.body?.scheduledTime, 20) || '11:00'
  const visitorName = sanitizeText(req.body?.visitorName, 120)
  const visitorPhone = sanitizeText(req.body?.visitorPhone, 30)
  const notes = sanitizeText(req.body?.notes, 500)
  const assignedTeamId = sanitizeText(req.body?.assignedTeamId, 30) || req.user!.id

  if (!propertyId || !scheduledDate || !visitorName) {
    res.status(400).json({ error: 'propertyId, scheduledDate, and visitorName are required.' })
    return
  }

  let customerUserId: string | null = null
  if (enquiryId) {
    const enq = queryOne<{ user_id: string | null }>('SELECT user_id FROM enquiries WHERE id = ?', enquiryId)
    customerUserId = enq?.user_id ?? null
  }

  const ids = queryAll<{ id: string }>('SELECT id FROM site_visits').map((r) => r.id)
  const id = nextCode('VIS', ids, 1, 3)
  const now = nowIso()

  execute(
    `INSERT INTO site_visits (id, enquiry_id, property_id, customer_user_id, scheduled_date, scheduled_time, visitor_name, visitor_phone, status, notes, assigned_team_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Scheduled', ?, ?, ?, ?)`,
    id, enquiryId, propertyId, customerUserId, scheduledDate, scheduledTime, visitorName, visitorPhone, notes, assignedTeamId, now, now,
  )

  if (enquiryId) {
    execute(`UPDATE enquiries SET status = 'Site Visit Scheduled', updated_at = ? WHERE id = ?`, now, enquiryId)
  }
  if (customerUserId) {
    createNotification({
      userId: customerUserId,
      targetRole: 'customer',
      type: 'visit',
      title: `Site Visit Scheduled (${propertyId})`,
      message: `Your visit to ${propertyId} is scheduled for ${scheduledDate} at ${scheduledTime}.`,
      linkPath: '/customer/visits',
    })
  }
  res.status(201).json({ visit: queryOne('SELECT * FROM site_visits WHERE id = ?', id) })
})

adminRouter.patch('/visits/:id', (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const status = ['Requested', 'Scheduled', 'Completed', 'Cancelled'].includes(req.body?.status) ? req.body.status : undefined
  execute(
    `UPDATE site_visits SET
      status = COALESCE(?, status),
      scheduled_date = COALESCE(NULLIF(?, ''), scheduled_date),
      scheduled_time = COALESCE(NULLIF(?, ''), scheduled_time),
      assigned_team_id = COALESCE(NULLIF(?, ''), assigned_team_id),
      notes = COALESCE(?, notes),
      updated_at = ?
     WHERE id = ?`,
    status ?? null,
    sanitizeText(req.body?.scheduledDate, 30),
    sanitizeText(req.body?.scheduledTime, 20),
    sanitizeText(req.body?.assignedTeamId, 30),
    req.body?.notes !== undefined ? sanitizeText(req.body.notes, 500) : null,
    nowIso(), id,
  )
  res.json({ visit: queryOne('SELECT * FROM site_visits WHERE id = ?', id) })
})

// Brokerage CRM & Deals
adminRouter.get('/deals', (_req, res) => {
  const deals = queryAll<Record<string, unknown>>(
    `SELECT d.*, p.name AS property_name, p.cluster, u.name AS assigned_team_name, o.name AS owner_name
     FROM deals d
     LEFT JOIN properties p ON p.id = d.property_id
     LEFT JOIN users u ON u.id = d.assigned_team_id
     LEFT JOIN owners o ON o.id = d.owner_id
     ORDER BY d.updated_at DESC`,
  ).map((d) => ({
    ...d,
    brokerageRecords: queryAll('SELECT * FROM brokerage_records WHERE deal_id = ? ORDER BY recorded_at DESC', String(d.id)),
  }))
  res.json({ deals })
})

adminRouter.post('/deals', requirePermission('can_manage_deals'), (req: AuthedRequest, res) => {
  const b = req.body || {}
  const companyName = sanitizeText(b.companyName, 140)
  const contactName = sanitizeText(b.contactName, 120)
  const propertyId = sanitizeText(b.propertyId, 30) || null
  const enquiryId = sanitizeText(b.enquiryId, 30) || null
  const expectedRent = sanitizeNumber(b.expectedRent)
  const brokerageType = ['Percentage', 'Fixed', 'One Month Rent'].includes(b.brokerageType) ? b.brokerageType : 'One Month Rent'
  const brokerageRate = sanitizeNumber(b.brokerageRate, brokerageType === 'One Month Rent' ? 100 : 2)
  const expectedBrokerage = sanitizeNumber(b.expectedBrokerage) || (
    brokerageType === 'One Month Rent'
      ? expectedRent
      : brokerageType === 'Percentage'
        ? Math.round((expectedRent * 12 * brokerageRate) / 100)
        : brokerageRate
  )
  const nextAction = sanitizeText(b.nextAction, 200) || 'Confirm requirement & shortlist'
  const followUpDate = sanitizeText(b.followUpDate, 40)
  const notes = sanitizeText(b.notes, 1000)

  if (!companyName || !contactName) {
    res.status(400).json({ error: 'Company name and contact name are required.' })
    return
  }

  let ownerId: string | null = null
  if (propertyId) {
    ownerId = queryOne<{ owner_id: string | null }>('SELECT owner_id FROM properties WHERE id = ?', propertyId)?.owner_id ?? null
  }

  const ids = queryAll<{ id: string }>('SELECT id FROM deals').map((r) => r.id)
  const id = nextCode('DEAL', ids, 42, 3)
  const now = nowIso()

  execute(
    `INSERT INTO deals (id, enquiry_id, owner_id, property_id, company_name, contact_name, stage, expected_rent, brokerage_type, brokerage_rate, expected_brokerage, actual_brokerage, follow_up_date, next_action, assigned_team_id, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'New Lead', ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`,
    id, enquiryId, ownerId, propertyId, companyName, contactName,
    expectedRent, brokerageType, brokerageRate, expectedBrokerage,
    followUpDate, nextAction, req.user!.id, notes, now, now,
  )

  logActivity({ actorUserId: req.user!.id, actorName: req.user!.name, actorRole: req.user!.role, action: 'DEAL_CREATED', entityType: 'deal', entityId: id, details: companyName })
  res.status(201).json({ deal: queryOne('SELECT * FROM deals WHERE id = ?', id) })
})

adminRouter.patch('/deals/:id', requirePermission('can_manage_deals'), (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const existing = queryOne<{ id: string; stage: string; assigned_team_id: string | null }>('SELECT id, stage, assigned_team_id FROM deals WHERE id = ?', id)
  if (!existing) {
    res.status(404).json({ error: 'Deal not found.' })
    return
  }
  const b = req.body || {}
  const stages = ['New Lead', 'Requirement Confirmed', 'Property Matched', 'Site Visit', 'Negotiation', 'Deal Won', 'Deal Lost']
  const stage = stages.includes(b.stage) ? b.stage : undefined
  const brokerageType = ['Percentage', 'Fixed', 'One Month Rent'].includes(b.brokerageType) ? b.brokerageType : undefined

  execute(
    `UPDATE deals SET
      stage = COALESCE(?, stage),
      property_id = COALESCE(NULLIF(?, ''), property_id),
      expected_rent = CASE WHEN ? IS NOT NULL THEN ? ELSE expected_rent END,
      brokerage_type = COALESCE(?, brokerage_type),
      brokerage_rate = CASE WHEN ? IS NOT NULL THEN ? ELSE brokerage_rate END,
      expected_brokerage = CASE WHEN ? IS NOT NULL THEN ? ELSE expected_brokerage END,
      actual_brokerage = CASE WHEN ? IS NOT NULL THEN ? ELSE actual_brokerage END,
      follow_up_date = COALESCE(?, follow_up_date),
      next_action = COALESCE(?, next_action),
      notes = COALESCE(?, notes),
      updated_at = ?
     WHERE id = ?`,
    stage ?? null,
    sanitizeText(b.propertyId, 30),
    b.expectedRent !== undefined ? sanitizeNumber(b.expectedRent) : null, sanitizeNumber(b.expectedRent),
    brokerageType ?? null,
    b.brokerageRate !== undefined ? sanitizeNumber(b.brokerageRate) : null, sanitizeNumber(b.brokerageRate),
    b.expectedBrokerage !== undefined ? sanitizeNumber(b.expectedBrokerage) : null, sanitizeNumber(b.expectedBrokerage),
    b.actualBrokerage !== undefined ? sanitizeNumber(b.actualBrokerage) : null, sanitizeNumber(b.actualBrokerage),
    b.followUpDate !== undefined ? sanitizeText(b.followUpDate, 40) : null,
    b.nextAction !== undefined ? sanitizeText(b.nextAction, 200) : null,
    b.notes !== undefined ? sanitizeText(b.notes, 1000) : null,
    nowIso(), id,
  )

  if (stage && stage !== existing.stage) {
    createNotification({
      targetRole: 'admin',
      type: 'deal',
      title: `Deal ${id} -> ${stage}`,
      message: `Deal ${id} moved from "${existing.stage}" to "${stage}".`,
      linkPath: '/admin/crm',
    })
  }

  logActivity({ actorUserId: req.user!.id, actorName: req.user!.name, actorRole: req.user!.role, action: 'DEAL_UPDATED', entityType: 'deal', entityId: id, details: stage ? `Stage -> ${stage}` : 'Deal updated' })
  res.json({ deal: queryOne('SELECT * FROM deals WHERE id = ?', id) })
})

adminRouter.post('/deals/:id/brokerage', requirePermission('can_manage_deals'), (req: AuthedRequest, res) => {
  const dealId = sanitizeText(req.params.id, 30)
  const deal = queryOne<{ id: string; property_id: string | null }>('SELECT id, property_id FROM deals WHERE id = ?', dealId)
  if (!deal) {
    res.status(404).json({ error: 'Deal not found.' })
    return
  }
  const amount = sanitizeNumber(req.body?.amount)
  const status = ['Pending', 'Invoiced', 'Collected'].includes(req.body?.status) ? req.body.status : 'Collected'
  const notes = sanitizeText(req.body?.notes, 500)
  if (amount <= 0) {
    res.status(400).json({ error: 'Amount must be greater than 0.' })
    return
  }
  const ids = queryAll<{ id: string }>('SELECT id FROM brokerage_records').map((r) => r.id)
  const id = nextCode('BRK', ids, 1, 3)
  const now = nowIso()
  runTransaction(() => {
    execute(
      `INSERT INTO brokerage_records (id, deal_id, property_id, amount, status, recorded_by, notes, recorded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id, dealId, deal.property_id, amount, status, req.user!.id, notes, now,
    )
    const collected = queryOne<{ s: number }>(`SELECT COALESCE(SUM(amount), 0) AS s FROM brokerage_records WHERE deal_id = ? AND status = 'Collected'`, dealId)?.s || 0
    execute('UPDATE deals SET actual_brokerage = ?, updated_at = ? WHERE id = ?', collected, now, dealId)
  })
  logActivity({ actorUserId: req.user!.id, actorName: req.user!.name, actorRole: req.user!.role, action: 'BROKERAGE_RECORDED', entityType: 'deal', entityId: dealId, details: `₹${amount} (${status})` })
  res.status(201).json({ ok: true })
})

adminRouter.get('/contact-messages', (_req, res) => {
  res.json({ messages: queryAll('SELECT * FROM contact_messages ORDER BY created_at DESC') })
})

adminRouter.patch('/contact-messages/:id', (req, res) => {
  const id = sanitizeText(req.params.id, 30)
  execute(`UPDATE contact_messages SET status = 'Reviewed' WHERE id = ?`, id)
  res.json({ ok: true })
})

adminRouter.get('/audit-logs', (_req, res) => {
  res.json({ logs: queryAll('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 100') })
})

adminRouter.get('/export/:entity', (req, res) => {
  const entity = sanitizeText(req.params.entity, 30)
  let rows: Record<string, unknown>[] = []
  if (entity === 'properties') {
    rows = queryAll('SELECT id, name, city, cluster, area, rent, availability, approval_status, verification_tier, owner_consent_status, last_confirmed FROM properties WHERE archived_at IS NULL')
  } else if (entity === 'enquiries') {
    rows = queryAll('SELECT id, company_name, contact_person, phone, email, required_location, required_area, budget_rent, status, created_at FROM enquiries')
  } else if (entity === 'deals') {
    rows = queryAll('SELECT id, company_name, contact_name, property_id, stage, expected_rent, expected_brokerage, actual_brokerage, follow_up_date FROM deals')
  } else if (entity === 'owners') {
    rows = queryAll('SELECT id, name, company, email, phone, city, status, created_at FROM owners')
  } else {
    res.status(400).json({ error: 'Unknown export entity.' })
    return
  }

  if (rows.length === 0) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="getgodowns-${entity}.csv"`)
    res.send('No records\n')
    return
  }
  const headers = Object.keys(rows[0])
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => escapeCsv(r[h])).join(','))].join('\n')
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="getgodowns-${entity}.csv"`)
  res.send(csv)
})
