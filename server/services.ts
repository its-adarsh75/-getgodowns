import { execute, queryAll, queryOne } from './db'
import { nextCode, nowIso } from './utils'

export function createNotification(opts: {
  userId?: string | null
  targetRole?: 'admin' | 'team' | 'owner' | 'customer' | null
  type: string
  title: string
  message: string
  linkPath?: string
}) {
  const existing = queryAll<{ id: string }>('SELECT id FROM notifications')
  const id = nextCode('NTF', existing.map((r) => r.id), 1, 4)
  execute(
    `INSERT INTO notifications (id, user_id, target_role, type, title, message, link_path, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    id,
    opts.userId ?? null,
    opts.targetRole ?? null,
    opts.type,
    opts.title,
    opts.message,
    opts.linkPath ?? '',
    nowIso(),
  )
  return id
}

export function logActivity(opts: {
  actorUserId?: string | null
  actorName: string
  actorRole: string
  action: string
  entityType: string
  entityId: string
  details?: string
}) {
  const existing = queryAll<{ id: string }>('SELECT id FROM activity_logs')
  const id = nextCode('LOG', existing.map((r) => r.id), 1, 5)
  execute(
    `INSERT INTO activity_logs (id, actor_user_id, actor_name, actor_role, action, entity_type, entity_id, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    opts.actorUserId ?? null,
    opts.actorName,
    opts.actorRole,
    opts.action,
    opts.entityType,
    opts.entityId,
    opts.details ?? '',
    nowIso(),
  )
  return id
}

type EnquiryRow = {
  id: string
  required_location: string
  preferred_micro_market: string
  required_area: number
  min_area: number
  max_area: number
  warehouse_type: string
  required_clear_height: string
  dock_requirements: string
  budget_rent: number
}

type PropertyRow = {
  id: string
  name: string
  city: string
  cluster: string
  micro_market: string
  area: number
  rent: number
  clear_height_ft: number
  loading_docks: number
  property_type: string
  warehouse_category: string
  availability: string
  approval_status: string
  verification_tier: string
  owner_consent_status: string
  archived_at: string | null
}

export function computeMatchesForEnquiry(enquiryId: string, actorUserId?: string | null) {
  const enquiry = queryOne<EnquiryRow>('SELECT * FROM enquiries WHERE id = ?', enquiryId)
  if (!enquiry) return []

  const candidates = queryAll<PropertyRow>(
    `SELECT * FROM properties
     WHERE archived_at IS NULL
       AND approval_status = 'Approved'
       AND verification_tier IN ('T3', 'T4', 'T5')
       AND owner_consent_status = 'Consent signed'
       AND availability = 'Available'`,
  )

  const targetMin = enquiry.min_area || (enquiry.required_area ? enquiry.required_area * 0.7 : 0)
  const targetMax = enquiry.max_area || (enquiry.required_area ? enquiry.required_area * 1.5 : 1e9)
  const locNeedle = `${enquiry.required_location} ${enquiry.preferred_micro_market}`.toLowerCase().trim()
  const reqHeight = parseFloat(enquiry.required_clear_height) || 0
  const reqDocks = parseInt(enquiry.dock_requirements, 10) || 0

  const scored = candidates.map((p) => {
    let score = 40 // base verified + available
    const reasons: string[] = [`${p.verification_tier} verified & owner-consented`]

    if (!locNeedle || locNeedle.includes(p.city.toLowerCase()) || locNeedle.includes(p.cluster.toLowerCase()) || p.micro_market.toLowerCase().includes(locNeedle.split(' ')[0] || '')) {
      score += 20
      reasons.push(`Location match: ${p.micro_market || p.cluster}`)
    }
    if (p.area >= targetMin && p.area <= targetMax) {
      score += 20
      reasons.push(`Area fit: ${p.area.toLocaleString('en-IN')} sq ft`)
    } else if (enquiry.required_area > 0 && Math.abs(p.area - enquiry.required_area) / enquiry.required_area <= 0.4) {
      score += 10
      reasons.push(`Close area: ${p.area.toLocaleString('en-IN')} sq ft`)
    }
    if (!enquiry.budget_rent || p.rent <= enquiry.budget_rent) {
      score += 10
      reasons.push(`Within budget (₹${p.rent}/sq ft)`)
    }
    if (!reqHeight || p.clear_height_ft >= reqHeight) {
      score += 5
      if (p.clear_height_ft > 0) reasons.push(`Clear height ${p.clear_height_ft} ft`)
    }
    if (!reqDocks || p.loading_docks >= reqDocks) {
      score += 5
      if (p.loading_docks > 0) reasons.push(`${p.loading_docks} loading docks`)
    }

    return { property: p, score: Math.min(100, score), reasons }
  })

  scored.sort((a, b) => b.score - a.score)

  const existingMatches = queryAll<{ id: string; property_id: string; shortlisted: number }>(
    'SELECT id, property_id, shortlisted FROM property_matches WHERE enquiry_id = ?',
    enquiryId,
  )
  const byProp = new Map(existingMatches.map((m) => [m.property_id, m]))
  const allMatchIds = queryAll<{ id: string }>('SELECT id FROM property_matches').map((r) => r.id)

  for (const item of scored) {
    const existing = byProp.get(item.property.id)
    if (existing) {
      execute(
        'UPDATE property_matches SET match_score = ?, match_reasons_json = ? WHERE id = ?',
        item.score,
        JSON.stringify(item.reasons),
        existing.id,
      )
    } else if (item.score >= 55) {
      const id = nextCode('MCH', allMatchIds, 1, 4)
      allMatchIds.push(id)
      execute(
        `INSERT INTO property_matches (id, enquiry_id, property_id, match_score, match_reasons_json, shortlisted, added_by, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
        id,
        enquiryId,
        item.property.id,
        item.score,
        JSON.stringify(item.reasons),
        actorUserId ?? null,
        nowIso(),
      )
    }
  }

  return queryAll(
    `SELECT pm.*, p.name, p.cluster, p.micro_market, p.city, p.area, p.rent, p.clear_height, p.dock_label,
            p.verification_tier, p.availability, p.property_type, p.warehouse_category,
            (SELECT file_path FROM property_images pi WHERE pi.property_id = p.id ORDER BY pi.is_primary DESC, pi.created_at ASC LIMIT 1) AS primary_image
     FROM property_matches pm
     JOIN properties p ON p.id = pm.property_id
     WHERE pm.enquiry_id = ?
     ORDER BY pm.shortlisted DESC, pm.match_score DESC`,
    enquiryId,
  )
}
