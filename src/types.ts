export type UserRole = 'admin' | 'team' | 'owner' | 'customer'

export type TeamPermissions = {
  can_verify?: boolean
  can_manage_properties?: boolean
  can_manage_enquiries?: boolean
  can_manage_deals?: boolean
  can_manage_owners?: boolean
}

export type AuthUser = {
  id: string
  email: string
  name: string
  phone: string
  company: string
  role: UserRole
  permissions: TeamPermissions
  email_verified: boolean
  is_active: boolean
}

export type Tone = 'green' | 'blue' | 'amber' | 'slate' | 'red'
export type VerificationTier = 'T0' | 'T1' | 'T2' | 'T3' | 'T4' | 'T5'
export type Availability = 'Available' | 'Hold' | 'Leased'
export type ApprovalStatus = 'Pending Verification' | 'Approved' | 'Rejected' | 'Archived'

export type PropertyImage = {
  id: string
  property_id?: string
  file_path: string
  original_name: string
  is_primary: number
}

export type PropertyDocument = {
  id: string
  property_id: string
  doc_type: 'layout' | 'ownership' | 'fire_noc' | 'verification_evidence' | 'other'
  original_name: string
  mime_type?: string
  size_bytes?: number
  created_at: string
}

export type PublicProperty = {
  id: string
  name: string
  city: string
  state: string
  cluster: string
  microMarket: string
  address: string
  pinCode: string
  mapsLocation: string
  totalLandArea: number
  builtUpArea: number
  area: number
  clearHeight: string
  clearHeightFt: number
  flooringType: string
  loadingDocks: number
  dockLabel: string
  powerAvailability: string
  fireSafety: string
  parkingFacilities: string
  warehouseCategory: string
  propertyType: string
  rent: number
  expectedDeposit: string
  maintenanceCharges: string
  lockInPeriod: string
  leaseDuration: string
  availabilityDate: string
  pricingType: 'Negotiable' | 'Fixed'
  availability: Availability
  verificationTier: VerificationTier
  tierLabel: string
  lastConfirmed: string
  lastConfirmedLabel: string
  updatedDaysAgo: number
  publicSummary: string
  isFeatured: boolean
  images: PropertyImage[]
  verificationSummary: {
    infoVerified: boolean
    ownerIdentityVerified: boolean
    documentsReviewed: boolean
    physicalInspectionDone: boolean
    photosVerified: boolean
    availabilityConfirmed: boolean
    commercialTermsConfirmed: boolean
    verificationDate: string
  } | null
  isSaved: boolean
}

export type EnquiryStatus =
  | 'New'
  | 'Under Review'
  | 'Matching'
  | 'Shortlisted'
  | 'Site Visit Scheduled'
  | 'Negotiation'
  | 'Converted'
  | 'Closed'
  | 'Cancelled'

export type DealStage =
  | 'New Lead'
  | 'Requirement Confirmed'
  | 'Property Matched'
  | 'Site Visit'
  | 'Negotiation'
  | 'Deal Won'
  | 'Deal Lost'

export type NotificationItem = {
  id: string
  user_id: string | null
  target_role: string | null
  type: string
  title: string
  message: string
  link_path: string
  is_read: number
  created_at: string
}
