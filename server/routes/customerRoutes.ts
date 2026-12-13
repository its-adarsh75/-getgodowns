import { Router } from 'express'
import { requireAuth, requireRole, type AuthedRequest } from '../auth'
import { execute, queryAll, queryOne } from '../db'
import { computeMatchesForEnquiry, createNotification, logActivity } from '../services'
import { nextCode, nowIso, parseEmail, sanitizeNumber, sanitizeText } from '../utils'

export const customerRouter = Router()
customerRouter.use(requireAuth, requireRole('customer', 'admin'))

function getOrCreateCustomerRecord(user: NonNullable<AuthedRequest['user']>) {
  let cust = queryOne<{ id: string }>('SELECT id FROM customers WHERE user_id = ?', user.id)
  if (!cust) {
    const ids = queryAll<{ id: string }>('SELECT id FROM customers').map((r) => r.id)
    const id = nextCode('CUST', ids, 1, 3)
    const now = nowIso()
    execute(
      `INSERT INTO customers (id, user_id, name, company, email, phone, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id, user.id, user.name, user.company, user.email, user.phone, now, now,
    )
    cust = { id }
  }
  return cust.id
}

customerRouter.get('/dashboard', (req: AuthedRequest, res) => {
  const userId = req.user!.id
  const totalEnquiries = queryOne<{ c: number }>('SELECT COUNT(*) AS c FROM enquiries WHERE user_id = ?', userId)?.c || 0
  const activeEnquiries = queryOne<{ c: number }>(
    `SELECT COUNT(*) AS c FROM enquiries WHERE user_id = ? AND status NOT IN ('Converted', 'Closed', 'Cancelled')`,
    userId,
  )?.c || 0
  const matchingWarehouses = queryOne<{ c: number }>(
    `SELECT COUNT(DISTINCT pm.property_id) AS c
     FROM property_matches pm
     JOIN enquiries e ON e.id = pm.enquiry_id
     WHERE e.user_id = ?`,
    userId,
  )?.c || 0
  const scheduledVisits = queryOne<{ c: number }>(
    `SELECT COUNT(*) AS c FROM site_visits WHERE customer_user_id = ? AND status IN ('Requested', 'Scheduled')`,
    userId,
  )?.c || 0
  const savedWarehouses = queryOne<{ c: number }>(
    'SELECT COUNT(*) AS c FROM saved_properties WHERE user_id = ?',
    userId,
  )?.c || 0

  const recentActivity = queryAll(
    `SELECT * FROM activity_logs WHERE actor_user_id = ? ORDER BY created_at DESC LIMIT 10`,
    userId,
  )

  res.json({
    stats: {
      totalEnquiries,
      activeEnquiries,
      matchingWarehouses,
      scheduledVisits,
      savedWarehouses,
    },
    recentActivity,
  })
})

customerRouter.get('/enquiries', (req: AuthedRequest, res) => {
  const rows = queryAll(
    `SELECT e.*, u.name AS assigned_team_name,
            (SELECT COUNT(*) FROM property_matches pm WHERE pm.enquiry_id = e.id) AS match_count,
            (SELECT COUNT(*) FROM property_matches pm WHERE pm.enquiry_id = e.id AND pm.shortlisted = 1) AS shortlisted_count
     FROM enquiries e
     LEFT JOIN users u ON u.id = e.assigned_team_id
     WHERE e.user_id = ?
     ORDER BY e.created_at DESC`,
    req.user!.id,
  )
  res.json({ enquiries: rows })
})

customerRouter.post('/enquiries', (req: AuthedRequest, res) => {
  const companyName = sanitizeText(req.body?.companyName, 140)
  const contactPerson = sanitizeText(req.body?.contactPerson, 120)
  const phone = sanitizeText(req.body?.phone, 30)
  const email = parseEmail(req.body?.email) || req.user!.email
  const requiredLocation = sanitizeText(req.body?.requiredLocation, 120)
  const preferredMicroMarket = sanitizeText(req.body?.preferredMicroMarket, 120)
  const requiredArea = sanitizeNumber(req.body?.requiredArea)
  const minArea = sanitizeNumber(req.body?.minArea)
  const maxArea = sanitizeNumber(req.body?.maxArea)
  const warehouseType = sanitizeText(req.body?.warehouseType, 80) || 'Any'
  const storageRequirements = sanitizeText(req.body?.storageRequirements, 300)
  const requiredClearHeight = sanitizeText(req.body?.requiredClearHeight, 40)
  const dockRequirements = sanitizeText(req.body?.dockRequirements, 80)
  const budgetRent = sanitizeNumber(req.body?.budgetRent)
  const expectedPossessionDate = sanitizeText(req.body?.expectedPossessionDate, 40)
  const additionalRequirements = sanitizeText(req.body?.additionalRequirements, 1000)

  if (!companyName || !contactPerson || !phone || !requiredLocation || requiredArea <= 0) {
    res.status(400).json({ error: 'Company name, contact person, phone, required location, and required area (sq. ft.) are required.' })
    return
  }

  const customerId = getOrCreateCustomerRecord(req.user!)
  const ids = queryAll<{ id: string }>('SELECT id FROM enquiries').map((r) => r.id)
  const id = nextCode('ENQ', ids, 105, 3)
  const now = nowIso()

  execute(
    `INSERT INTO enquiries (
      id, customer_id, user_id, company_name, contact_person, phone, email,
      required_location, preferred_micro_market, required_area, min_area, max_area,
      warehouse_type, storage_requirements, required_clear_height, dock_requirements,
      budget_rent, expected_possession_date, additional_requirements, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New', ?, ?)`,
    id, customerId, req.user!.id, companyName, contactPerson, phone, email,
    requiredLocation, preferredMicroMarket, requiredArea, minArea, maxArea,
    warehouseType, storageRequirements, requiredClearHeight, dockRequirements,
    budgetRent, expectedPossessionDate, additionalRequirements, now, now,
  )

  const matches = computeMatchesForEnquiry(id, req.user!.id)

  createNotification({
    targetRole: 'admin',
    type: 'enquiry',
    title: `New Customer Enquiry ${id}`,
    message: `${companyName} needs ${requiredArea.toLocaleString('en-IN')} sq ft in ${requiredLocation}${preferredMicroMarket ? ` (${preferredMicroMarket})` : ''}.`,
    linkPath: '/admin/enquiries',
  })

  logActivity({
    actorUserId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'ENQUIRY_CREATED',
    entityType: 'enquiry',
    entityId: id,
    details: `${companyName} · ${requiredArea} sq ft in ${requiredLocation}`,
  })

  const created = queryOne('SELECT * FROM enquiries WHERE id = ?', id)
  res.status(201).json({ enquiry: created, matches })
})

customerRouter.patch('/enquiries/:id', (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const existing = queryOne<{ id: string; user_id: string; status: string }>('SELECT id, user_id, status FROM enquiries WHERE id = ?', id)
  if (!existing) {
    res.status(404).json({ error: 'Enquiry not found.' })
    return
  }
  if (req.user!.role !== 'admin' && existing.user_id !== req.user!.id) {
    res.status(403).json({ error: 'Forbidden.' })
    return
  }
  if (['Cancelled', 'Closed', 'Converted'].includes(existing.status)) {
    res.status(400).json({ error: `Cannot edit an enquiry with status "${existing.status}".` })
    return
  }

  const companyName = sanitizeText(req.body?.companyName, 140)
  const contactPerson = sanitizeText(req.body?.contactPerson, 120)
  const phone = sanitizeText(req.body?.phone, 30)
  const requiredLocation = sanitizeText(req.body?.requiredLocation, 120)
  const preferredMicroMarket = sanitizeText(req.body?.preferredMicroMarket, 120)
  const requiredArea = sanitizeNumber(req.body?.requiredArea)
  const minArea = sanitizeNumber(req.body?.minArea)
  const maxArea = sanitizeNumber(req.body?.maxArea)
  const warehouseType = sanitizeText(req.body?.warehouseType, 80)
  const storageRequirements = sanitizeText(req.body?.storageRequirements, 300)
  const requiredClearHeight = sanitizeText(req.body?.requiredClearHeight, 40)
  const dockRequirements = sanitizeText(req.body?.dockRequirements, 80)
  const budgetRent = sanitizeNumber(req.body?.budgetRent)
  const expectedPossessionDate = sanitizeText(req.body?.expectedPossessionDate, 40)
  const additionalRequirements = sanitizeText(req.body?.additionalRequirements, 1000)

  execute(
    `UPDATE enquiries SET
      company_name = COALESCE(NULLIF(?, ''), company_name),
      contact_person = COALESCE(NULLIF(?, ''), contact_person),
      phone = COALESCE(NULLIF(?, ''), phone),
      required_location = COALESCE(NULLIF(?, ''), required_location),
      preferred_micro_market = ?,
      required_area = CASE WHEN ? > 0 THEN ? ELSE required_area END,
      min_area = ?,
      max_area = ?,
      warehouse_type = COALESCE(NULLIF(?, ''), warehouse_type),
      storage_requirements = ?,
      required_clear_height = ?,
      dock_requirements = ?,
      budget_rent = ?,
      expected_possession_date = ?,
      additional_requirements = ?,
      updated_at = ?
     WHERE id = ?`,
    companyName, contactPerson, phone, requiredLocation, preferredMicroMarket,
    requiredArea, requiredArea, minArea, maxArea, warehouseType,
    storageRequirements, requiredClearHeight, dockRequirements, budgetRent,
    expectedPossessionDate, additionalRequirements, nowIso(), id,
  )

  const matches = computeMatchesForEnquiry(id, req.user!.id)
  logActivity({
    actorUserId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'ENQUIRY_UPDATED',
    entityType: 'enquiry',
    entityId: id,
    details: 'Customer updated requirement fields',
  })

  res.json({ enquiry: queryOne('SELECT * FROM enquiries WHERE id = ?', id), matches })
})

customerRouter.post('/enquiries/:id/cancel', (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const existing = queryOne<{ id: string; user_id: string }>('SELECT id, user_id FROM enquiries WHERE id = ?', id)
  if (!existing) {
    res.status(404).json({ error: 'Enquiry not found.' })
    return
  }
  if (req.user!.role !== 'admin' && existing.user_id !== req.user!.id) {
    res.status(403).json({ error: 'Forbidden.' })
    return
  }
  execute(`UPDATE enquiries SET status = 'Cancelled', updated_at = ? WHERE id = ?`, nowIso(), id)
  createNotification({
    targetRole: 'admin',
    type: 'enquiry',
    title: `Enquiry ${id} Cancelled`,
    message: `${req.user!.name} cancelled enquiry ${id}.`,
    linkPath: '/admin/enquiries',
  })
  logActivity({
    actorUserId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'ENQUIRY_CANCELLED',
    entityType: 'enquiry',
    entityId: id,
  })
  res.json({ ok: true })
})

customerRouter.get('/enquiries/:id/matches', (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const existing = queryOne<{ id: string; user_id: string }>('SELECT id, user_id FROM enquiries WHERE id = ?', id)
  if (!existing) {
    res.status(404).json({ error: 'Enquiry not found.' })
    return
  }
  if (req.user!.role !== 'admin' && existing.user_id !== req.user!.id) {
    res.status(403).json({ error: 'Forbidden.' })
    return
  }
  const matches = computeMatchesForEnquiry(id, req.user!.id)
  res.json({ matches })
})

customerRouter.get('/saved', (req: AuthedRequest, res) => {
  const rows = queryAll(
    `SELECT sp.id AS saved_id, sp.created_at AS saved_at,
            p.id, p.name, p.city, p.cluster, p.micro_market, p.area, p.rent, p.clear_height, p.dock_label,
            p.warehouse_category, p.property_type, p.availability, p.verification_tier, p.last_confirmed,
            (SELECT file_path FROM property_images pi WHERE pi.property_id = p.id ORDER BY pi.is_primary DESC, pi.created_at ASC LIMIT 1) AS primary_image
     FROM saved_properties sp
     JOIN properties p ON p.id = sp.property_id
     WHERE sp.user_id = ? AND p.archived_at IS NULL AND p.approval_status = 'Approved'
     ORDER BY sp.created_at DESC`,
    req.user!.id,
  )
  res.json({ saved: rows })
})

customerRouter.post('/saved/:propertyId', (req: AuthedRequest, res) => {
  const propertyId = sanitizeText(req.params.propertyId, 30)
  const prop = queryOne<{ id: string }>(
    `SELECT id FROM properties WHERE id = ? AND archived_at IS NULL AND approval_status = 'Approved' AND verification_tier IN ('T3','T4','T5')`,
    propertyId,
  )
  if (!prop) {
    res.status(404).json({ error: 'Property not found or not publicly available.' })
    return
  }
  const existing = queryOne<{ id: string }>('SELECT id FROM saved_properties WHERE user_id = ? AND property_id = ?', req.user!.id, propertyId)
  if (!existing) {
    const ids = queryAll<{ id: string }>('SELECT id FROM saved_properties').map((r) => r.id)
    const id = nextCode('SAV', ids, 1, 3)
    execute('INSERT INTO saved_properties (id, user_id, property_id, created_at) VALUES (?, ?, ?, ?)', id, req.user!.id, propertyId, nowIso())
    logActivity({
      actorUserId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'PROPERTY_SAVED',
      entityType: 'property',
      entityId: propertyId,
    })
  }
  res.json({ saved: true })
})

customerRouter.delete('/saved/:propertyId', (req: AuthedRequest, res) => {
  const propertyId = sanitizeText(req.params.propertyId, 30)
  execute('DELETE FROM saved_properties WHERE user_id = ? AND property_id = ?', req.user!.id, propertyId)
  res.json({ saved: false })
})

customerRouter.get('/visits', (req: AuthedRequest, res) => {
  const visits = queryAll(
    `SELECT sv.*, p.name AS property_name, p.cluster, p.micro_market, p.city, p.area, p.rent,
            u.name AS assigned_team_name
     FROM site_visits sv
     JOIN properties p ON p.id = sv.property_id
     LEFT JOIN users u ON u.id = sv.assigned_team_id
     WHERE sv.customer_user_id = ?
     ORDER BY sv.scheduled_date ASC, sv.created_at DESC`,
    req.user!.id,
  )
  res.json({ visits })
})

customerRouter.post('/visits', (req: AuthedRequest, res) => {
  const propertyId = sanitizeText(req.body?.propertyId, 30)
  const enquiryId = sanitizeText(req.body?.enquiryId, 30) || null
  const scheduledDate = sanitizeText(req.body?.scheduledDate, 30)
  const scheduledTime = sanitizeText(req.body?.scheduledTime, 20) || '11:00'
  const visitorName = sanitizeText(req.body?.visitorName, 120) || req.user!.name
  const visitorPhone = sanitizeText(req.body?.visitorPhone, 30) || req.user!.phone
  const notes = sanitizeText(req.body?.notes, 500)

  if (!propertyId || !scheduledDate || !visitorName) {
    res.status(400).json({ error: 'Property, visit date, and visitor name are required.' })
    return
  }

  const prop = queryOne<{ id: string; name: string; owner_id: string | null }>(
    `SELECT id, name, owner_id FROM properties WHERE id = ? AND archived_at IS NULL AND approval_status = 'Approved'`,
    propertyId,
  )
  if (!prop) {
    res.status(404).json({ error: 'Property not found.' })
    return
  }

  const ids = queryAll<{ id: string }>('SELECT id FROM site_visits').map((r) => r.id)
  const id = nextCode('VIS', ids, 1, 3)
  const now = nowIso()

  execute(
    `INSERT INTO site_visits (id, enquiry_id, property_id, customer_user_id, scheduled_date, scheduled_time, visitor_name, visitor_phone, status, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Requested', ?, ?, ?)`,
    id, enquiryId, propertyId, req.user!.id, scheduledDate, scheduledTime, visitorName, visitorPhone, notes, now, now,
  )

  if (enquiryId) {
    execute(`UPDATE enquiries SET status = 'Site Visit Scheduled', updated_at = ? WHERE id = ? AND user_id = ?`, now, enquiryId, req.user!.id)
  }

  createNotification({
    targetRole: 'admin',
    type: 'visit',
    title: `Site Visit Requested: ${prop.id}`,
    message: `${visitorName} requested a site visit for ${prop.name} on ${scheduledDate} at ${scheduledTime}.`,
    linkPath: '/admin/enquiries',
  })

  if (prop.owner_id) {
    const owner = queryOne<{ user_id: string | null }>('SELECT user_id FROM owners WHERE id = ?', prop.owner_id)
    if (owner?.user_id) {
      createNotification({
        userId: owner.user_id,
        targetRole: 'owner',
        type: 'visit',
        title: `New Site Visit Request (${prop.id})`,
        message: `A verified customer requested a visit to ${prop.name} on ${scheduledDate}. GetGodowns ops will coordinate access.`,
        linkPath: '/owner/visits',
      })
    }
  }

  logActivity({
    actorUserId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'SITE_VISIT_REQUESTED',
    entityType: 'site_visit',
    entityId: id,
    details: `${prop.id} on ${scheduledDate} ${scheduledTime}`,
  })

  res.status(201).json({ visit: queryOne('SELECT * FROM site_visits WHERE id = ?', id) })
})

customerRouter.patch('/visits/:id/cancel', (req: AuthedRequest, res) => {
  const id = sanitizeText(req.params.id, 30)
  const visit = queryOne<{ id: string; customer_user_id: string }>('SELECT id, customer_user_id FROM site_visits WHERE id = ?', id)
  if (!visit) {
    res.status(404).json({ error: 'Site visit not found.' })
    return
  }
  if (req.user!.role !== 'admin' && visit.customer_user_id !== req.user!.id) {
    res.status(403).json({ error: 'Forbidden.' })
    return
  }
  execute(`UPDATE site_visits SET status = 'Cancelled', updated_at = ? WHERE id = ?`, nowIso(), id)
  res.json({ ok: true })
})
