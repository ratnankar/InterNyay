export default function CardIds({ caseNo, cnrNo }) {
  return (
    <p className="case-card__ids">
      <span>{caseNo || 'No case number'}</span>
      {cnrNo && <span className="case-card__cnr">CNR {cnrNo}</span>}
    </p>
  )
}
