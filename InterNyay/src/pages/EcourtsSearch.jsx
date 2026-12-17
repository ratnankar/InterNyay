import { useState } from 'react'
import useSessionState from '../hooks/useSessionState'
import CaseSearch from '../components/ecourts/CaseSearch'
import CauseListSearch from '../components/ecourts/CauseListSearch'
import Icon from '../components/common/Icon'
import '../styles/pages/ecourts.css'

const TABS = [['case', 'Case Status', 'search'], ['list', 'Cause List', 'court']]

export default function EcourtsSearch() {
  const [tab, setTab] = useSessionState('ecs.tab', 'case')
  const [picked, setPicked] = useState(null)

  const viewCase = cnr => { setPicked({ cnr, at: Date.now(), back: { tab: 'list', label: 'Back to Cause List' } }); setTab('case') }

  return (
    <div className="ecs-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">eCourts Search</h1>
          <p className="page-subtitle">Search a case by CNR, party, number, advocate, FIR or act, or read the cause list of any district court</p>
        </div>
      </div>

      <div className="ecs-tabs" role="tablist">
        {TABS.map(([id, label, icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} aria-pressed={tab === id}
            className={`qa-filter-btn ecs-tab${tab === id ? ' active' : ''}`} onClick={() => setTab(id)}>
            <Icon name={icon} /> {label}
          </button>
        ))}
      </div>

      <div hidden={tab !== 'case'}><CaseSearch picked={picked} onTab={setTab} /></div>
      <div hidden={tab !== 'list'}><CauseListSearch onViewCase={viewCase} /></div>
    </div>
  )
}
