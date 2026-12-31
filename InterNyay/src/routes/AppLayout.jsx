import ScrollToTopButton from '../components/common/ScrollToTopButton'
import ModalScrollTopButton from '../components/common/ModalScrollTopButton'
import { Suspense, useEffect, useLayoutEffect } from 'react'
import { applyTheme } from '../utils/theme'
import { useTheme } from '../hooks/useTheme'
import { Outlet, useLocation } from 'react-router-dom'
import ErrorBoundary from '../components/common/ErrorBoundary'
import { useApp } from '../context/AppContext'
import usePlanFeatures from '../hooks/usePlanFeatures'
import Sidebar from '../components/layout/Sidebar'
import AddCaseModal from '../components/modals/AddCaseModal'
import AddClientModal from '../components/modals/AddClientModal'
import UploadDocModal from '../components/modals/UploadDocModal'
import UploadClientDocModal from '../components/modals/UploadClientDocModal'
import UploadAdvocateDocModal from '../components/modals/UploadAdvocateDocModal'
import UploadEvidenceModal from '../components/modals/UploadEvidenceModal'
import RenameDocModal from '../components/modals/RenameDocModal'
import ClientDetailModal from '../components/modals/ClientDetailModal'
import InvoiceModal from '../components/modals/InvoiceModal'
import TransactionDrawer from '../components/modals/TransactionDrawer'
import EditFeeModal from '../components/modals/EditFeeModal'
import NextHearingModal from '../components/modals/NextHearingModal'
import DocPreviewModal from '../components/common/DocPreviewModal'
import ImportantNotificationPopup from '../components/common/ImportantNotificationPopup'
import ChatWidget from '../components/chat/ChatWidget'
import useStickyBars from '../hooks/useStickyBars'
import PageSkeleton from '../components/common/PageSkeleton'

function ChatGate() {
  const { can } = usePlanFeatures()
  return can('chat_assistant') ? <ChatWidget /> : null
}

export default function AppLayout() {
  const { isAdmin, isAssociate } = useApp()
  const { pathname } = useLocation()
  useStickyBars()
  const [theme] = useTheme()
  useLayoutEffect(() => {
    applyTheme(theme)
    return () => applyTheme('light')
  }, [theme])
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    const previous = meta?.getAttribute('content')
    meta?.setAttribute('content', theme === 'dark' ? '#0a1020' : '#ffffff')
    return () => { if (meta && previous) meta.setAttribute('content', previous) }
  }, [theme])
  return (
    <div className="app-shell">
      <Sidebar />
      <main className={`app-main${!isAdmin ? ' app-main--chat' : ''}`}>
        <ErrorBoundary resetKey={pathname}>
          <Suspense key={pathname.split('/')[1]} fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <ScrollToTopButton />
      <ModalScrollTopButton />
      <ErrorBoundary fallback={null} resetKey={pathname}>
      <AddCaseModal />
      <AddClientModal />
      <UploadDocModal />
      <UploadClientDocModal />
      <UploadAdvocateDocModal />
      <UploadEvidenceModal />
      <RenameDocModal />
      <ClientDetailModal />
      {!isAssociate && (
        <>
          <TransactionDrawer />
          <InvoiceModal />
        </>
      )}
      <EditFeeModal />
      <NextHearingModal />
      <DocPreviewModal />
      <ImportantNotificationPopup />
      {!isAdmin && <ChatGate />}
      </ErrorBoundary>
    </div>
  )
}
