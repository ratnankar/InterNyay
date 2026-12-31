export const STATUS_COLORS = {
  Pending: '#0B7A75',
  'Decided': '#C62828',
  'Withdrawn': '#6A4C93',
  'On Hold': '#1F5FAF',
}

export const caseAccentColor = c => STATUS_COLORS[c?.status || 'Pending'] || STATUS_COLORS.Pending

export const FEE_TYPES = [
  { value: 'TOTAL',      label: 'One-Time' },
  { value: 'DATEWISE',   label: 'Date Wise' },
]

export const STAGEWISE_FEE_TYPE = { value: 'STAGEWISE', label: 'Stage Wise' }

export const CLIENT_TYPES = [
  ['INDIVIDUAL',                 'Individual'],
  ['COMPANY',                    'Company'],
  ['BANK',                       'Bank'],
  ['FINANCIAL INSTITUTE',        'Financial Institute'],
  ['SOCIETY/NGO',                'Society/NGO'],
  ['FOREIGN CLIENT',             'Foreign Client'],
  ['HOSPITAL/MEDICAL INSTITUTE', 'Hospital/Medical Institute'],
  ['ASSOCIATION',                'Association'],
  ['OTHER',                      'Other'],
]

export const clientTypeLabel = type => CLIENT_TYPES.find(([value]) => value === type)?.[1] || type || ''

export const CLIENT_LABELS = [
  'Legal Aid', 'Pro Bono', 'Corporate Panel', 'Private',
]

export const CORPORATE_PANEL_LABEL = 'Corporate Panel'

export const CLOSED_CASE_STATUSES = ['Decided', 'Withdrawn']

export const DISPOSAL_OUTCOMES = ['Acquitted', 'Convicted', 'Compounded']

export const DISPOSAL_NOT_RECORDED = 'Not recorded'

export const DISPOSAL_GROUP_COLORS = {
  Acquitted: '#2E7D32',
  Convicted: '#E67E22',
  Compounded: '#00897B',
  Discharged: '#558B2F',
  Settled: '#1565C0',
  Dismissed: '#AD1457',
  Allowed: '#7E57C2',
  Disposed: '#8D6E63',
  [DISPOSAL_NOT_RECORDED]: '#6b7385'
}

export const DISPOSAL_GROUPS = Object.keys(DISPOSAL_GROUP_COLORS)

export const WITHDRAWN_STATUS = 'Withdrawn'

export const WITHDRAWN_OUTCOME = 'Withdrawn'

export const isClosedCase = c => CLOSED_CASE_STATUSES.includes(c?.status)

export const CASE_STATUS_OPTIONS = ['Pending', 'On Hold', 'Decided', 'Withdrawn']

export const DOCUMENT_TYPES = [
  'Petition/Complaint/Chargesheet',
  'Written Submission',
  'Replication',
  'Re-Joinder',
  'Bail Application',
  'Bail Reply',
  'Bail Order',
  'Bail Bond',
  'Reply of Application',
  'Income Affidavit',
  'Evidence by way of Affidavit',
  'Ex-Parte Evidence by way of Affidavit',
]

export const MISC_PENDING = 'Pending'
export const MISC_DISPOSED = 'Disposed Off'

export const MISC_ALLOWED = 'Allowed'
export const MISC_DISALLOWED = 'Disallowed'
export const MISC_WITHDRAWN = 'Withdrawn'
export const MISC_OUTCOMES = [MISC_ALLOWED, MISC_DISALLOWED, MISC_WITHDRAWN]

export const MISC_APP_NAME = { full: 'Miscellaneous Application', short: 'Misc. Application' }

export const MISC_TYPE_MANUAL = 'Other (Type Manually)'
const MISC_TYPE_BAIL = 'Bail Application'
export const MISC_APPLICATION_CHOICES = [MISC_TYPE_BAIL, MISC_TYPE_MANUAL]

export const MEDIATION_PENDING = 'Pending'
export const MEDIATION_DISPOSED = 'Disposed Off'
export const MEDIATION_SETTLED = 'Settled'
export const MEDIATION_FAILED = 'Failed'
export const MEDIATION_OUTCOMES = [MEDIATION_SETTLED, MEDIATION_FAILED]

export const CLIENT_DOCUMENT_TYPES = [
  'ID Proof',
  'Address Proof',
  'Vakalatnama',
  'Authority Letter',
  'Agreement / Engagement Letter',
  'Other (Type Manually)',
]

export const EVIDENCE_CATEGORIES = [
  'Client',
  'Case',
]

export const EVIDENCE_ACCEPT = undefined

export const CHEQUE_BOUNCE_REASONS = [
  'Insufficient Funds',
  'Funds Insufficient',
  'Exceeds Arrangement',
  'Account Closed',
  'Account Blocked / Frozen',
  'Payment Stopped by Drawer',
  "Signature Differs / Mismatch with Bank's Record",
  'Signature Incomplete',
  'Cheque Post Dated',
  'Cheque Stale / Expired',
  'Amount in Words and Figures Differ',
  "Alteration Requires Drawer's Authentication",
  'Not Arranged For (NAF)',
  'Refer to Drawer (RTD)',
  'Account Under Litigation',
]