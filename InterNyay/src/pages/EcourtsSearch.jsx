import { useState } from 'react'
import CnrSearch from '../components/ecourts/CnrSearch'
import CauseListSearch from '../components/ecourts/CauseListSearch'
import Icon from '../components/common/Icon'
import '../styles/pages/ecourts.css'

const TABS = [['cnr', 'Case by CNR', 'search'], ['list', 'Cause List', 'court']]

export default function EcourtsSearch() {
  const [tab, setTab] = useState('cnr')
  const [picked, setPicked] = useState(null)

  const viewCase = cnr => { setPicked({ cnr, at: Date.now() }); setTab('cnr') }

  return (
    <div className="ecs-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">eCourts Search</h1>
          <p className="page-subtitle">Look up a case by CNR, or read the cause list of any district court</p>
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

      <div hidden={tab !== 'cnr'}><CnrSearch picked={picked} /></div>
      <div hidden={tab !== 'list'}><CauseListSearch onViewCase={viewCase} /></div>
    </div>
  )
}
