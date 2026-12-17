export default function CaseResults({ sections, onViewCase }) {
  const total = sections.reduce((n, s) => n + s.rows.length, 0)

  return (
    <div className="card ecs-card">
      <div className="ecs-head">
        <h2 className="ecs-title">Results</h2>
        <span className="ecs-count">{total} {total === 1 ? 'case' : 'cases'}</span>
      </div>
      {sections.map((s, i) => (
        <div key={i} className="ecs-section">
          {s.title && <h3 className="ecs-sub">{s.title}</h3>}
          <div className="admin__table-wrap ecs-table-wrap">
            <table className="admin__table ecs-table">
              <thead><tr>{s.headers.map((h, n) => <th key={n}>{h}</th>)}<th className="ecs-table__end">Case</th></tr></thead>
              <tbody>
                {s.rows.map((r, n) => (
                  <tr key={n}>
                    {r.cells.map((c, m) => <td key={m}>{c || '—'}</td>)}
                    <td className="ecs-table__end">
                      {r.cnr && <button type="button" className="btn-outline btn-outline--sm" onClick={() => onViewCase(r.cnr)}>View</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  )
}
