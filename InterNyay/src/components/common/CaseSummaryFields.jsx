import { useCourts, caseCourtParts, roomLabel } from '../../constants/courts'
import { caseNatureOf } from '../../utils/caseClassification'
import { formatDisplayDate } from '../../utils/dateUtils'
import CardIds from './CardIds'
import Facts from './Facts'

export default function CaseSummaryFields({ caseItem: c }) {
  useCourts()
  const { district, court } = caseCourtParts(c)

  return (
    <>
      <CardIds caseNo={c.caseNo} cnrNo={c.cnrNo} />
      <Facts items={[
        { label: 'File No', value: c.fileNo },
        { label: 'Filing Date', value: c.filingDate ? formatDisplayDate(c.filingDate) : '' },
        { label: 'Case Stage', value: c.caseStage },
        { label: 'Case Nature', value: caseNatureOf(c) },
        { label: 'Case Type', value: c.caseType },
        { label: 'Relief Sought', value: c.reliefSought },
        { label: 'Court', value: court },
        { label: 'District', value: district },
        { label: 'Court No', value: c.courtNo },
        { label: 'Opposite Party', value: c.opposingParty },
        { label: 'Building', value: roomLabel(c), wide: true },
      ]} />
    </>
  )
}
