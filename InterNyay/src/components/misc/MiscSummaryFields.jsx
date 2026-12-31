import { caseCourtParts } from '../../constants/courts'
import { formatDisplayDate } from '../../utils/dateUtils'
import CardIds from '../common/CardIds'
import Facts from '../common/Facts'

export default function MiscSummaryFields({ app: a }) {
  const { district, court } = caseCourtParts({ court: a.court, district: a.district })
  const listed = a.portalSynced && a.causeListNo != null && a.listingDate === a.hearingDate

  return (
    <>
      <CardIds caseNo={a.caseNo} cnrNo={a.cnrNo} />
      <Facts items={[
        { label: 'Case', value: a.caseTitle, wide: true },
        { label: 'File No', value: a.fileNo },
        { label: 'Filing Date', value: a.filingDate ? formatDisplayDate(a.filingDate) : '' },
        { label: 'Client', value: a.clientName },
        { label: 'Court', value: court },
        { label: 'District', value: district },
        { label: 'Court No', value: a.courtNo },
        ...(listed ? [{ label: 'Cause List No', value: String(a.causeListNo) }] : []),
      ]} />
    </>
  )
}
