import { useId, useMemo } from 'react'
import useSessionState from '../../hooks/useSessionState'
import { groupByYearMonth } from '../../utils/archiveUtils'
import ArchiveHead from './ArchiveHead'

export default function ArchiveTree({ items, getDate, forceOpen = false, defaultMonth, renderItems, stateKey }) {
  const tree = useMemo(() => groupByYearMonth(items, getDate), [items, getDate])
  const fallbackId = useId()
  const [overrides, setOverrides] = useSessionState(`archive_${stateKey ?? fallbackId}`, {})

  const allKeys = useMemo(() => {
    const keys = []
    tree.forEach(year => {
      keys.push(year.key)
      year.months.forEach(month => {
        keys.push(month.key)
      })
    })
    return keys
  }, [tree])
  const setAll = open => setOverrides(Object.fromEntries(allKeys.map(k => [k, open])))

  const defaults = useMemo(() => {
    const keys = new Set()
    const wanted = defaultMonth
      ? tree.find(y => y.months.some(m => m.key === defaultMonth))
      : null
    const year = wanted || tree[0]
    const month = wanted ? wanted.months.find(m => m.key === defaultMonth) : year?.months[0]
    if (year) keys.add(year.key)
    if (month) keys.add(month.key)
    return keys
  }, [tree, defaultMonth])

  const isOpen = key => forceOpen || (key in overrides ? overrides[key] : defaults.has(key))
  const toggle = key => setOverrides(o => ({ ...o, [key]: !isOpen(key) }))

  return (
    <div className="archive">
      {!forceOpen && allKeys.length > 2 && (
        <div className="archive__tools">
          <button type="button" className="btn-outline btn-outline--sm" onClick={() => setAll(true)}>Expand all</button>
          <button type="button" className="btn-outline btn-outline--sm" onClick={() => setAll(false)}>Collapse all</button>
        </div>
      )}

      {tree.map(year => {
        const yearKey = year.key
        const yearOpen = isOpen(yearKey)

        return (
          <section key={year.key} className="archive__year">
            <ArchiveHead level="year" open={yearOpen} label={year.label} count={year.count} onToggle={() => toggle(yearKey)} />

            {yearOpen && (
              <div className="archive__body">
                {year.months.map(month => {
                  const monthKey = month.key
                  const monthOpen = isOpen(monthKey)

                  return (
                    <div key={month.key} className="archive__month">
                      <ArchiveHead level="month" open={monthOpen} label={month.label} count={month.count} onToggle={() => toggle(monthKey)} />

                      {monthOpen && (
                        <div className="archive__body">
                          {renderItems(month.items)}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
