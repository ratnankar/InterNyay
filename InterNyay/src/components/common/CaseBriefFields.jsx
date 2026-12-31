import { useCourts, caseCourtParts } from '../../constants/courts'

export default function CaseBriefFields({ caseItem: c }) {
  useCourts()
  const { court } = caseCourtParts(c)

  const fields = [
    ['Case No', c.caseNo],
    ['Court', [court, c.courtNo && `No. ${c.courtNo}`].filter(Boolean).join(' · ')],
    ['File No', c.fileNo],
  ]

  return (
    <dl className="case-brief">
      {fields.map(([label, value]) => (
        <div key={label} className="case-brief__item">
          <dt>{label}</dt>
          <dd>{value || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
