import { Navigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import usePlanFeatures from '../hooks/usePlanFeatures'
import TransactionAccessGate from '../components/auth/TransactionAccessGate'

const PAGE_FEATURE = {
  transactions: 'transactions', expenses: 'office_expenses', documents: 'documents', miscapps: 'documents',
  forms: 'legal_forms', calculator: 'court_fee_calculator', corporate: 'corporate',
}

function UpgradeNotice() {
  return (
    <div className="upgrade-notice">
      <h2 className="upgrade-notice__title">Not included in your plan</h2>
      <p className="upgrade-notice__text">
        This feature isn't part of your current plan. See My Plan, or contact us to upgrade.
      </p>
    </div>
  )
}

export default function PageGate({ id, children }) {
  const { isAssociate, transactionsUnlocked, currentUser } = useApp()
  const { can } = usePlanFeatures()

  if (id === 'corporate' && (isAssociate || currentUser?.corporateId)) return <Navigate to="/dashboard" replace />
  if (id === 'allotted' && !currentUser?.corporateId) return <Navigate to="/dashboard" replace />
  if (isAssociate && id === 'transactions') return <Navigate to="/dashboard" replace />
  if (PAGE_FEATURE[id] && !can(PAGE_FEATURE[id])) return <UpgradeNotice />
  if (id === 'transactions' && !transactionsUnlocked) return <TransactionAccessGate />
  return children
}
