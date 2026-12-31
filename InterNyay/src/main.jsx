import React from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import router from './router'
import { reloadOnce } from './utils/chunkError'
import { watchForUpdates } from './utils/appUpdate'
import './styles/base/fonts.css'
import './index.css'
import { stackTables } from './utils/stackTables'
import { compactButtons } from './utils/compactButtons'
import { mobileKeyboard } from './utils/mobileKeyboard'
import { trackKeyboard } from './utils/keyboardState'
import { touchStrips } from './utils/touchStrips'
import { swipeDismiss } from './utils/swipeDismiss'
import { springPopups } from './utils/springPopups'
import { printLight } from './utils/printLight'

window.addEventListener('vite:preloadError', event => { if (reloadOnce()) event.preventDefault() })

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RouterProvider router={router} future={{ v7_startTransition: true }} />
  </React.StrictMode>
)

stackTables()

compactButtons()
trackKeyboard()
mobileKeyboard()

touchStrips()
swipeDismiss()
springPopups()
printLight()
if (import.meta.env.PROD) watchForUpdates()
