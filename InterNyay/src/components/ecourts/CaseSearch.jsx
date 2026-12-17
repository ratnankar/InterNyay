import { useEffect, useState } from 'react'
import useSessionState from '../../hooks/useSessionState'
import CnrSearch from './CnrSearch'
import CaseStatusSearch from './CaseStatusSearch'

const MODES = [
  ['cnr', 'CNR Number'], ['party', 'Party Name'], ['caseNumber', 'Case Number'], ['filingNumber', 'Filing Number'],
  ['advocate', 'Advocate'], ['fir', 'FIR Number'], ['act', 'Act'], ['caseType', 'Case Type'],
]

export default function CaseSearch({ picked, onTab }) {
  const [mode, setMode] = useSessionState('ecs.mode', 'cnr')
  const [chosen, setChosen] = useState(null)

  useEffect(() => {
    if (!picked) return
    setChosen(picked)
    setMode('cnr')
  }, [picked])

  const viewCase = cnr => {
    const label = MODES.find(([id]) => id === mode)?.[1]
    setChosen({ cnr, at: Date.now(), back: { mode, label: `Back to ${label} results` } })
    setMode('cnr')
  }

  // Return to the search the CNR card was opened from; its results are still there
  const goBack = back => {
    if (back.tab) onTab(back.tab)
    else setMode(back.mode)
    window.scrollTo?.({ top: 0 })
  }

  return (
    <>
      <div className="ecs-modes" role="tablist" aria-label="Search by">
        {MODES.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={mode === id}
            className={`qa-filter-btn${mode === id ? ' active' : ''}`} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>
      <div hidden={mode !== 'cnr'}><CnrSearch picked={chosen} onBack={goBack} /></div>
      <div hidden={mode === 'cnr'}><CaseStatusSearch mode={mode} onViewCase={viewCase} /></div>
    </>
  )
}
