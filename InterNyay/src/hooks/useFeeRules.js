import { useEffect, useMemo, useState } from 'react'
import api from '../services/api'
import { buildFeeRules } from '../utils/courtFeesAct'
import { onLiveRefresh } from '../utils/liveRefresh'

export default function useFeeRules() {
  const [config, setConfig] = useState(null)
  useEffect(() => {
    let live = true
    api.feeCalculator.config()
      .then(r => { if (live && r?.config) setConfig(r.config) })
      .catch(() => {})
    const stopLive = onLiveRefresh(() => {
      api.feeCalculator.config().then(r => { if (live && r?.config) setConfig(r.config) }).catch(() => {})
    })
    return () => { live = false; stopLive() }
  }, [])
  return useMemo(() => buildFeeRules(config), [config])
}
