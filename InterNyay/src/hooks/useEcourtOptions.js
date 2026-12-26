import { useEffect, useMemo, useState } from 'react'
import api from '../services/api'
import { getErrorMessage } from '../utils/errorMessages'
import { savedList, saveList } from '../utils/ecourtSaved'

// A list seen before is shown at once and fetched again behind the scenes
export default function useEcourtOptions(params, attempt) {
  const key = params ? JSON.stringify(params) : ''
  const [state, setState] = useState({ key: '', attempt, rows: [], error: '' })
  const before = useMemo(() => (key ? savedList(`options.${key}`) : null), [key])

  useEffect(() => {
    if (!key) return undefined
    let alive = true
    api.caseSearch.options(JSON.parse(key))
      .then(rows => {
        if (!alive) return
        const list = Array.isArray(rows) ? rows : []
        saveList(`options.${key}`, list)
        setState({ key, attempt, rows: list, error: '' })
      })
      .catch(e => {
        if (alive) setState({ key, attempt, rows: before || [], error: before ? '' : getErrorMessage(e, 'Could not load the list from eCourts') })
      })
    return () => { alive = false }
  }, [key, attempt])

  const current = state.key === key
  const fetching = !!key && !(current && state.attempt === attempt)
  const rows = !key ? [] : current ? state.rows : before || []
  return {
    rows,
    error: key && current ? state.error : '',
    loading: fetching && rows.length === 0,
    fetching,
  }
}
