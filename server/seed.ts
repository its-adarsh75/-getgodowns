import bcrypt from 'bcryptjs'
import { execute, queryOne } from './db'
import { formatShortDate, nowIso, tierToLegacyLabel } from './utils'

export function seedIfEmpty() {
  const existing = queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM users')
  if (existing && existing.cnt > 0) return

  const now = nowIso()
  const adminPass = bcrypt.hashSync('Admin@123', 10)
  const teamPass = bcrypt.hashSync('Team@123', 10)
  const ownerPass = bcrypt.hashSync('Owner@123', 10)
  const customerPass = bcrypt.hashSync('Customer@123', 10)

  const allTeamPerms = JSON.stringify({
    can_verify: true,
    can_manage_properties: true,
    can_manage_enquiries: true,
    can_manage_deals: true,
    can_manage_owners: true,
  })
  const verifierPerms = JSON.stringify({
    can_verify: true,
    can_manage_properties: true,
    can_manage_enquiries: true,
    can_manage_deals: false,
    can_manage_owners: false,
  })

  // 1. Users
  execute(
    `INSERT INTO users (id, email, password_hash, name, phone, company, role, permissions_json, email_verified, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`,
    'USR-001', 'admin@getgodowns.in', adminPass, 'Adarsh Tiwari', '+91 98200 10001', 'GetGodowns', 'admin', allTeamPerms, now, now,
  )
  execute(
    `INSERT INTO users (id, email, password_hash, name, phone, company, role, permissions_json, email_verified, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`,
    'USR-002', 'team@getgodowns.in', teamPass, 'A. Jadhav', '+91 98200 10002', 'GetGodowns Field Ops', 'team', verifierPerms, now, now,
  )
  execute(
    `INSERT INTO users (id, email, password_hash, name, phone, company, role, permissions_json, email_verified, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`,
    'USR-003', 'owner@getgodowns.in', ownerPass, 'Ramesh Kulkarni', '+91 98210 22176', 'Saptarshi Infra LLP', 'owner', '{}', now, now,
  )
  execute(
    `INSERT INTO users (id, email, password_hash, name, phone, company, role, permissions_json, email_verified, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`,
    'USR-004', 'customer@getgodowns.in', customerPass, 'Neha Mehta', '+91 98190 44510', 'D2C Naturals Pvt Ltd', 'customer', '{}', now, now,
  )

  // 2. Owners
  const owners = [
    ['OWN-001', 'USR-003', 'Ramesh Kulkarni', 'Saptarshi Infra LLP', 'owner@getgodowns.in', '+91 98210 22176', 'Bhiwandi', 'Active', 'Primary contact for Saptarshi Logistics Park. Open to 36-month term.'],
    ['OWN-002', null, 'P. Shah', 'Vardhman Warehousing', 'p.shah@vardhmaninfra.in', '+91 90290 19012', 'Bhiwandi', 'Pending Verification', 'Fire approval and sanctioned plan requested.'],
    ['OWN-003', null, 'S. Mhatre', 'Dhamankar Logistics', 's.mhatre@dhamankar.in', '+91 88790 54421', 'Bhiwandi', 'Active', 'Written listing mandate received for Unit 4.'],
    ['OWN-004', null, 'M. Bhosale', 'Anjur Freight Estates', 'm.bhosale@anjurestates.in', '+91 93210 33687', 'Bhiwandi', 'Active', 'Roof repair underway; reconfirm availability before site visit.'],
    ['OWN-005', null, 'N. Bhoir', 'Sonale Industrial Co.', 'n.bhoir@sonaleindustrial.in', '+91 86550 75504', 'Bhiwandi', 'Invited', 'Collector visit done; waiting on fire NOC upload.'],
    ['OWN-006', null, 'R. More', 'Temghar Commerce LLP', 'r.more@temgharcommerce.in', '+91 99200 60820', 'Bhiwandi', 'Active', 'Mandate signed; refresh availability confirmation.'],
  ] as const
  for (const o of owners) {
    execute(
      `INSERT INTO owners (id, user_id, name, company, email, phone, city, status, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      o[0], o[1], o[2], o[3], o[4], o[5], o[6], o[7], o[8], now, now,
    )
  }

  // Seed one pending invitation for OWN-005
  const invExpiry = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString()
  execute(
    `INSERT INTO owner_invitations (id, owner_id, owner_name, email, phone, company, message, token, status, delivery_status, invited_by, expires_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', 'Link generated (email not configured)', 'USR-001', ?, ?, ?)`,
    'INV-001', 'OWN-005', 'N. Bhoir', 'n.bhoir@sonaleindustrial.in', '+91 86550 75504', 'Sonale Industrial Co.',
    'Please complete your GetGodowns owner workspace registration to manage GG-036.',
    'gg-demo-invite-sonale-005', invExpiry, now, now,
  )

  // 3. Customers
  execute(
    `INSERT INTO customers (id, user_id, name, company, email, phone, city, assigned_team_id, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    'CUST-001', 'USR-004', 'Neha Mehta', 'D2C Naturals Pvt Ltd', 'customer@getgodowns.in', '+91 98190 44510', 'Mumbai / Bhiwandi', 'USR-001',
    'Fast-growing D2C personal care brand needing Grade-A fulfillment hub in Mankoli.', now, now,
  )
  execute(
    `INSERT INTO customers (id, user_id, name, company, email, phone, city, assigned_team_id, notes, created_at, updated_at)
     VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    'CUST-002', 'Vikram Rao', 'Northstar Distribution', 'vikram@northstardist.in', '+91 98201 77812', 'Bhiwandi', 'USR-001',
    '40,000+ sq ft regional distribution requirement.', now, now,
  )
  execute(
    `INSERT INTO customers (id, user_id, name, company, email, phone, city, assigned_team_id, notes, created_at, updated_at)
     VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    'CUST-003', 'Karan Shah', 'Loop 3PL', 'karan@loop3pl.in', '+91 97690 31120', 'Bhiwandi', 'USR-002',
    '3PL operator seeking multi-dock facility near highway.', now, now,
  )

  // 4. Properties (preserving all 8 original GetGodowns sample records + full relational specs)
  const props = [
    {
      id: 'GG-024', ownerId: 'OWN-001', name: 'Saptarshi Logistics Park', ownerName: 'Ramesh Kulkarni', companyName: 'Saptarshi Infra LLP',
      contactNumber: '+91 98210 22176', contactEmail: 'owner@getgodowns.in', address: 'Plot 14, Mankoli Naka, Mumbai-Nashik Highway',
      city: 'Bhiwandi', state: 'Maharashtra', pinCode: '421302', cluster: 'Mankoli', microMarket: 'Mankoli · Bhiwandi',
      mapsLocation: '19.2798, 73.0352', totalLandArea: 85000, builtUpArea: 56000, area: 53445, clearHeight: '45 ft clear', clearHeightFt: 45,
      flooringType: 'FM2 Laser Screed Tremix', loadingDocks: 12, dockLabel: '12 dock doors', powerAvailability: '250 kVA + DG Backup',
      fireSafety: 'NOC on file (Sprinklers + Hydrant)', parkingFacilities: '18 container truck bays', warehouseCategory: 'Grade A',
      propertyType: 'Logistics Park', rent: 16, expectedDeposit: '6 months rent', maintenanceCharges: '₹1.25 / sq ft',
      lockInPeriod: '12 months', leaseDuration: '36 months', availabilityDate: 'Immediate', pricingType: 'Negotiable',
      availability: 'Available', approvalStatus: 'Approved', verificationTier: 'T5', ownerConsentStatus: 'Consent signed',
      lastConfirmed: '2026-12-11T10:00:00.000Z', source: 'Site visit + owner docs', isFeatured: 1,
      notes: 'Strong fit for e-commerce or D2C overflow. Owner is open to a 36-month term with a 5% annual escalation.',
      publicSummary: 'High-bay Grade-A logistics facility on Mankoli corridor with 12 hydraulic dock levelers, FM2 flooring, and verified Fire NOC.',
      image: '/assets/warehouses/warehouse-1.jpg',
    },
    {
      id: 'GG-031', ownerId: 'OWN-002', name: 'Vardhman Industrial Shed', ownerName: 'P. Shah', companyName: 'Vardhman Warehousing',
      contactNumber: '+91 90290 19012', contactEmail: 'p.shah@vardhmaninfra.in', address: 'Survey 42, Vadpe Bypass Road',
      city: 'Bhiwandi', state: 'Maharashtra', pinCode: '421302', cluster: 'Vadpe', microMarket: 'Vadpe · Mumbai–Nashik Hwy',
      mapsLocation: '19.3081, 73.0764', totalLandArea: 36000, builtUpArea: 26500, area: 25000, clearHeight: '32 ft clear', clearHeightFt: 32,
      flooringType: 'Heavy-duty Tremix', loadingDocks: 4, dockLabel: '4 dock doors', powerAvailability: '100 kVA',
      fireSafety: 'To verify', parkingFacilities: '6 truck bays', warehouseCategory: 'Grade B+',
      propertyType: 'PEB Shed', rent: 22, expectedDeposit: '6 months rent', maintenanceCharges: 'Included',
      lockInPeriod: '12 months', leaseDuration: '36 months', availabilityDate: 'Immediate', pricingType: 'Negotiable',
      availability: 'Available', approvalStatus: 'Pending Verification', verificationTier: 'T2', ownerConsentStatus: 'Consent pending',
      lastConfirmed: '2026-12-06T10:00:00.000Z', source: 'Owner call + document scan', isFeatured: 0,
      notes: 'Ask is within the planning range, but approvals and exact usable area are still open questions.',
      publicSummary: 'Well-connected PEB shed along Mumbai–Nashik Highway with 4 loading bays.',
      image: '/assets/warehouses/warehouse-2.jpg',
    },
    {
      id: 'GG-017', ownerId: 'OWN-003', name: 'Dhamankar Naka Unit 4', ownerName: 'S. Mhatre', companyName: 'Dhamankar Logistics',
      contactNumber: '+91 88790 54421', contactEmail: 's.mhatre@dhamankar.in', address: 'Gala 4, Dhamankar Naka Industrial Belt',
      city: 'Bhiwandi', state: 'Maharashtra', pinCode: '421302', cluster: 'Dhamankar Naka', microMarket: 'Dhamankar Naka · Bhiwandi',
      mapsLocation: '19.2932, 73.0581', totalLandArea: 28000, builtUpArea: 21000, area: 20000, clearHeight: '28 ft clear', clearHeightFt: 28,
      flooringType: 'Industrial RCC', loadingDocks: 6, dockLabel: '6 dock doors', powerAvailability: '125 kVA',
      fireSafety: 'Certificate scanned', parkingFacilities: '8 truck bays', warehouseCategory: 'Grade B+',
      propertyType: 'RCC + PEB Hybrid', rent: 20, expectedDeposit: '5 months rent', maintenanceCharges: '₹0.80 / sq ft',
      lockInPeriod: '12 months', leaseDuration: '24 months', availabilityDate: 'Immediate', pricingType: 'Negotiable',
      availability: 'Available', approvalStatus: 'Approved', verificationTier: 'T4', ownerConsentStatus: 'Consent signed',
      lastConfirmed: '2026-12-04T10:00:00.000Z', source: 'Collector visit + owner docs', isFeatured: 1,
      notes: 'Good base-case economics for the first brokerage test. Access road should be checked with a 32-foot truck.',
      publicSummary: 'Mid-size urban distribution unit in Dhamankar Naka with 6 dock doors and verified access.',
      image: '/assets/warehouses/warehouse-3.jpg',
    },
    {
      id: 'GG-042', ownerId: 'OWN-004', name: 'Anjur East Freight Court', ownerName: 'M. Bhosale', companyName: 'Anjur Freight Estates',
      contactNumber: '+91 93210 33687', contactEmail: 'm.bhosale@anjurestates.in', address: 'Block B, Anjurphata Freight Corridor',
      city: 'Bhiwandi', state: 'Maharashtra', pinCode: '421302', cluster: 'Anjurphata', microMarket: 'Anjurphata · Bhiwandi',
      mapsLocation: '19.2681, 73.0399', totalLandArea: 52000, builtUpArea: 36000, area: 34500, clearHeight: '40 ft clear', clearHeightFt: 40,
      flooringType: 'Tremix VDF', loadingDocks: 8, dockLabel: '8 dock doors', powerAvailability: '200 kVA',
      fireSafety: 'NOC on file', parkingFacilities: '12 truck bays', warehouseCategory: 'Grade A',
      propertyType: 'Logistics Park', rent: 19, expectedDeposit: '6 months rent', maintenanceCharges: '₹1.00 / sq ft',
      lockInPeriod: '18 months', leaseDuration: '36 months', availabilityDate: '01 Jan 2027', pricingType: 'Negotiable',
      availability: 'Hold', approvalStatus: 'Approved', verificationTier: 'T4', ownerConsentStatus: 'Consent signed',
      lastConfirmed: '2026-11-28T10:00:00.000Z', source: 'Site visit + registered docs', isFeatured: 0,
      notes: 'Temporarily on hold while owner finishes a roof repair. Reconfirm before proposing to a tenant.',
      publicSummary: '40 ft clear Grade-A freight facility near Anjurphata with 8 dock doors and Fire NOC.',
      image: '/assets/warehouses/warehouse-1.jpg',
    },
    {
      id: 'GG-008', ownerId: null, name: 'Kalyan Junction Flex Space', ownerName: 'Unverified Listing', companyName: 'Unknown',
      contactNumber: '', contactEmail: '', address: 'Kalyan-Bhiwandi Fringe Road',
      city: 'Bhiwandi', state: 'Maharashtra', pinCode: '421305', cluster: 'Kalyan', microMarket: 'Kalyan · Bhiwandi fringe',
      mapsLocation: '19.2512, 73.1120', totalLandArea: 22000, builtUpArea: 18500, area: 18000, clearHeight: '24 ft clear', clearHeightFt: 24,
      flooringType: 'Standard RCC', loadingDocks: 2, dockLabel: '2 dock doors', powerAvailability: '60 kVA',
      fireSafety: 'Unknown', parkingFacilities: '4 bays', warehouseCategory: 'Grade B',
      propertyType: 'Industrial Gala', rent: 15, expectedDeposit: '6 months rent', maintenanceCharges: 'As actual',
      lockInPeriod: '12 months', leaseDuration: '24 months', availabilityDate: 'Immediate', pricingType: 'Fixed',
      availability: 'Available', approvalStatus: 'Pending Verification', verificationTier: 'T1', ownerConsentStatus: 'No response',
      lastConfirmed: '2026-10-24T10:00:00.000Z', source: 'Owner listing', isFeatured: 0,
      notes: 'Retain in the research pool, not in a customer shortlist. Beyond 45-day freshness threshold.',
      publicSummary: 'Flex storage gala near Kalyan junction.',
      image: '/assets/warehouses/warehouse-2.jpg',
    },
    {
      id: 'GG-029', ownerId: 'OWN-001', name: 'Reti Bandar Crossdock', ownerName: 'A. Patil', companyName: 'Reti Bandar Logistics',
      contactNumber: '+91 97690 11150', contactEmail: 'a.patil@retibandar.in', address: 'Sector 2, Reti Bandar Road',
      city: 'Bhiwandi', state: 'Maharashtra', pinCode: '421302', cluster: 'Reti Bandar', microMarket: 'Reti Bandar · Bhiwandi',
      mapsLocation: '19.2865, 73.0475', totalLandArea: 64000, builtUpArea: 44000, area: 42000, clearHeight: '36 ft clear', clearHeightFt: 36,
      flooringType: 'FM2 Tremix', loadingDocks: 10, dockLabel: '10 dock doors', powerAvailability: '180 kVA',
      fireSafety: 'NOC on file', parkingFacilities: '14 bays', warehouseCategory: 'Grade A',
      propertyType: 'Cross-Dock Hub', rent: 25, expectedDeposit: '6 months rent', maintenanceCharges: '₹1.50 / sq ft',
      lockInPeriod: '24 months', leaseDuration: '60 months', availabilityDate: 'Leased till 2028', pricingType: 'Fixed',
      availability: 'Leased', approvalStatus: 'Approved', verificationTier: 'T5', ownerConsentStatus: 'Consent signed',
      lastConfirmed: '2026-12-09T10:00:00.000Z', source: 'Site visit + signed lease', isFeatured: 0,
      notes: 'Keep as a history record to inform rent comparisons and future vacancy tracking.',
      publicSummary: 'Cross-dock distribution center with 10 dock levelers and Fire NOC.',
      image: '/assets/warehouses/warehouse-3.jpg',
    },
    {
      id: 'GG-036', ownerId: 'OWN-005', name: 'Sonale Road Warehouse 2', ownerName: 'N. Bhoir', companyName: 'Sonale Industrial Co.',
      contactNumber: '+91 86550 75504', contactEmail: 'n.bhoir@sonaleindustrial.in', address: 'Plot 8, Sonale Village Logistics Zone',
      city: 'Bhiwandi', state: 'Maharashtra', pinCode: '421302', cluster: 'Sonale', microMarket: 'Sonale · Bhiwandi',
      mapsLocation: '19.2995, 73.0630', totalLandArea: 44000, builtUpArea: 32000, area: 30500, clearHeight: '30 ft clear', clearHeightFt: 30,
      flooringType: 'Tremix', loadingDocks: 5, dockLabel: '5 dock doors', powerAvailability: '120 kVA',
      fireSafety: 'NOC requested', parkingFacilities: '8 truck bays', warehouseCategory: 'Grade A-',
      propertyType: 'PEB Shed', rent: 18, expectedDeposit: '6 months rent', maintenanceCharges: '₹0.90 / sq ft',
      lockInPeriod: '12 months', leaseDuration: '36 months', availabilityDate: 'Immediate', pricingType: 'Negotiable',
      availability: 'Available', approvalStatus: 'Approved', verificationTier: 'T3', ownerConsentStatus: 'Consent signed',
      lastConfirmed: '2026-12-02T10:00:00.000Z', source: 'Collector visit', isFeatured: 1,
      notes: 'Site visited and area reconfirmed; fire NOC final copy being uploaded.',
      publicSummary: '30,500 sq ft PEB warehouse in Sonale with 30 ft clear height and 5 dock doors.',
      image: '/assets/warehouses/warehouse-2.jpg',
    },
    {
      id: 'GG-013', ownerId: 'OWN-006', name: 'Temghar Commerce Park', ownerName: 'R. More', companyName: 'Temghar Commerce LLP',
      contactNumber: '+91 99200 60820', contactEmail: 'r.more@temgharcommerce.in', address: 'Unit 2, Temghar Pipeline Road',
      city: 'Bhiwandi', state: 'Maharashtra', pinCode: '421302', cluster: 'Temghar', microMarket: 'Temghar · Bhiwandi',
      mapsLocation: '19.2764, 73.0715', totalLandArea: 32000, builtUpArea: 23500, area: 22500, clearHeight: '34 ft clear', clearHeightFt: 34,
      flooringType: 'VDF Tremix', loadingDocks: 4, dockLabel: '4 dock doors', powerAvailability: '150 kVA',
      fireSafety: 'Certificate scanned', parkingFacilities: '7 truck bays', warehouseCategory: 'Grade A',
      propertyType: 'Logistics Park', rent: 21, expectedDeposit: '6 months rent', maintenanceCharges: '₹1.00 / sq ft',
      lockInPeriod: '12 months', leaseDuration: '36 months', availabilityDate: 'Immediate', pricingType: 'Negotiable',
      availability: 'Available', approvalStatus: 'Approved', verificationTier: 'T5', ownerConsentStatus: 'Consent signed',
      lastConfirmed: '2026-11-24T10:00:00.000Z', source: 'Owner call + site visit', isFeatured: 1,
      notes: 'Customer-ready Grade-A park in Temghar with clear title and Fire certificate.',
      publicSummary: '22,500 sq ft Grade-A warehouse in Temghar with 34 ft height and 4 loading docks.',
      image: '/assets/warehouses/warehouse-1.jpg',
    },
  ]

  for (let i = 0; i < props.length; i++) {
    const p = props[i]
    execute(
      `INSERT INTO properties (
        id, owner_id, name, owner_name, company_name, contact_number, contact_email,
        address, city, state, pin_code, cluster, micro_market, maps_location,
        total_land_area, built_up_area, area, clear_height, clear_height_ft, flooring_type,
        loading_docks, dock_label, power_availability, fire_safety, parking_facilities,
        warehouse_category, property_type, rent, expected_deposit, maintenance_charges,
        lock_in_period, lease_duration, availability_date, pricing_type, availability,
        approval_status, verification_tier, tier_label, owner_consent_status, last_confirmed,
        notes, public_summary, source, is_featured, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?
      )`,
      p.id, p.ownerId, p.name, p.ownerName, p.companyName, p.contactNumber, p.contactEmail,
      p.address, p.city, p.state, p.pinCode, p.cluster, p.microMarket, p.mapsLocation,
      p.totalLandArea, p.builtUpArea, p.area, p.clearHeight, p.clearHeightFt, p.flooringType,
      p.loadingDocks, p.dockLabel, p.powerAvailability, p.fireSafety, p.parkingFacilities,
      p.warehouseCategory, p.propertyType, p.rent, p.expectedDeposit, p.maintenanceCharges,
      p.lockInPeriod, p.leaseDuration, p.availabilityDate, p.pricingType, p.availability,
      p.approvalStatus, p.verificationTier, tierToLegacyLabel(p.verificationTier), p.ownerConsentStatus, p.lastConfirmed,
      p.notes, p.publicSummary, p.source, p.isFeatured, p.lastConfirmed, now,
    )

    // Primary image
    execute(
      `INSERT INTO property_images (id, property_id, file_path, original_name, mime_type, size_bytes, is_primary, uploaded_by, created_at)
       VALUES (?, ?, ?, ?, 'image/png', 0, 1, 'USR-001', ?)`,
      `IMG-${String(i + 1).padStart(3, '0')}`, p.id, p.image, `${p.id.toLowerCase()}-primary.jpg`, now,
    )

    // Verification record
    const verId = `VER-${String(i + 1).padStart(3, '0')}`
    const tierNum = Number(p.verificationTier.replace('T', ''))
    execute(
      `INSERT INTO verification_records (
        id, property_id, assigned_to_user_id, current_tier,
        info_verified, owner_identity_verified, documents_reviewed,
        physical_inspection_done, photos_verified, availability_confirmed,
        commercial_terms_confirmed, verification_date, internal_notes, due_date, priority, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      verId,
      p.id,
      tierNum < 5 ? 'USR-002' : 'USR-001',
      p.verificationTier,
      tierNum >= 1 ? 1 : 0,
      tierNum >= 2 ? 1 : 0,
      tierNum >= 4 ? 1 : 0,
      tierNum >= 3 ? 1 : 0,
      tierNum >= 3 ? 1 : 0,
      tierNum >= 4 ? 1 : 0,
      tierNum >= 5 ? 1 : 0,
      formatShortDate(p.lastConfirmed),
      p.notes,
      '2026-12-18',
      tierNum <= 2 ? 'High' : 'Medium',
      p.lastConfirmed,
      now,
    )

    // Seed initial verification history entry
    execute(
      `INSERT INTO verification_history (id, property_id, verification_id, stage, from_tier, to_tier, status, notes, actor_user_id, actor_name, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'Completed', ?, 'USR-002', 'A. Jadhav', ?)`,
      `VH-${String(i + 1).padStart(3, '0')}`,
      p.id,
      verId,
      `Verification ${p.verificationTier}`,
      'T0',
      p.verificationTier,
      `Initial verification record at ${p.verificationTier} (${p.source}).`,
      p.lastConfirmed,
    )
  }

  // 5. Enquiries
  execute(
    `INSERT INTO enquiries (
      id, customer_id, user_id, company_name, contact_person, phone, email,
      required_location, preferred_micro_market, required_area, min_area, max_area,
      warehouse_type, storage_requirements, required_clear_height, dock_requirements,
      budget_rent, expected_possession_date, additional_requirements, status,
      assigned_team_id, internal_notes, follow_up_date, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    'ENQ-104', 'CUST-001', 'USR-004', 'D2C Naturals Pvt Ltd', 'Neha Mehta', '+91 98190 44510', 'customer@getgodowns.in',
    'Bhiwandi', 'Mankoli', 22500, 20000, 28000,
    'Logistics Park', 'Ambient FMCG & D2C fulfillment racking', '30 ft', '4 docks',
    22, '2027-01-15', 'Need Fire NOC and 24x7 truck access.', 'Shortlisted',
    'USR-001', 'Strong fit with GG-013 and GG-024 (partial wing).', '2026-12-15', now, now,
  )
  execute(
    `INSERT INTO enquiries (
      id, customer_id, user_id, company_name, contact_person, phone, email,
      required_location, preferred_micro_market, required_area, min_area, max_area,
      warehouse_type, storage_requirements, required_clear_height, dock_requirements,
      budget_rent, expected_possession_date, additional_requirements, status,
      assigned_team_id, internal_notes, follow_up_date, created_at, updated_at
    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    'ENQ-103', 'CUST-002', 'Northstar Distribution', 'Vikram Rao', '+91 98201 77812', 'vikram@northstardist.in',
    'Bhiwandi', 'Anjurphata', 45000, 38000, 55000,
    'Logistics Park', 'Palletized regional distribution', '38 ft', '8 docks',
    24, '2027-02-01', 'Prefer Grade-A park with container parking.', 'Matching',
    'USR-001', 'Shared GG-024 specs; awaiting visit confirmation.', '2026-12-16', now, now,
  )
  execute(
    `INSERT INTO enquiries (
      id, customer_id, user_id, company_name, contact_person, phone, email,
      required_location, preferred_micro_market, required_area, min_area, max_area,
      warehouse_type, storage_requirements, required_clear_height, dock_requirements,
      budget_rent, expected_possession_date, additional_requirements, status,
      assigned_team_id, internal_notes, follow_up_date, created_at, updated_at
    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    'ENQ-101', 'CUST-003', 'Loop 3PL', 'Karan Shah', '+91 97690 31120', 'karan@loop3pl.in',
    'Bhiwandi', 'Dhamankar Naka', 30000, 20000, 35000,
    'PEB Shed', '3PL multi-client fulfillment', '28 ft', '5 docks',
    22, '2027-01-10', 'Needs highway proximity.', 'Site Visit Scheduled',
    'USR-002', 'Site visit scheduled for Sonale & Dhamankar Naka.', '2026-12-14', now, now,
  )

  // Saved property + match + site visit for customer Neha
  execute(
    `INSERT INTO saved_properties (id, user_id, property_id, created_at) VALUES ('SAV-001', 'USR-004', 'GG-024', ?)`,
    now,
  )
  execute(
    `INSERT INTO property_matches (id, enquiry_id, property_id, match_score, match_reasons_json, shortlisted, added_by, created_at)
     VALUES ('MCH-001', 'ENQ-104', 'GG-013', 95, ?, 1, 'USR-001', ?)`,
    JSON.stringify(['T5 verified & owner-consented', 'Area fit: 22,500 sq ft', 'Within budget (₹21/sq ft)', 'Clear height 34 ft']),
    now,
  )
  execute(
    `INSERT INTO property_matches (id, enquiry_id, property_id, match_score, match_reasons_json, shortlisted, added_by, created_at)
     VALUES ('MCH-002', 'ENQ-104', 'GG-017', 88, ?, 1, 'USR-001', ?)`,
    JSON.stringify(['T4 verified & owner-consented', 'Area fit: 20,000 sq ft', 'Within budget (₹20/sq ft)', '6 loading docks']),
    now,
  )
  execute(
    `INSERT INTO site_visits (id, enquiry_id, property_id, customer_user_id, scheduled_date, scheduled_time, visitor_name, visitor_phone, status, notes, assigned_team_id, created_at, updated_at)
     VALUES ('VIS-001', 'ENQ-104', 'GG-013', 'USR-004', '2026-12-16', '11:30', 'Neha Mehta', '+91 98190 44510', 'Scheduled', 'Inspect dock clearance and office mezzanine.', 'USR-002', ?, ?)`,
    now, now,
  )

  // 6. Deals & Brokerage
  execute(
    `INSERT INTO deals (id, enquiry_id, customer_id, owner_id, property_id, company_name, contact_name, stage, expected_rent, brokerage_type, brokerage_rate, expected_brokerage, actual_brokerage, follow_up_date, next_action, assigned_team_id, notes, created_at, updated_at)
     VALUES ('DEAL-041', 'ENQ-104', 'CUST-001', 'OWN-006', 'GG-013', 'D2C Naturals Pvt Ltd', 'Neha Mehta', 'Site Visit', 472500, 'One Month Rent', 100, 472500, 0, '2026-12-16', 'Complete site visit & share LOI draft', 'USR-001', 'Customer prefers 36-month lock-in option.', ?, ?)`,
    now, now,
  )
  execute(
    `INSERT INTO deals (id, enquiry_id, customer_id, owner_id, property_id, company_name, contact_name, stage, expected_rent, brokerage_type, brokerage_rate, expected_brokerage, actual_brokerage, follow_up_date, next_action, assigned_team_id, notes, created_at, updated_at)
     VALUES ('DEAL-039', 'ENQ-103', 'CUST-002', 'OWN-001', 'GG-024', 'Northstar Distribution', 'Vikram Rao', 'Property Matched', 855120, 'One Month Rent', 100, 855120, 0, '2026-12-15', 'Confirm inspection slot with Ramesh Kulkarni', 'USR-001', 'Full 53,445 sq ft park pitched.', ?, ?)`,
    now, now,
  )
  execute(
    `INSERT INTO deals (id, enquiry_id, customer_id, owner_id, property_id, company_name, contact_name, stage, expected_rent, brokerage_type, brokerage_rate, expected_brokerage, actual_brokerage, follow_up_date, next_action, assigned_team_id, notes, created_at, updated_at)
     VALUES ('DEAL-021', NULL, NULL, 'OWN-001', 'GG-029', 'MangoCart Logistics', 'Sahil Jain', 'Deal Won', 1050000, 'One Month Rent', 100, 1050000, 1050000, '2026-12-09', 'Lease signed & brokerage collected', 'USR-001', '60-month lease executed for 42,000 sq ft.', ?, ?)`,
    now, now,
  )

  execute(
    `INSERT INTO brokerage_records (id, deal_id, property_id, amount, status, recorded_by, notes, recorded_at)
     VALUES ('BRK-001', 'DEAL-021', 'GG-029', 1050000, 'Collected', 'USR-001', 'One month rent brokerage received via NEFT', ?)`,
    now,
  )

  // 7. Notifications
  execute(
    `INSERT INTO notifications (id, user_id, target_role, type, title, message, link_path, is_read, created_at)
     VALUES ('NTF-0001', NULL, 'admin', 'enquiry', 'New Customer Enquiry ENQ-104', 'D2C Naturals Pvt Ltd submitted a requirement for 22,500 sq ft in Mankoli.', '/admin/enquiries', 0, ?)`,
    now,
  )
  execute(
    `INSERT INTO notifications (id, user_id, target_role, type, title, message, link_path, is_read, created_at)
     VALUES ('NTF-0002', 'USR-004', 'customer', 'visit', 'Site Visit Scheduled', 'Your visit to GG-013 · Temghar Commerce Park is scheduled for 16 Dec at 11:30 AM.', '/customer/visits', 0, ?)`,
    now,
  )
  execute(
    `INSERT INTO notifications (id, user_id, target_role, type, title, message, link_path, is_read, created_at)
     VALUES ('NTF-0003', 'USR-003', 'owner', 'property', 'Listing Live: GG-024', 'Saptarshi Logistics Park is T5 verified and visible to verified buyers.', '/owner/properties', 0, ?)`,
    now,
  )

  // 8. Activity log
  execute(
    `INSERT INTO activity_logs (id, actor_user_id, actor_name, actor_role, action, entity_type, entity_id, details, created_at)
     VALUES ('LOG-00001', 'USR-001', 'Adarsh Tiwari', 'admin', 'SYSTEM_SEEDED', 'system', 'INIT', 'Initial relational database seeded with GetGodowns baseline records.', ?)`,
    now,
  )
}
