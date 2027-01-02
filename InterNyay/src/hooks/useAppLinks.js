import { useEffect, useState } from 'react'
import { MOBILE_APPS, withLinks } from '../constants/appLinks'
import { publicApi } from '../services/api'

let latest = MOBILE_APPS

export default function useAppLinks() {
  const [apps, setApps] = useState(latest)

  useEffect(() => {
    let active = true
    publicApi.appLinks()
      .then(saved => {
        latest = withLinks(MOBILE_APPS, saved)
        if (active) setApps(latest)
      })
      .catch(() => {})
    return () => { active = false }
  }, [])

  return apps
}

useAppLinks.publish = saved => { latest = withLinks(MOBILE_APPS, saved) }
