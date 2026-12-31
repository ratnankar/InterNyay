import LegalPage from './pages/LegalPage'
import { createBrowserRouter, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import App from './App'
import PageGate from './routes/PageGate'
import RouteError from './routes/RouteError'
import { AdminArea, PublicOnly, RequireAuth, useSessionRole } from './routes/guards'
import { fillFormPath, destinationAfterLogin, NAV_SLUGS } from './routes/paths'
import { useApp } from './context/AppContext'

import LandingPage        from './pages/LandingPage'
import {
  AuthPage, AppLayout, Dashboard, Cases, EcourtsSearch, CorporateHub, AllottedCases, Clients, TransactionHistory, Expenses, Attendance, NotificationsPage, Documents, MiscApplications,
  LegalForms, TodoList, CourtFeeCalculator, QuickAccess, JudgesOnLeave, ContactUs, Profile, MyPlan, Admin, FillFormPage,
} from './routes/lazy'
import { MISC_APP_NAME } from './constants/data'
import NotFound           from './pages/NotFound'

function RootIndex() {
  const { loggedIn } = useApp()
  const role = useSessionRole()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const legacyForm = params.get('fillForm')
  if (legacyForm) return <Navigate to={fillFormPath(legacyForm, params.get('caseId'))} replace />
  if (loggedIn) return <Navigate to={destinationAfterLogin(null, role)} replace />
  return <LandingPage onSignIn={() => navigate('/login')} onRegister={() => navigate('/register')} />
}

function AuthRoute() {
  const navigate = useNavigate()
  return <AuthPage onBack={() => navigate('/')} />
}

function FillRoute() {
  const { formId } = useParams()
  const [params] = useSearchParams()
  return <FillFormPage formId={formId} caseId={params.get('caseId') || ''} />
}

function LegacyRedirect({ to }) {
  const { search, hash } = useLocation()
  return <Navigate to={`${to}${search}${hash}`} replace />
}

const page = (id, Component) => <PageGate id={id}><Component /></PageGate>

const routes = [
  {
    element: <App />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <RootIndex /> },
      { path: 'home', element: <Navigate to="/" replace /> },
      { path: 'terms',   element: <LegalPage />, handle: { title: 'Terms of Service' } },
      { path: 'privacy', element: <LegalPage />, handle: { title: 'Privacy Policy' } },
      ...Object.entries(NAV_SLUGS).map(([oldPath, slug]) => ({ path: oldPath, element: <LegacyRedirect to={`/${slug}`} /> })),

      {
        element: <PublicOnly />,
        children: [
          { path: 'login',           element: <AuthRoute />, handle: { title: 'Sign in' } },
          { path: 'register',        element: <AuthRoute />, handle: { title: 'Create account' } },
          { path: 'forgot-password', element: <AuthRoute />, handle: { title: 'Reset password' } },
          { path: 'corporate-login',           element: <AuthRoute />, handle: { title: 'Corporate sign in' } },
          { path: 'corporate-register',        element: <AuthRoute />, handle: { title: 'Corporate registration' } },
          { path: 'corporate-forgot-password', element: <AuthRoute />, handle: { title: 'Reset password' } },
        ],
      },

      {
        path: 'admin',
        element: <AdminArea />,
        children: [
          { path: ':tab?',   element: <Admin />,   handle: { title: 'Admin Console' } },
          { path: 'profile', element: <Profile />, handle: { title: 'Profile' } },
          { path: '*',       element: <Navigate to="/admin" replace /> },
        ],
      },

      {
        element: <RequireAuth />,
        children: [
          { path: 'forms/fill/:formId', element: <FillRoute />, handle: { keepTitle: true } },
          {
            element: <AppLayout />,
            children: [
              { path: 'dashboard',     element: page('dashboard', Dashboard),            handle: { title: 'Dashboard' } },
              { path: 'ecourts',       element: page('ecourts', EcourtsSearch),          handle: { title: 'eCourts Search' } },
              { path: 'cases/:caseId?',     element: page('cases', Cases),               handle: { title: 'Cases' } },
              { path: 'clients/:clientId?',  element: page('clients', Clients),          handle: { title: 'Clients' } },
              { path: 'transactions',  element: page('transactions', TransactionHistory), handle: { title: 'Transactions' } },
              { path: 'expenses',      element: page('expenses', Expenses),              handle: { title: 'Expenses' } },
              { path: 'attendance',    element: page('attendance', Attendance),            handle: { title: 'Attendance' } },
              { path: 'notifications', element: page('notifications', NotificationsPage), handle: { title: 'Notifications' } },
              { path: 'documents',     element: page('documents', Documents),            handle: { title: 'Documents' } },
              { path: 'misc-applications', element: page('miscapps', MiscApplications), handle: { title: MISC_APP_NAME.full } },
              { path: 'forms',         element: page('forms', LegalForms),               handle: { title: 'Legal Forms' } },
              { path: 'todos',         element: page('todos', TodoList),                 handle: { title: 'To-Do List' } },
              { path: 'calculator',    element: page('calculator', CourtFeeCalculator),  handle: { title: 'Fee Calculator' } },
              { path: 'quick-access',  element: page('quickaccess', QuickAccess),        handle: { title: 'Quick Access' } },
              { path: 'judges-on-leave', element: page('judgeleave', JudgesOnLeave),       handle: { title: 'Judges on Leave' } },
              { path: 'contact',       element: page('contact', ContactUs),              handle: { title: 'Contact Us' } },
              { path: 'profile',       element: page('profile', Profile),                handle: { title: 'Profile' } },
              { path: 'corporate',    element: page('corporate', CorporateHub),         handle: { title: 'Corporate Hub' } },
              { path: 'allotted-cases', element: page('allotted', AllottedCases),       handle: { title: 'Allotted Cases' } },
              { path: 'my-plan',       element: page('myplan', MyPlan),                  handle: { title: 'My Plan' } },
              { path: '*',             element: <NotFound embedded />,                            handle: { title: 'Page not found' } },
            ],
          },
        ],
      },
    ],
  },
]

const basename = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '') || '/'

const router = createBrowserRouter(routes, {
  basename,
  future: {
    v7_relativeSplatPath: true,
    v7_fetcherPersist: true,
    v7_normalizeFormMethod: true,
    v7_partialHydration: true,
    v7_skipActionErrorRevalidation: true,
  },
})

export default router
