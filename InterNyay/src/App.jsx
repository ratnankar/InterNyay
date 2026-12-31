import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { loadOptions } from './constants/optionsStore'
import { AppProvider, useApp } from './context/AppContext'
import ToastContainer from './components/common/ToastContainer'
import ConfirmHost from './components/common/ConfirmHost'
import CaptchaHost from './components/common/CaptchaHost'
import CameraCaptureHost from './components/common/CameraCaptureHost'
import { HomeClass, RouteTitle, ScrollToTop } from './routes/RouteEffects'
import { useDisableAutofill } from './utils/noAutofill'
import { useFullTextOnHover } from './utils/fullTextOnHover'
import { useEnterToContinue } from './utils/enterKey'
import { useModalA11y } from './utils/modalA11y'
import { useModalStickyOffset } from './utils/modalStickyOffset'
import AppBoot from './components/common/AppBoot'

function GlobalBehaviours() {
  const { loggedIn } = useApp()
  useEnterToContinue()
  useModalA11y()
  useModalStickyOffset()
  useDisableAutofill(loggedIn)
  useFullTextOnHover()
  return null
}

function useOptionsLoaded() {
  const [ready, setReady] = useState(false)
  useEffect(() => { loadOptions(3000).finally(() => setReady(true)) }, [])
  return ready
}

export default function App() {
  const optionsReady = useOptionsLoaded()
  const { pathname } = useLocation()
  const showRoute = optionsReady || pathname === '/'

  return (
    <AppProvider>
      <GlobalBehaviours />
      <HomeClass />
      <RouteTitle />
      <ScrollToTop />
      {showRoute ? (
        <Suspense fallback={<AppBoot />}>
          <Outlet />
        </Suspense>
      ) : (
        <AppBoot />
      )}
      <ToastContainer />
      <ConfirmHost />
      <CaptchaHost />
      <CameraCaptureHost />
    </AppProvider>
  )
}
