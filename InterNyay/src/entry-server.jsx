import { renderToString } from 'react-dom/server'
import LandingPage from './pages/LandingPage'

export function renderLanding() {
  return renderToString(<LandingPage onSignIn={() => {}} onRegister={() => {}} />)
}
