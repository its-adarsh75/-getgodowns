import { Router } from 'express'
import { requireAuth, requireRole, uploadPropertyBundle, type AuthedRequest } from '../auth'
import { execute, queryAll, queryOne, runTransaction } from '../db'
import { createNotification, logActivity } from '../services'
import { daysAgo, formatShortDate, nextCode, nowIso, parseEmail, sanitizeNumber, sanitizeText } from '../utils'

export const ownerRouter = Router()
ownerRouter.use(requireAuth, requireRole('owner', 'admin'))

function getOrCreateOwnerRecord(user: NonNullable<AuthedRequest['user']>) {
  let owner = queryOne<{ id: string; name: string; company: string; status: string }>('SELECT id, name, company, status FROM owners WHERE user_id = ?', user.id)
  if (!owner) {
    const ids = queryAll<{ id: string }>('SELECT id FROM owners').map((r) => r.id)
    const id = nextCode('OWN', ids, 1, 3)
    const now = nowIso()
    execute(
      `INSERT INTO owners (id, user_id, name, company, email, phone, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'Active', ?, ?)`,
      id, user.id, user.name, user.company, user.email, user.phone, now, now,
    )
    owner = { id, name: user.name, company: user.company, status: 'Active' }
  }
  return owner
}

ownerRouter.get('/dashboard', (req: AuthedRequest, res) => {
  const owner = getOrCreateOwnerRecord(req.user!)
  const props = queryAll<{
    id: string
    area: number
    availability: string
    approval_status: string
    verification_tier: string
  }>(
    'SELECT id, area, availability, approval_status, verification_tier FROM properties WHERE owner_id = ? AND archived_at IS NULL',
    owner.id,
  )

  const totalProperties = props.length
  const activeListings = props.filter((p) => p.approval_status === 'Approved' && p.availability === 'Available').length
  const pendingVerification = props.filter((p) => p.approval_status === 'Pending Verification').length
  const availableArea = props.filter((p) => p.availability === 'Available').reduce((acc, p) => acc + (p.area || 0), 0)

  const customerEnquiries = queryOne<{ c: number }>(
    `SELECT COUNT(DISTINCT pm.enquiry_id) AS c
     FROM property_matches pm
     JOIN properties p ON p.id = pm.property_id
     WHERE p.owner_id = ?`,
    owner.id,
  )?.c || 0

  const recentActivity = queryAll(
    `SELECT * FROM activity_logs WHERE actor_user_id = ? OR entity_id IN (SELECT id FROM properties WHERE owner_id = ?) ORDER BY created_at DESC LIMIT 12`,
    req.user!.id,
    owner.id,
  )

  res.json({
    owner,
    stats: {
      totalProperties,
      activeListings,
      pendingVerification,
      availableArea,
      customerEnquiries,
    },
    recentActivity,
  })
})

ownerRouter.get('/properties', (req: AuthedRequest, res) => {
  const owner = getOrCreateOwnerRecord(req.user!)
  const rows = queryAll<Record<string, unknown>>(
    'SELECT * FROM properties WHERE owner_id = ? AND archived_at IS NULL ORDER BY created_at DESC',
    owner.id,
  )
  const properties = rows.map((p) => ({
    ...p,
    lastConfirmedLabel: formatShortDate(String(p.last_confirmed)),
    updatedDaysAgo: daysAgo(String(p.last_confirmed)),
    images: queryAll('SELECT * FROM property_images WHERE property_id = ? ORDER BY is_primary DESC, created_at ASC', String(p.id)),
    documents: queryAll('SELECT id, property_id, doc_type, original_name, mime_type, size_bytes, created_at FROM property_documents WHERE property_id = ? ORDER BY created_at DESC', String(p.id)),
    verification: queryOne('SELECT * FROM verification_records WHERE property_id = ?', String(p.id)),
  }))
  res.json({ properties })
})

const bundleFields = uploadPropertyBundle.fields([
  { name: 'images', maxCount: 8 },
  { name: 'layoutDocs', maxCount: 4 },
  { name: 'ownershipDocs', maxCount: 4 },
  { name: 'otherDocs', maxCount: 6 },
])

ownerRouter.post('/properties', (req: AuthedRequest, res) => {
  bundleFields(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'File upload failed.' })
      return
    }

    const owner = getOrCreateOwnerRecord(req.user!)
    const b = req.body || {}
    const name = sanitizeText(b.name, 160)
    const ownerName = sanitizeText(b.ownerName, 120) || req.user!.name
    const companyName = sanitizeText(b.companyName, 140) || req.user!.company
    const contactNumber = sanitizeText(b.contactNumber, 30) || req.user!.phone
    const contactEmail = parseEmail(b.contactEmail) || req.user!.email
    const address = sanitizeText(b.address, 260)
    const city = sanitizeText(b.city, 80) || 'Bhiwandi'
    const state = sanitizeText(b.state, 80) || 'Maharashtra'
    const pinCode = sanitizeText(b.pinCode, 16)
    const cluster = sanitizeText(b.cluster, 80) || sanitizeText(b.microMarket, 80) || 'Mankoli'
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

    if (!name || !address || !city || area <= 0 || rent <= 0) {
      res.status(400).json({ error: 'Property name, full address, city, available area (sq ft), and monthly rent are required.' })
      return
    }

    const propIds = queryAll<{ id: string }>('SELECT id FROM properties').map((r) => r.id)
    const id = nextCode('GG', propIds, 50, 3)
    const now = nowIso()

    const files = (req.files || {}) as Record<string, Express.Multer.File[]>

    runTransaction(() => {
      // NEVER auto-verify or approve an owner submission!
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
          ?, ?, ?, ?, 'Available',
          'Pending Verification', 'T1', 'Tier 1', 'Consent pending', ?,
          ?, ?, 'Owner portal submission', ?, ?
        )`,
        id, owner.id, name, ownerName, companyName, contactNumber, contactEmail,
        address, city, state, pinCode, cluster, microMarket, mapsLocation,
        totalLandArea, builtUpArea, area, clearHeight, clearHeightFt, flooringType,
        loadingDocks, dockLabel, powerAvailability, fireSafety, parkingFacilities,
        warehouseCategory, propertyType, rent, expectedDeposit, maintenanceCharges,
        lockInPeriod, leaseDuration, availabilityDate, pricingType, now,
        'Submitted by owner. Awaiting document review, site inspection, and admin approval.',
        `${area.toLocaleString('en-IN')} sq ft ${warehouseCategory} ${propertyType} in ${microMarket}.`,
        now, now,
      )

      // Save images
      const imgIds = queryAll<{ id: string }>('SELECT id FROM property_images').map((r) => r.id)
      const imgFiles = files.images || []
      imgFiles.forEach((f, idx) => {
        const imgId = nextCode('IMG', imgIds, 1, 3)
        imgIds.push(imgId)
        execute(
          `INSERT INTO property_images (id, property_id, file_path, original_name, mime_type, size_bytes, is_primary, uploaded_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          imgId, id, `/uploads/images/${f.filename}`, f.originalname, f.mimetype, f.size, idx === 0 ? 1 : 0, req.user!.id, now,
        )
      })

      // Save private documents
      const docIds = queryAll<{ id: string }>('SELECT id FROM property_documents').map((r) => r.id)
      const docMap: Array<{ list?: Express.Multer.File[]; type: 'layout' | 'ownership' | 'other' }> = [
        { list: files.layoutDocs, type: 'layout' },
        { list: files.ownershipDocs, type: 'ownership' },
        { list: files.otherDocs, type: 'other' },
      ]
      for (const group of docMap) {
        for (const f of group.list || []) {
          const docId = nextCode('DOC', docIds, 1, 3)
          docIds.push(docId)
          execute(
            `INSERT INTO property_documents (id, property_id, doc_type, file_path, original_name, mime_type, size_bytes, is_private, uploaded_by, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
            docId, id, group.type, f.filename, f.originalname, f.mimetype, f.size, req.user!.id, now,
          )
        }
      }

      // Create initial verification record at T1 (never verified!)
      const verIds = queryAll<{ id: string }>('SELECT id FROM verification_records').map((r) => r.id)
      const verId = nextCode('VER', verIds, 1, 3)
      execute(
        `INSERT INTO verification_records (id, property_id, current_tier, priority, internal_notes, created_at, updated_at)
         VALUES (?, ?, 'T1', 'High', 'Owner submitted property; verify ownership, layout, and schedule physical inspection.', ?, ?)`,
        verId, id, now, now,
      )
      const vhIds = queryAll<{ id: string }>('SELECT id FROM verification_history').map((r) => r.id)
      const vhId = nextCode('VH', vhIds, 1, 3)
      execute(
        `INSERT INTO verification_history (id, property_id, verification_id, stage, from_tier, to_tier, status, notes, actor_user_id, actor_name, created_at)
         VALUES (?, ?, ?, 'Owner Submission', 'T0', 'T1', 'Pending Review', 'Property submitted by owner with initial specs and attachments.', ?, ?, ?)`,
        vhId, id, verId, req.user!.id, req.user!.name, now,
      )
    })

    createNotification({
      targetRole: 'admin',
      type: 'property',
      title: `New Owner Property: ${id}`,
      message: `${ownerName} submitted "${name}" (${area.toLocaleString('en-IN')} sq ft in ${city}). Status: Pending Verification.`,
      linkPath: '/admin/properties',
    })

    logActivity({
      actorUserId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'PROPERTY_SUBMITTED',
      entityType: 'property',
      entityId: id,
      details: `${name} (${area} sq ft) submitted as Pending Verification`,
    })

    res.status(201).json({ property: queryOne('SELECT * FROM properties WHERE id = ?', id) })
  })
})

ownerRouter.patch('/properties/:id', (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const owner = getOrCreateOwnerRecord(req.user!)
  const existing = queryOne<{ id: string; owner_id: string }>('SELECT id, owner_id FROM properties WHERE id = ? AND archived_at IS NULL', id)
  if (!existing) {
    res.status(404).json({ error: 'Property not found.' })
    return
  }
  if (req.user!.role !== 'admin' && existing.owner_id !== owner.id) {
    res.status(403).json({ error: 'Forbidden: you cannot modify another owner\'s property.' })
    return
  }

  const b = req.body || {}
  const availability = ['Available', 'Hold', 'Leased'].includes(b.availability) ? b.availability : undefined
  const rent = b.rent !== undefined ? sanitizeNumber(b.rent) : undefined
  const area = b.area !== undefined ? sanitizeNumber(b.area) : undefined
  const availabilityDate = b.availabilityDate !== undefined ? sanitizeText(b.availabilityDate, 60) : undefined
  const pricingType = b.pricingType === 'Fixed' || b.pricingType === 'Negotiable' ? b.pricingType : undefined
  const name = b.name !== undefined ? sanitizeText(b.name, 160) : undefined

  const now = nowIso()
  execute(
    `UPDATE properties SET
      name = COALESCE(NULLIF(?, ''), name),
      availability = COALESCE(?, availability),
      rent = CASE WHEN ? IS NOT NULL AND ? > 0 THEN ? ELSE rent END,
      area = CASE WHEN ? IS NOT NULL AND ? > 0 THEN ? ELSE area END,
      availability_date = COALESCE(NULLIF(?, ''), availability_date),
      pricing_type = COALESCE(?, pricing_type),
      last_confirmed = ?,
      updated_at = ?
     WHERE id = ?`,
    name ?? '',
    availability ?? null,
    rent ?? null, rent ?? 0, rent ?? 0,
    area ?? null, area ?? 0, area ?? 0,
    availabilityDate ?? '',
    pricingType ?? null,
    now,
    now,
    id,
  )

  logActivity({
    actorUserId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'OWNER_PROPERTY_UPDATED',
    entityType: 'property',
    entityId: id,
    details: `Updated listing details / availability (${availability || 'kept'})`,
  })

  res.json({ property: queryOne('SELECT * FROM properties WHERE id = ?', id) })
})

ownerRouter.post('/properties/:id/consent', (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const owner = getOrCreateOwnerRecord(req.user!)
  const existing = queryOne<{ id: string; owner_id: string }>('SELECT id, owner_id FROM properties WHERE id = ?', id)
  if (!existing) {
    res.status(404).json({ error: 'Property not found.' })
    return
  }
  if (req.user!.role !== 'admin' && existing.owner_id !== owner.id) {
    res.status(403).json({ error: 'Forbidden.' })
    return
  }
  execute(`UPDATE properties SET owner_consent_status = 'Consent signed', last_confirmed = ?, updated_at = ? WHERE id = ?`, nowIso(), nowIso(), id)
  createNotification({
    targetRole: 'admin',
    type: 'property',
    title: `Owner Consent Signed (${id})`,
    message: `${owner.name} signed the digital listing mandate for ${id}.`,
    linkPath: '/admin/properties',
  })
  logActivity({
    actorUserId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'OWNER_CONSENT_SIGNED',
    entityType: 'property',
    entityId: id,
  })
  res.json({ ok: true })
})

ownerRouter.post('/properties/:id/upload', (req: AuthedRequest, res) => {
  bundleFields(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Upload failed.' })
      return
    }
    const id = sanitizeText(req.params.id, 30)
    const owner = getOrCreateOwnerRecord(req.user!)
    const prop = queryOne<{ id: string; owner_id: string }>('SELECT id, owner_id FROM properties WHERE id = ?', id)
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' })
      return
    }
    if (req.user!.role !== 'admin' && prop.owner_id !== owner.id) {
      res.status(403).json({ error: 'Forbidden.' })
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

    logActivity({
      actorUserId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'OWNER_FILES_UPLOADED',
      entityType: 'property',
      entityId: id,
    })

    res.json({ ok: true })
  })
})

ownerRouter.get('/enquiries', (req: AuthedRequest, res) => {
  const owner = getOrCreateOwnerRecord(req.user!)
  // Privacy rule: expose requirement specs & status, NOT private customer personal email/phone directly
  const rows = queryAll(
    `SELECT DISTINCT e.id, e.required_location, e.preferred_micro_market, e.required_area, e.warehouse_type,
            e.budget_rent, e.expected_possession_date, e.status, e.created_at,
            pm.property_id, p.name AS property_name, pm.match_score, pm.shortlisted
     FROM property_matches pm
     JOIN enquiries e ON e.id = pm.enquiry_id
     JOIN properties p ON p.id = pm.property_id
     WHERE p.owner_id = ? AND e.status != 'Cancelled'
     ORDER BY e.created_at DESC`,
    owner.id,
  )
  res.json({ enquiries: rows })
})

ownerRouter.get('/visits', (req: AuthedRequest, res) => {
  const owner = getOrCreateOwnerRecord(req.user!)
  const visits = queryAll(
    `SELECT sv.id, sv.property_id, p.name AS property_name, sv.scheduled_date, sv.scheduled_time,
            sv.status, sv.notes, sv.created_at
     FROM site_visits sv
     JOIN properties p ON p.id = sv.property_id
     WHERE p.owner_id = ?
     ORDER BY sv.scheduled_date ASC`,
    owner.id,
  )
  res.json({ visits })
})
