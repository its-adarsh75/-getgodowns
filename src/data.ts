export type Tier = 'Tier 3' | 'Tier 2' | 'Tier 1'
export type Availability = 'Available' | 'Hold' | 'Leased'

export type Warehouse = {
  id: string
  name: string
  cluster: string
  microMarket: string
  area: number
  rent: number
  availability: Availability
  tier: Tier
  ownerStatus: 'Consent signed' | 'Consent pending' | 'No response'
  lastConfirmed: string
  lastConfirmedLabel: string
  updatedDaysAgo: number
  height: string
  dock: string
  fire: string
  source: string
  contact: string
  notes: string
  history: { date: string; label: string; detail: string; tone: 'green' | 'blue' | 'amber' }[]
}

export const warehouses: Warehouse[] = [
  {
    id: 'GG-024', name: 'Saptarshi Logistics Park', cluster: 'Mankoli', microMarket: 'Mankoli · Bhiwandi', area: 53445, rent: 16, availability: 'Available', tier: 'Tier 3', ownerStatus: 'Consent signed', lastConfirmed: '2026-12-11', lastConfirmedLabel: '11 Dec 2026', updatedDaysAgo: 1, height: '45 ft clear', dock: '12 dock doors', fire: 'NOC on file', source: 'Site visit + owner docs', contact: 'Ramesh Kulkarni · +91 98••• 2176', notes: 'Strong fit for e-commerce or D2C overflow. Owner is open to a 36-month term with a 5% annual escalation.', history: [
      { date: '11 Dec', label: 'Site visited', detail: 'Area and clear height reconfirmed by A. Jadhav', tone: 'green' },
      { date: '10 Dec', label: 'Docs uploaded', detail: 'Fire NOC and latest tax receipt added', tone: 'blue' },
      { date: '06 Dec', label: 'Owner consent', detail: 'Listing and tenant search mandate signed', tone: 'green' },
    ],
  },
  {
    id: 'GG-031', name: 'Vardhman Industrial Shed', cluster: 'Vadpe', microMarket: 'Vadpe · Mumbai–Nashik Hwy', area: 25000, rent: 22, availability: 'Available', tier: 'Tier 2', ownerStatus: 'Consent pending', lastConfirmed: '2026-12-06', lastConfirmedLabel: '06 Dec 2026', updatedDaysAgo: 6, height: '32 ft clear', dock: '4 dock doors', fire: 'To verify', source: 'Owner call + document scan', contact: 'P. Shah · +91 90••• 9012', notes: 'Ask is within the planning range, but approvals and exact usable area are still open questions.', history: [
      { date: '06 Dec', label: 'Owner call', detail: 'Availability and asking rent confirmed verbally', tone: 'blue' },
      { date: '04 Dec', label: 'Document requested', detail: 'Fire approval and sanctioned plan pending', tone: 'amber' },
    ],
  },
  {
    id: 'GG-017', name: 'Dhamankar Naka Unit 4', cluster: 'Dhamankar Naka', microMarket: 'Dhamankar Naka · Bhiwandi', area: 20000, rent: 20, availability: 'Available', tier: 'Tier 2', ownerStatus: 'Consent signed', lastConfirmed: '2026-12-04', lastConfirmedLabel: '04 Dec 2026', updatedDaysAgo: 8, height: '28 ft clear', dock: '6 dock doors', fire: 'Certificate scanned', source: 'Collector visit + owner docs', contact: 'S. Mhatre · +91 88••• 4421', notes: 'Good base-case economics for the first brokerage test. Access road should be checked with a 32-foot truck.', history: [
      { date: '04 Dec', label: 'Site visited', detail: 'Collector recorded access and loading configuration', tone: 'green' },
      { date: '02 Dec', label: 'Owner consent', detail: 'Written permission to share a shortlist', tone: 'green' },
    ],
  },
  {
    id: 'GG-042', name: 'Anjur East Freight Court', cluster: 'Anjurphata', microMarket: 'Anjurphata · Bhiwandi', area: 34500, rent: 19, availability: 'Hold', tier: 'Tier 3', ownerStatus: 'Consent signed', lastConfirmed: '2026-11-28', lastConfirmedLabel: '28 Nov 2026', updatedDaysAgo: 14, height: '40 ft clear', dock: '8 dock doors', fire: 'NOC on file', source: 'Site visit + registered docs', contact: 'M. Bhosale · +91 93••• 3687', notes: 'Temporarily on hold while owner finishes a roof repair. Reconfirm before proposing to a tenant.', history: [
      { date: '28 Nov', label: 'Status changed', detail: 'Owner moved the unit to hold for roof repairs', tone: 'amber' },
      { date: '27 Nov', label: 'Site visited', detail: 'Evidence pack refreshed and uploaded', tone: 'green' },
    ],
  },
  {
    id: 'GG-008', name: 'Kalyan Junction Flex Space', cluster: 'Kalyan', microMarket: 'Kalyan · Bhiwandi fringe', area: 18000, rent: 15, availability: 'Available', tier: 'Tier 1', ownerStatus: 'No response', lastConfirmed: '2026-10-24', lastConfirmedLabel: '24 Oct 2026', updatedDaysAgo: 48, height: '24 ft clear', dock: '2 dock doors', fire: 'Unknown', source: 'Owner listing', contact: 'No verified contact', notes: 'Retain in the research pool, not in a customer shortlist. The record is now beyond the 45-day freshness threshold.', history: [
      { date: '24 Oct', label: 'Owner listing added', detail: 'Entered from a public asking listing', tone: 'amber' },
      { date: '24 Oct', label: 'No response', detail: 'Two follow-up attempts unanswered', tone: 'amber' },
    ],
  },
  {
    id: 'GG-029', name: 'Reti Bandar Crossdock', cluster: 'Reti Bandar', microMarket: 'Reti Bandar · Bhiwandi', area: 42000, rent: 25, availability: 'Leased', tier: 'Tier 3', ownerStatus: 'Consent signed', lastConfirmed: '2026-12-09', lastConfirmedLabel: '09 Dec 2026', updatedDaysAgo: 3, height: '36 ft clear', dock: '10 dock doors', fire: 'NOC on file', source: 'Site visit + signed lease', contact: 'A. Patil · +91 97••• 1150', notes: 'Keep as a history record to inform rent comparisons and future vacancy tracking.', history: [
      { date: '09 Dec', label: 'Lease recorded', detail: 'Tenant and rent history added to property record', tone: 'blue' },
      { date: '07 Dec', label: 'Site visited', detail: 'Last-mile access and yard observed', tone: 'green' },
    ],
  },
  {
    id: 'GG-036', name: 'Sonale Road Warehouse 2', cluster: 'Sonale', microMarket: 'Sonale · Bhiwandi', area: 30500, rent: 18, availability: 'Available', tier: 'Tier 2', ownerStatus: 'Consent pending', lastConfirmed: '2026-12-02', lastConfirmedLabel: '02 Dec 2026', updatedDaysAgo: 10, height: '30 ft clear', dock: '5 dock doors', fire: 'NOC requested', source: 'Collector visit', contact: 'N. Bhoir · +91 86••• 5504', notes: 'Needs one more document pass before it can become a customer-facing recommendation.', history: [
      { date: '02 Dec', label: 'Site visited', detail: 'Area and dock count recorded', tone: 'green' },
      { date: '02 Dec', label: 'Docs requested', detail: 'Fire NOC and ownership proof pending', tone: 'amber' },
    ],
  },
  {
    id: 'GG-013', name: 'Temghar Commerce Park', cluster: 'Temghar', microMarket: 'Temghar · Bhiwandi', area: 22500, rent: 21, availability: 'Available', tier: 'Tier 2', ownerStatus: 'Consent signed', lastConfirmed: '2026-11-14', lastConfirmedLabel: '14 Nov 2026', updatedDaysAgo: 28, height: '34 ft clear', dock: '4 dock doors', fire: 'Certificate scanned', source: 'Owner call + site visit', contact: 'R. More · +91 99••• 0820', notes: 'Approaching the freshness edge; confirm before routing to an active enquiry.', history: [
      { date: '14 Nov', label: 'Site visited', detail: 'Specs and access confirmed', tone: 'green' },
      { date: '12 Nov', label: 'Owner consent', detail: 'Listing mandate signed', tone: 'green' },
    ],
  },
]

export const stages = [
  { id: 'foundation', name: 'Foundation', kicker: 'Gate 1', question: 'Can we collect and store data consistently?', progress: 92, status: 'On track', target: '20 pilot records · <5% disagreement', detail: 'Dictionary, forms, and SOP are signed off. Pilot collector disagreement is at 3.8%.', tone: 'green' },
  { id: 'bhiwandi', name: 'Bhiwandi readiness', kicker: 'Gate 2', question: 'Is the database trustworthy and useful?', progress: 68, status: 'Building', target: '300 records · 100 at Tier 3', detail: '146 records are in the base. Coverage is strong in Mankoli and Dhamankar Naka; owner consent is the current constraint.', tone: 'blue' },
  { id: 'gujarat', name: 'Gujarat readiness', kicker: 'Gate 3', question: 'Does the process work outside Bhiwandi?', progress: 14, status: 'Not started', target: '100 Tier 2+ records in 8 weeks', detail: 'Do not expand yet. Cluster selection is ready, but Bhiwandi quality gates must pass first.', tone: 'slate' },
  { id: 'platform', name: 'Platform', kicker: 'Gate 4', question: 'Is the data good enough to show customers?', progress: 31, status: 'Designing', target: 'Tier 3+ + owner consent · <48h shortlist', detail: 'Internal shortlist workflow is in use. Public listing rules are still locked behind data quality.', tone: 'amber' },
  { id: 'brokerage', name: 'Brokerage proof', kicker: 'Gate 5', question: 'Will customers and owners pay?', progress: 18, status: 'Testing', target: '3–5 closed deals with written mandates', detail: 'Fee model is still a hypothesis. The first enquiry queue is being assembled from Tier 3 records.', tone: 'amber' },
  { id: 'aggregation', name: 'Aggregation pilot', kicker: 'Gate 6', question: 'Is it profitable after all costs?', progress: 0, status: 'Locked', target: 'Pre-committed customer · <70% break-even occupancy', detail: 'Keep lease risk out of the model until brokerage evidence and a customer commitment exist.', tone: 'slate' },
]

export const clusters = [
  { name: 'Mankoli', records: 34, tier2Plus: 27, tier3: 18, pct: 82, note: 'deepest evidence' },
  { name: 'Dhamankar Naka', records: 28, tier2Plus: 20, tier3: 12, pct: 67, note: 'good owner access' },
  { name: 'Anjurphata', records: 22, tier2Plus: 16, tier3: 9, pct: 54, note: 'repair holds' },
  { name: 'Vadpe', records: 19, tier2Plus: 11, tier3: 5, pct: 42, note: 'verify approvals' },
  { name: 'Sonale', records: 17, tier2Plus: 10, tier3: 4, pct: 36, note: 'collector route' },
  { name: 'Other Bhiwandi', records: 26, tier2Plus: 12, tier3: 3, pct: 22, note: 'clean-up needed' },
]

export const qualitySignals = [
  { label: 'Available reconfirmed <45d', value: '84%', delta: '+6 pts', detail: 'target ≥80%', tone: 'green' },
  { label: 'Tier 2 or above', value: '62%', delta: '+9 pts', detail: 'target ≥60%', tone: 'green' },
  { label: 'Duplicate risk', value: '2.7%', delta: '−0.8 pts', detail: 'target <3%', tone: 'blue' },
  { label: 'Field disagreement', value: '3.8%', delta: '−1.2 pts', detail: 'target <5%', tone: 'blue' },
]

export const planItems = [
  { id: 'd01', days: '01–02', title: 'Lock the evidence dictionary', owner: 'Adarsh', status: 'Complete', detail: 'Confirm required fields, tier definitions, and what is never shown as fact.' },
  { id: 'd03', days: '03–04', title: 'Run collector calibration', owner: 'A. Jadhav', status: 'Complete', detail: 'Two collectors fill the same five records and reconcile disagreements.' },
  { id: 'd05', days: '05–07', title: 'Map the Mankoli route', owner: 'Field team', status: 'Complete', detail: 'Prioritise 30 properties with an owner contact and an evidence path.' },
  { id: 'd08', days: '08–10', title: 'Convert Tier 1 asks', owner: 'R. Kulkarni', status: 'Complete', detail: 'Move public asking records into owner calls, consent, and document requests.' },
  { id: 'd11', days: '11–14', title: 'Reconfirm active availability', owner: 'A. Jadhav', status: 'In progress', detail: 'Refresh all available records that are older than 30 days.' },
  { id: 'd15', days: '15–18', title: 'Test 20,000 sq. ft. enquiry', owner: 'Adarsh', status: 'Next up', detail: 'Send a three-property shortlist using only Tier 3 + consent-signed records.' },
  { id: 'd19', days: '19–22', title: 'Interview 10 owners on fees', owner: 'Adarsh', status: 'Queued', detail: 'Validate who pays, the trigger, exclusivity, and the one-month fee hypothesis.' },
  { id: 'd23', days: '23–26', title: 'Audit duplicate and stale risk', owner: 'Ops', status: 'Queued', detail: 'Resolve matching addresses and mark records outside the freshness window.' },
  { id: 'd27', days: '27–30', title: 'Review Gate 2 decision', owner: 'Founders', status: 'Queued', detail: 'Decide whether Bhiwandi is ready for the Gujarat pilot or needs another cycle.' },
]
