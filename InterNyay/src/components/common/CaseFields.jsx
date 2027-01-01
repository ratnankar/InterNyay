import { useCourts, caseCourtParts, roomLabel, stateOf } from '../../constants/courts'
import { caseClientLabels } from '../../utils/caseClients'
import { nonClientsOf, opponentsOf, partyText } from '../../utils/caseParties'
import { caseNatureOf } from '../../utils/caseClassification'
import { formatDisplayDate, isPastDate } from '../../utils/dateUtils'
import useLastHearingDate from '../../hooks/useLastHearingDate'
import { formatCurrency } from '../../utils/formatUtils'
import Facts from './Facts'
import HearingLink from './HearingLink'

export default function CaseFields({ caseItem: c, clients = [], hearing = null, showParties = true, withLastHearing = false, hearingDate = '', causeListAction = null }) {
  useCourts()
  const lastHearingDate = useLastHearingDate(c.id, withLastHearing, hearingDate)
  const { district, court } = caseCourtParts(c)
  const building = roomLabel(c)
  const clientNames = caseClientLabels(c, clients)

  const nature = caseNatureOf(c)
  const relief = c.reliefSought || ''
  const caseType = c.caseType && c.caseType.toLowerCase() !== relief.toLowerCase() ? c.caseType : ''

  const isHearing = !!hearing
  const causeListNo = hearing?.causeListNo
  const judge = hearing?.judgeName || c.judgeName
  const vcLink = hearing?.vcLink || c.vcLink

  const row = (label, value, opts = {}) => ({ label, value, ...opts })
  const vcRow = row('VC Link', vcLink && !isPastDate(hearingDate) ? <HearingLink href={vcLink} /> : '')

  const nonClients = nonClientsOf(c).map(n => (n.subType ? `${n.name} (${n.subType})` : n.name))
  const opponents = opponentsOf(c)
  const opponentRows = opponents.length > 1
    ? [row('Opposite Parties', opponents.map((o, i) => `${i + 1}. ${partyText(o)}`).join('\n'), { wide: true })]
    : [
        row('Opposite Party', opponents[0]?.name || c.opposingParty),
        row("Father's Name",  opponents[0]?.fatherName),
        row('Address',        opponents[0]?.address),
        row('Phone',          opponents[0]?.phone),
      ]

  const hearingRows = [
    row('Court No',       c.courtNo),
    row('Building',       building),
    row('Cause List No',  causeListNo != null && causeListNo !== '' ? causeListNo : '', causeListAction ? { always: true, action: causeListAction } : {}),
    row('Judge',          judge),
    vcRow,
  ]

  const fields = [
    ...(isHearing ? [] : [row('Case Nature', nature)]),
    row('Relief Sought', relief),
    ...(isHearing ? [] : [row('Case Type', caseType)]),
    row('Case No',       c.caseNo || '—', { always: true }),
    ...(isHearing ? hearingRows : []),
    row('File No',       c.fileNo),
    row('CNR No',        c.cnrNo, { mono: true }),
    row('Filing Date',   c.filingDate ? formatDisplayDate(c.filingDate) : ''),
    row('Registration Date', c.registrationDate ? formatDisplayDate(c.registrationDate) : ''),
    row('First Hearing',  c.firstHearingDate ? formatDisplayDate(c.firstHearingDate) : ''),
    ...(withLastHearing ? [row(
      'Last Hearing',
      lastHearingDate === undefined
        ? ''
        : <span className="smooth-fade">{lastHearingDate ? formatDisplayDate(lastHearingDate) : '—'}</span>,
      { always: true, pending: lastHearingDate === undefined }
    )] : []),
    ...(isHearing ? [row('Status', c.status)] : []),
    row('Case Stage',    c.caseStage),
    row('Acts & Sections', c.actsSections || c.firSection),
    row('State',         stateOf(c.court)),
    row('District',      district),
    row('Court',         court),
    ...(isHearing ? [] : [
      row('Court No',    c.courtNo),
      row('Building',    building),
      row('Judge',       judge),
      vcRow,
    ]),
    row('Decision Date',  c.decisionDate ? formatDisplayDate(c.decisionDate) : ''),
    row('Nature of Disposal', c.disposalNature || (c.status === 'Decided' ? 'Not recorded' : '')),
    row('FIR No',         c.firNo),
    row('Police Station', c.policeStation),
    ...(showParties ? [
      row(clientNames.length > 1 ? 'Clients' : 'Client', clientNames.join(', '), { always: true }),
      row(nonClients.length > 1 ? 'Non-clients' : 'Non-client', nonClients.join(', ')),
      ...opponentRows,
    ] : []),
    row('Description',    c.description, { wide: true }),
  ].filter(f => f.always || (f.value !== '' && f.value != null))

  const chequeFields = [
    row('Cheque No',       c.chequeNo),
    row('Cheque Date',     c.chequeDate ? formatDisplayDate(c.chequeDate) : ''),
    row('Memo Date',       c.memoDate ? formatDisplayDate(c.memoDate) : ''),
    row('Bouncing Reason', c.bouncingReason),
    row('Claim Amount',    c.claimAmount != null && c.claimAmount !== '' ? formatCurrency(c.claimAmount) : ''),
    row('Notice Date',     c.noticeDate ? formatDisplayDate(c.noticeDate) : ''),
  ].filter(f => f.value !== '' && f.value != null)

  return (
    <>
      <Facts detail items={fields} />
      {chequeFields.length > 0 && (
        <>
          <p className="facts__title">Cheque Dishonour Details (Sec 138 NI Act)</p>
          <Facts detail items={chequeFields} />
        </>
      )}
    </>
  )
}
