import { STATUS_COLORS } from '../../constants/data'

const count = n => Number(n).toLocaleString('en-IN')

function monthLabel(ym) {
  const [y, m] = String(ym).split('-').map(Number)
  if (!y || !m) return ym
  return `${new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short' })} ${String(y).slice(2)}`
}

const BAR_LIMIT = 8

function BarList({ title, data, colors }) {
  const rows = Object.entries(data || {})
  const shown = rows.slice(0, BAR_LIMIT)
  const rest = rows.slice(BAR_LIMIT).reduce((sum, [, n]) => sum + n, 0)
  if (rest > 0) shown.push(['Others', rest])

  const max = Math.max(1, ...shown.map(([, n]) => n))

  return (
    <div className="card admin-chart">
      <h3 className="admin-chart__title">{title}</h3>

      {shown.length === 0 ? (
        <p className="admin-chart__empty">No data yet</p>
      ) : shown.map(([label, n]) => (
        <div key={label} className="admin-bar">
          <span className="admin-bar__label" title={label}>{label}</span>
          <span className="admin-bar__track">
            <span
              className="admin-bar__fill"
              style={{ width: `${(n / max) * 100}%`, background: colors?.[label] }}
            />
          </span>
          <span className="admin-bar__count">{count(n)}</span>
        </div>
      ))}
    </div>
  )
}

export default function Overview({ stats, plans, newMessages, loading, onOpenTab }) {
  if (!stats && !loading) {
    return <p className="admin-chart__empty">Could not load the overview. Try refreshing.</p>
  }

  const monthly = stats?.monthly || []
  const monthMax = Math.max(1, ...monthly.flatMap(m => [m.cases, m.clients]))

  const attention = []
  if (newMessages > 0) {
    attention.push({ key: 'msgs', tab: 'contact', text: `${newMessages} new contact ${newMessages === 1 ? 'message' : 'messages'} waiting for a reply` })
  }
  if (plans?.length > 0 && plans.every(p => p.enabled === false || p.comingSoon)) {
    attention.push({ key: 'noopen', tab: 'plans', text: 'No plan is open for sign-up: every plan is disabled or marked Coming soon' })
  }
  ;(plans || []).filter(p => p.usersCount > 0 && (p.enabled === false || p.comingSoon)).forEach(p => {
    attention.push({
      key: `plan-${p.code}`, tab: 'plans',
      text: `${p.name} is ${p.enabled === false ? 'disabled' : 'marked Coming soon'} but ${p.usersCount} ${p.usersCount === 1 ? 'account is' : 'accounts are'} still on it`,
    })
  })

  return (
    <>
      {attention.length > 0 && (
        <div className="card admin-attention">
          <h3 className="admin-chart__title">Needs attention</h3>
          <ul className="admin-attention__list">
            {attention.map(a => (
              <li key={a.key}>
                <span>{a.text}</span>
                <button type="button" className="btn-outline" onClick={() => onOpenTab(a.tab)}>Open</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="admin__stats">
        <Stat label="Advocates"        value={stats ? stats.users - stats.admins - (stats.associates || 0) : undefined} />
        <Stat label="Associates"       value={stats?.associates} />
        <Stat label="Admins"           value={stats?.admins} />
        <Stat label="Pricing plans"    value={loading && !plans?.length ? undefined : plans?.length} />
        <Stat label="Total cases"      value={stats?.totalCases} />
        <Stat label="Total clients"    value={stats?.totalClients} />
        <Stat label="Hearings · next 7 days" value={stats?.hearingsNext7Days} />
        <Stat label="Judges on the Judges List" value={stats?.totalJudges} />
        <Stat label="Judges on leave today"     value={stats?.judgesOnLeaveToday} />
        <Stat label="Bail Roster entries"       value={stats?.totalBailRosterEntries} />
        <Stat label="Duty Magistrate entries"   value={stats?.totalDutyMagistrateEntries} />
        <Stat label="Police stations"           value={stats?.totalPoliceStations} />
      </div>

      <h2 className="admin-section-title">Analytics</h2>

      <div className="admin-analytics">
        <BarList title="Cases by status" data={stats?.casesByStatus} colors={STATUS_COLORS} />
        <BarList title="Cases by nature" data={stats?.casesByType} />
        <BarList title="Cases by court"  data={stats?.casesByCourt} />
        <BarList title="Accounts by plan" data={Object.fromEntries((plans || []).map(p => [p.name || p.code, p.usersCount ?? 0]))} />

        <div className="card admin-chart admin-chart--wide">
          <h3 className="admin-chart__title">New cases &amp; clients · last 6 months</h3>

          <div className="admin-months">
            {monthly.map(m => (
              <div key={m.month} className="admin-months__col">
                <div className="admin-months__bars">
                  <span
                    className="admin-months__bar admin-months__bar--cases"
                    style={{ height: `${(m.cases / monthMax) * 100}%` }}
                    title={`${m.cases} new case${m.cases === 1 ? '' : 's'}`}
                  >
                    {m.cases > 0 && <em>{m.cases}</em>}
                  </span>
                  <span
                    className="admin-months__bar admin-months__bar--clients"
                    style={{ height: `${(m.clients / monthMax) * 100}%` }}
                    title={`${m.clients} new client${m.clients === 1 ? '' : 's'}`}
                  >
                    {m.clients > 0 && <em>{m.clients}</em>}
                  </span>
                </div>
                <span className="admin-months__label">{monthLabel(m.month)}</span>
              </div>
            ))}
          </div>

          <div className="admin-months__legend">
            <span><i className="admin-months__dot admin-months__dot--cases" /> Cases</span>
            <span><i className="admin-months__dot admin-months__dot--clients" /> Clients</span>
          </div>
        </div>
      </div>
    </>
  )
}

function Stat({ label, value }) {
  return (
    <div className="stat-card">
      <p className="admin__stat-label">{label}</p>
      <p className="admin__stat-value">{value == null ? '—' : count(value)}</p>
    </div>
  )
}
