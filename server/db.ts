import path from 'node:path'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { ensureDirs } from './utils'

ensureDirs()

const dbPath = process.env.DB_PATH || path.resolve(process.cwd(), 'storage', 'getgodowns.db')
export const db = new DatabaseSync(dbPath)

db.exec('PRAGMA journal_mode = WAL;')
db.exec('PRAGMA foreign_keys = ON;')

export function queryAll<T = Record<string, unknown>>(sql: string, ...params: SQLInputValue[]): T[] {
  return db.prepare(sql).all(...params) as T[]
}

export function queryOne<T = Record<string, unknown>>(sql: string, ...params: SQLInputValue[]): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined
}

export function execute(sql: string, ...params: SQLInputValue[]) {
  return db.prepare(sql).run(...params)
}

export function runTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      company TEXT DEFAULT '',
      role TEXT NOT NULL CHECK(role IN ('admin', 'team', 'owner', 'customer')),
      permissions_json TEXT NOT NULL DEFAULT '{}',
      email_verified INTEGER NOT NULL DEFAULT 0,
      email_verify_token TEXT,
      reset_token TEXT,
      reset_token_expires TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS owners (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      company TEXT DEFAULT '',
      email TEXT NOT NULL,
      phone TEXT DEFAULT '',
      city TEXT DEFAULT 'Bhiwandi',
      status TEXT NOT NULL DEFAULT 'Invited' CHECK(status IN ('Active', 'Inactive', 'Invited', 'Pending Verification')),
      notes TEXT DEFAULT '',
      follow_up_date TEXT DEFAULT '',
      last_follow_up TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS owner_invitations (
      id TEXT PRIMARY KEY,
      owner_id TEXT REFERENCES owners(id) ON DELETE CASCADE,
      owner_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT DEFAULT '',
      company TEXT DEFAULT '',
      message TEXT DEFAULT '',
      token TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Accepted', 'Expired', 'Revoked')),
      delivery_status TEXT NOT NULL DEFAULT 'Link generated (email not configured)',
      invited_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      expires_at TEXT NOT NULL,
      accepted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      company TEXT DEFAULT '',
      email TEXT NOT NULL,
      phone TEXT DEFAULT '',
      city TEXT DEFAULT '',
      assigned_team_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS properties (
      id TEXT PRIMARY KEY,
      owner_id TEXT REFERENCES owners(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      owner_name TEXT NOT NULL DEFAULT '',
      company_name TEXT NOT NULL DEFAULT '',
      contact_number TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT 'Bhiwandi',
      state TEXT NOT NULL DEFAULT 'Maharashtra',
      pin_code TEXT NOT NULL DEFAULT '',
      cluster TEXT NOT NULL DEFAULT 'Mankoli',
      micro_market TEXT NOT NULL DEFAULT '',
      maps_location TEXT NOT NULL DEFAULT '',
      total_land_area REAL NOT NULL DEFAULT 0,
      built_up_area REAL NOT NULL DEFAULT 0,
      area REAL NOT NULL DEFAULT 0,
      clear_height TEXT NOT NULL DEFAULT 'To verify',
      clear_height_ft REAL NOT NULL DEFAULT 0,
      flooring_type TEXT NOT NULL DEFAULT 'RCC / Tremix',
      loading_docks INTEGER NOT NULL DEFAULT 0,
      dock_label TEXT NOT NULL DEFAULT 'To verify',
      power_availability TEXT NOT NULL DEFAULT 'To verify',
      fire_safety TEXT NOT NULL DEFAULT 'To verify',
      parking_facilities TEXT NOT NULL DEFAULT 'Truck apron available',
      warehouse_category TEXT NOT NULL DEFAULT 'Grade A',
      property_type TEXT NOT NULL DEFAULT 'PEB Shed',
      rent REAL NOT NULL DEFAULT 0,
      expected_deposit TEXT NOT NULL DEFAULT '6 months rent',
      maintenance_charges TEXT NOT NULL DEFAULT 'Included / As actual',
      lock_in_period TEXT NOT NULL DEFAULT '12 months',
      lease_duration TEXT NOT NULL DEFAULT '36 months',
      availability_date TEXT NOT NULL DEFAULT 'Immediate',
      pricing_type TEXT NOT NULL DEFAULT 'Negotiable' CHECK(pricing_type IN ('Negotiable', 'Fixed')),
      availability TEXT NOT NULL DEFAULT 'Available' CHECK(availability IN ('Available', 'Hold', 'Leased')),
      approval_status TEXT NOT NULL DEFAULT 'Pending Verification' CHECK(approval_status IN ('Pending Verification', 'Approved', 'Rejected', 'Archived')),
      rejection_reason TEXT NOT NULL DEFAULT '',
      verification_tier TEXT NOT NULL DEFAULT 'T0' CHECK(verification_tier IN ('T0', 'T1', 'T2', 'T3', 'T4', 'T5')),
      tier_label TEXT NOT NULL DEFAULT 'Tier 1' CHECK(tier_label IN ('Tier 1', 'Tier 2', 'Tier 3')),
      owner_consent_status TEXT NOT NULL DEFAULT 'Consent pending' CHECK(owner_consent_status IN ('Consent signed', 'Consent pending', 'No response')),
      last_confirmed TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      public_summary TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'Owner submission',
      is_featured INTEGER NOT NULL DEFAULT 0,
      archived_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS property_images (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      file_path TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      is_primary INTEGER NOT NULL DEFAULT 0,
      uploaded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS property_documents (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      doc_type TEXT NOT NULL CHECK(doc_type IN ('layout', 'ownership', 'fire_noc', 'verification_evidence', 'other')),
      file_path TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      is_private INTEGER NOT NULL DEFAULT 1,
      uploaded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS verification_records (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL UNIQUE REFERENCES properties(id) ON DELETE CASCADE,
      assigned_to_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      current_tier TEXT NOT NULL DEFAULT 'T0' CHECK(current_tier IN ('T0', 'T1', 'T2', 'T3', 'T4', 'T5')),
      info_verified INTEGER NOT NULL DEFAULT 0,
      owner_identity_verified INTEGER NOT NULL DEFAULT 0,
      documents_reviewed INTEGER NOT NULL DEFAULT 0,
      physical_inspection_done INTEGER NOT NULL DEFAULT 0,
      photos_verified INTEGER NOT NULL DEFAULT 0,
      availability_confirmed INTEGER NOT NULL DEFAULT 0,
      commercial_terms_confirmed INTEGER NOT NULL DEFAULT 0,
      verification_date TEXT DEFAULT '',
      internal_notes TEXT DEFAULT '',
      due_date TEXT DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('High', 'Medium', 'Low')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS verification_history (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      verification_id TEXT NOT NULL REFERENCES verification_records(id) ON DELETE CASCADE,
      stage TEXT NOT NULL,
      from_tier TEXT NOT NULL,
      to_tier TEXT NOT NULL,
      status TEXT NOT NULL,
      notes TEXT DEFAULT '',
      evidence_doc_id TEXT REFERENCES property_documents(id) ON DELETE SET NULL,
      actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT NOT NULL DEFAULT 'System',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id TEXT PRIMARY KEY,
      customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      company_name TEXT NOT NULL,
      contact_person TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      required_location TEXT NOT NULL DEFAULT '',
      preferred_micro_market TEXT NOT NULL DEFAULT '',
      required_area REAL NOT NULL DEFAULT 0,
      min_area REAL NOT NULL DEFAULT 0,
      max_area REAL NOT NULL DEFAULT 0,
      warehouse_type TEXT NOT NULL DEFAULT 'Any',
      storage_requirements TEXT NOT NULL DEFAULT '',
      required_clear_height TEXT NOT NULL DEFAULT '',
      dock_requirements TEXT NOT NULL DEFAULT '',
      budget_rent REAL NOT NULL DEFAULT 0,
      expected_possession_date TEXT NOT NULL DEFAULT '',
      additional_requirements TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'New' CHECK(status IN ('New', 'Under Review', 'Matching', 'Shortlisted', 'Site Visit Scheduled', 'Negotiation', 'Converted', 'Closed', 'Cancelled')),
      assigned_team_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      internal_notes TEXT NOT NULL DEFAULT '',
      follow_up_date TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_properties (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, property_id)
    );

    CREATE TABLE IF NOT EXISTS property_matches (
      id TEXT PRIMARY KEY,
      enquiry_id TEXT NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
      property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      match_score INTEGER NOT NULL DEFAULT 0,
      match_reasons_json TEXT NOT NULL DEFAULT '[]',
      shortlisted INTEGER NOT NULL DEFAULT 0,
      added_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      UNIQUE(enquiry_id, property_id)
    );

    CREATE TABLE IF NOT EXISTS site_visits (
      id TEXT PRIMARY KEY,
      enquiry_id TEXT REFERENCES enquiries(id) ON DELETE SET NULL,
      property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      customer_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      scheduled_date TEXT NOT NULL,
      scheduled_time TEXT NOT NULL DEFAULT '11:00',
      visitor_name TEXT NOT NULL,
      visitor_phone TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Requested' CHECK(status IN ('Requested', 'Scheduled', 'Completed', 'Cancelled')),
      notes TEXT NOT NULL DEFAULT '',
      assigned_team_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deals (
      id TEXT PRIMARY KEY,
      enquiry_id TEXT REFERENCES enquiries(id) ON DELETE SET NULL,
      customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
      owner_id TEXT REFERENCES owners(id) ON DELETE SET NULL,
      property_id TEXT REFERENCES properties(id) ON DELETE SET NULL,
      company_name TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'New Lead' CHECK(stage IN ('New Lead', 'Requirement Confirmed', 'Property Matched', 'Site Visit', 'Negotiation', 'Deal Won', 'Deal Lost')),
      expected_rent REAL NOT NULL DEFAULT 0,
      brokerage_type TEXT NOT NULL DEFAULT 'One Month Rent' CHECK(brokerage_type IN ('Percentage', 'Fixed', 'One Month Rent')),
      brokerage_rate REAL NOT NULL DEFAULT 8.33,
      expected_brokerage REAL NOT NULL DEFAULT 0,
      actual_brokerage REAL NOT NULL DEFAULT 0,
      follow_up_date TEXT NOT NULL DEFAULT '',
      next_action TEXT NOT NULL DEFAULT '',
      assigned_team_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS brokerage_records (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      property_id TEXT REFERENCES properties(id) ON DELETE SET NULL,
      amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Invoiced', 'Collected')),
      recorded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      notes TEXT NOT NULL DEFAULT '',
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      target_role TEXT,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link_path TEXT NOT NULL DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      company TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'New' CHECK(status IN ('New', 'Reviewed')),
      created_at TEXT NOT NULL
    );
  `)
}
