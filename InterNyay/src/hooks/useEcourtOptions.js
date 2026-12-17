import { useEffect, useState } from 'react'
import api from '../services/api'
import { getErrorMessage } from '../utils/errorMessages'

export default function useEcourtOptions(params, attempt) {
  const key = params ? JSON.stringify(params) : ''
  const [state, setState] = useState({ key: '', rows: [], error: '' })

  useEffect(() => {
    if (!key) return undefined
    let alive = true
    api.caseSearch.options(JSON.parse(key))
      .then(rows => { if (alive) setState({ key, rows: Array.isArray(rows) ? rows : [], error: '' }) })
      .catch(e => { if (alive) setState({ key, rows: [], error: getErrorMessage(e, 'Could not load the list from eCourts') }) })
    return () => { alive = false }
  }, [key, attempt])

  const current = state.key === key
  return {
    rows: key && current ? state.rows : [],
    error: key && current ? state.error : '',
    loading: !!key && !current,
  }
}
