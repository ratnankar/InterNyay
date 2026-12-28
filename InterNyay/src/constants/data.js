// Colour used for each case status badge
export const STATUS_COLORS = {
  Pending: '#0B7A75',
  'Decided': '#C62828',
  'Withdrawn': '#6A4C93',
  'On Hold': '#1F5FAF',
}

// Accent colour of a case: its status colour; a case without a status counts as Pending
export const caseAccentColor = c => STATUS_COLORS[c?.status || 'Pending'] || STATUS_COLORS.Pending

// Fee structures an advocate can choose for a case
export const FEE_TYPES = [
  { value: 'TOTAL',      label: 'One-Time' },
  { value: 'DATEWISE',   label: 'Date Wise' },
]

// Stage-wise fee is kept separate because it is only available in some cases
export const STAGEWISE_FEE_TYPE = { value: 'STAGEWISE', label: 'Stage Wise' }

// Client categories as [value, label] pairs for the client form dropdown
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

// Optional tags that can be attached to a client
export const CLIENT_LABELS = [
  'Legal Aid', 'Pro Bono', 'Corporate Panel', 'Private',
]

// Tag with special behaviour, so the name is kept in one place
export const CORPORATE_PANEL_LABEL = 'Corporate Panel'

// Statuses that mean the case is over
export const CLOSED_CASE_STATUSES = ['Decided', 'Withdrawn']

// Outcomes a decided (disposed off) criminal case can be filtered by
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

// Status and outcome name used when a case is withdrawn
export const WITHDRAWN_STATUS = 'Withdrawn'

export const WITHDRAWN_OUTCOME = 'Withdrawn'

// True if the case is decided or withdrawn
export const isClosedCase = c => CLOSED_CASE_STATUSES.includes(c?.status)

// Statuses the advocate can pick manually from the dropdown
export const CASE_STATUS_OPTIONS = ['Pending', 'On Hold', 'Decided', 'Withdrawn']

// Document types for case documents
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

// Misc. application statuses, as the backend saves them
export const MISC_PENDING = 'Pending'
export const MISC_DISPOSED = 'Disposed Off'

// How a disposed off application ended, as the backend saves it
export const MISC_ALLOWED = 'Allowed'
export const MISC_DISALLOWED = 'Disallowed'
export const MISC_WITHDRAWN = 'Withdrawn'
export const MISC_OUTCOMES = [MISC_ALLOWED, MISC_DISALLOWED, MISC_WITHDRAWN]

// Name of the Misc. Application page: the full name is shown wherever it fits, the short one only where it does not
export const MISC_APP_NAME = { full: 'Miscellaneous Application', short: 'Misc. Application' }

// Option in the application list that lets the advocate type the application's name
export const MISC_TYPE_MANUAL = 'Other (Type Manually)'
const MISC_TYPE_BAIL = 'Bail Application'
export const MISC_APPLICATION_CHOICES = [MISC_TYPE_BAIL, MISC_TYPE_MANUAL]

export const MEDIATION_PENDING = 'Pending'
export const MEDIATION_DISPOSED = 'Disposed Off'
export const MEDIATION_SETTLED = 'Settled'
export const MEDIATION_FAILED = 'Failed'
export const MEDIATION_OUTCOMES = [MEDIATION_SETTLED, MEDIATION_FAILED]

// Document types for documents attached to a client
export const CLIENT_DOCUMENT_TYPES = [
  'ID Proof',
  'Address Proof',
  'Vakalatnama',
  'Authority Letter',
  'Agreement / Engagement Letter',
  'Other (Type Manually)',
]

// Whether an evidence file belongs to a client or to a case
export const EVIDENCE_CATEGORIES = [
  'Client',
  'Case',
]

// No restriction on evidence file types (undefined = file picker accepts anything)
export const EVIDENCE_ACCEPT = undefined

// Return memo reasons offered when entering cheque bounce details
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