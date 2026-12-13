import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

// Isolate test database
const testDb = path.resolve(process.cwd(), 'storage', 'test_e2e.db')
for (const ext of ['', '-wal', '-shm']) {
  if (fs.existsSync(testDb + ext)) fs.unlinkSync(testDb + ext)
}
process.env.DB_PATH = testDb

const { createApp } = await import('../server/index')

const app = createApp()
const server = http.createServer(app)
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
const addr = server.address() as { port: number }
const baseUrl = `http://127.0.0.1:${addr.port}`

class Client {
  cookie = ''
  async req(method: string, urlPath: string, body?: unknown) {
    const isForm = typeof FormData !== 'undefined' && body instanceof FormData
    const headers: Record<string, string> = {}
    if (this.cookie) headers['Cookie'] = this.cookie
    if (!isForm && body !== undefined) headers['Content-Type'] = 'application/json'

    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers,
      body: isForm ? (body as FormData) : body !== undefined ? JSON.stringify(body) : undefined,
    })

    const setCookie = res.headers.get('set-cookie')
    if (setCookie) {
      const m = /gg_session=([^;]+)/.exec(setCookie)
      if (m) this.cookie = m[1] ? `gg_session=${m[1]}` : ''
      if (setCookie.includes('gg_session=;')) this.cookie = ''
    }

    const ct = res.headers.get('content-type') || ''
    const data = ct.includes('application/json') ? await res.json() : await res.text()
    return { status: res.status, data }
  }
}

try {
  console.log('Running GetGodowns E2E workflows & security tests...')
  const anon = new Client()
  const admin = new Client()
  const team = new Client()
  const customer = new Client()
  const owner = new Client()

  // 0. Health & Unauthenticated checks
  const health = await anon.req('GET', '/api/health')
  assert.equal(health.status, 200)
  assert.equal((await anon.req('GET', '/api/admin/overview')).status, 401)
  assert.equal((await anon.req('GET', '/api/customer/enquiries')).status, 401)
  assert.equal((await anon.req('GET', '/api/owner/properties')).status, 401)

  // Login as seeded Admin & Team
  const adminLogin = await admin.req('POST', '/api/auth/login', { email: 'admin@getgodowns.in', password: 'Admin@123', portal: 'admin' })
  assert.equal(adminLogin.status, 200)
  const teamLogin = await team.req('POST', '/api/auth/login', { email: 'team@getgodowns.in', password: 'Team@123', portal: 'team' })
  assert.equal(teamLogin.status, 200)

  // Invalid form & RBAC checks
  assert.equal((await customer.req('POST', '/api/auth/register', { name: 'A', email: 'bad', password: '123' })).status, 400)
  assert.equal((await customer.req('POST', '/api/auth/register', { name: 'Dup', email: 'admin@getgodowns.in', password: 'Password@123' })).status, 409)

  // WORKFLOW A: Customer Enquiry
  const custReg = await customer.req('POST', '/api/auth/register', {
    name: 'Priya Sharma',
    email: 'priya@acme3pl.in',
    password: 'Password@123',
    phone: '+91 98200 55511',
    company: 'Acme 3PL Logistics',
    role: 'customer',
  })
  assert.equal(custReg.status, 201)

  // RBAC: Customer cannot access admin or team endpoints
  assert.equal((await customer.req('GET', '/api/admin/overview')).status, 403)
  assert.equal((await customer.req('GET', '/api/owner/properties')).status, 403)

  // Team member without can_manage_deals cannot create a deal
  const teamDealBlock = await team.req('POST', '/api/admin/deals', { companyName: 'Test', contactName: 'Test' })
  assert.equal(teamDealBlock.status, 403)

  // Customer submits enquiry
  const enqRes = await customer.req('POST', '/api/customer/enquiries', {
    companyName: 'Acme 3PL Logistics',
    contactPerson: 'Priya Sharma',
    phone: '+91 98200 55511',
    email: 'priya@acme3pl.in',
    requiredLocation: 'Bhiwandi',
    preferredMicroMarket: 'Mankoli',
    requiredArea: 24000,
    minArea: 20000,
    maxArea: 30000,
    warehouseType: 'Logistics Park',
    storageRequirements: 'High-bay racking',
    requiredClearHeight: '32 ft',
    dockRequirements: '4 docks',
    budgetRent: 22,
    expectedPossessionDate: '2027-02-01',
    additionalRequirements: 'Fire NOC required',
  })
  assert.equal(enqRes.status, 201)
  const enquiryId = enqRes.data.enquiry.id
  assert.ok(enquiryId.startsWith('ENQ-'))

  // Admin sees enquiry, assigns team member, updates status
  const adminEnqList = await admin.req('GET', '/api/admin/enquiries')
  assert.ok(adminEnqList.data.enquiries.some((e: { id: string }) => e.id === enquiryId))
  const assignRes = await admin.req('PATCH', `/api/admin/enquiries/${enquiryId}`, {
    assignedTeamId: 'USR-002',
    status: 'Under Review',
    internalNotes: 'High priority requirement',
  })
  assert.equal(assignRes.status, 200)

  const custEnqList = await customer.req('GET', '/api/customer/enquiries')
  const updatedEnq = custEnqList.data.enquiries.find((e: { id: string }) => e.id === enquiryId)
  assert.equal(updatedEnq.status, 'Under Review')
  assert.equal(updatedEnq.assigned_team_name, 'A. Jadhav')

  // WORKFLOW B: Admin invites owner -> Owner registers via token -> Adds warehouse -> Pending Verification
  const invRes = await admin.req('POST', '/api/admin/invitations', {
    ownerName: 'Suresh Deshmukh',
    email: 'suresh@deshmukhparks.in',
    phone: '+91 98200 77722',
    company: 'Deshmukh Infra',
    message: 'Welcome to GetGodowns',
  })
  assert.equal(invRes.status, 201)
  const invToken = invRes.data.invitation.token

  // Also test revoked invitation
  const revInv = await admin.req('POST', '/api/admin/invitations', { ownerName: 'Revoked', email: 'rev@test.in' })
  await admin.req('POST', `/api/admin/invitations/${revInv.data.invitation.id}/revoke`)
  assert.equal((await anon.req('GET', `/api/auth/invitations/validate/${revInv.data.invitation.token}`)).status, 400)

  const ownerReg = await owner.req('POST', '/api/auth/register', {
    name: 'Suresh Deshmukh',
    email: 'suresh@deshmukhparks.in',
    password: 'Password@123',
    phone: '+91 98200 77722',
    company: 'Deshmukh Infra',
    inviteToken: invToken,
  })
  assert.equal(ownerReg.status, 201)
  assert.equal(ownerReg.data.user.role, 'owner')

  // Owner submits property with image & private doc
  const fd = new FormData()
  fd.append('name', 'Deshmukh Mega Hub')
  fd.append('address', 'Plot 77, Mankoli Road')
  fd.append('city', 'Bhiwandi')
  fd.append('cluster', 'Mankoli')
  fd.append('microMarket', 'Mankoli · Bhiwandi')
  fd.append('area', '25000')
  fd.append('rent', '19')
  fd.append('clearHeightFt', '36')
  fd.append('loadingDocks', '6')
  fd.append('images', new Blob([Buffer.from('fakejpg')], { type: 'image/jpeg' }), 'yard.jpg')
  fd.append('ownershipDocs', new Blob([Buffer.from('%PDF-1.4 test')], { type: 'application/pdf' }), 'deed.pdf')

  const propCreate = await owner.req('POST', '/api/owner/properties', fd)
  assert.equal(propCreate.status, 201)
  const newPropId = propCreate.data.property.id
  // Must NEVER auto-verify!
  assert.equal(propCreate.data.property.approval_status, 'Pending Verification')
  assert.equal(propCreate.data.property.verification_tier, 'T1')

  // Security check: Customer cannot download owner's private deed.pdf!
  const ownerProps = await owner.req('GET', '/api/owner/properties')
  const createdProp = ownerProps.data.properties.find((p: { id: string }) => p.id === newPropId)
  const privateDocId = createdProp.documents[0].id
  assert.equal((await customer.req('GET', `/api/documents/${privateDocId}/download`)).status, 403)
  assert.equal((await owner.req('GET', `/api/documents/${privateDocId}/download`)).status, 200)

  // Security check: Another owner cannot access Deshmukh's property
  const owner2 = new Client()
  await owner2.req('POST', '/api/auth/register', { name: 'Other Owner', email: 'other@owner.in', password: 'Password@123', role: 'owner' })
  assert.equal((await owner2.req('PATCH', `/api/owner/properties/${newPropId}`, { availability: 'Hold' })).status, 403)
  assert.equal((await owner2.req('GET', `/api/documents/${privateDocId}/download`)).status, 403)

  // Public site must NOT list Pending Verification property yet
  assert.equal((await anon.req('GET', `/api/public/properties/${newPropId}`)).status, 404)

  // WORKFLOW C: Verification T1 -> T5 + Owner Consent + Admin Approval
  await owner.req('POST', `/api/owner/properties/${newPropId}/consent`)
  const verFd = new FormData()
  verFd.append('currentTier', 'T5')
  verFd.append('assignedToUserId', 'USR-002')
  verFd.append('infoVerified', 'true')
  verFd.append('ownerIdentityVerified', 'true')
  verFd.append('documentsReviewed', 'true')
  verFd.append('physicalInspectionDone', 'true')
  verFd.append('photosVerified', 'true')
  verFd.append('availabilityConfirmed', 'true')
  verFd.append('commercialTermsConfirmed', 'true')
  verFd.append('stageNote', 'Full physical and doc verification completed')
  assert.equal((await team.req('PATCH', `/api/admin/verification/${newPropId}`, verFd)).status, 200)
  assert.equal((await admin.req('POST', `/api/admin/properties/${newPropId}/approve`)).status, 200)

  // Now public site shows it, WITHOUT exposing contact_number/email or private docs!
  const pubProp = await anon.req('GET', `/api/public/properties/${newPropId}`)
  assert.equal(pubProp.status, 200)
  assert.equal(pubProp.data.property.verificationTier, 'T5')
  assert.equal(pubProp.data.property.notes, undefined)
  assert.equal(pubProp.data.property.contactNumber, undefined)

  // Empty search returns 0 cleanly
  const emptySearch = await anon.req('GET', '/api/public/properties?q=NonExistentCityXYZ')
  assert.equal(emptySearch.status, 200)
  assert.equal(emptySearch.data.items.length, 0)

  // WORKFLOW D: Warehouse Matching & Site Visit
  const matchRes = await customer.req('GET', `/api/customer/enquiries/${enquiryId}/matches`)
  assert.equal(matchRes.status, 200)
  assert.ok(matchRes.data.matches.some((m: { property_id: string }) => m.property_id === newPropId))
  await admin.req('POST', `/api/admin/enquiries/${enquiryId}/shortlist`, { propertyId: newPropId, shortlisted: true })

  const visitRes = await customer.req('POST', '/api/customer/visits', {
    propertyId: newPropId,
    enquiryId,
    scheduledDate: '2026-12-20',
    scheduledTime: '14:00',
    visitorName: 'Priya Sharma',
    visitorPhone: '+91 98200 55511',
  })
  assert.equal(visitRes.status, 201)

  // WORKFLOW E: Brokerage CRM
  const dealRes = await admin.req('POST', `/api/admin/enquiries/${enquiryId}/convert-deal`, { propertyId: newPropId })
  assert.equal(dealRes.status, 201)
  const dealId = dealRes.data.deal.id
  await admin.req('PATCH', `/api/admin/deals/${dealId}`, { stage: 'Negotiation' })
  await admin.req('PATCH', `/api/admin/deals/${dealId}`, { stage: 'Deal Won' })
  const brkRes = await admin.req('POST', `/api/admin/deals/${dealId}/brokerage`, {
    amount: 475000,
    status: 'Collected',
    notes: 'NEFT collected',
  })
  assert.equal(brkRes.status, 201)

  const overview = await admin.req('GET', '/api/admin/overview')
  assert.ok(overview.data.stats.brokerageRevenue >= 1525000)
  assert.ok(overview.data.stats.closedDeals >= 2)

  console.log('ALL E2E WORKFLOWS & SECURITY ASSERTIONS PASSED!')
} finally {
  server.close()
  for (const ext of ['', '-wal', '-shm']) {
    if (fs.existsSync(testDb + ext)) {
      try { fs.unlinkSync(testDb + ext) } catch { /* ignore on Windows */ }
    }
  }
}
