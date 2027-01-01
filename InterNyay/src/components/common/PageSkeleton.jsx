import { useLocation } from 'react-router-dom'
import usePersistedState from '../../hooks/usePersistedState'
import { parseNavPath } from '../../routes/paths'
import {
  AssociateRows, Bar, Btn, CaseCards, ClientCards, DocGroups, Field, FormCards, HearingCards, JudgeRows, Loading,
  MessageRows, MonthGrid, NotificationArchive, NotificationRows, PersonRows, SearchField, Select, TableRows, TodoItems,
} from './Skeletons'
import '../../styles/pages/ecourts.css'

const times = (n, render) => Array.from({ length: n }, (_, i) => render(i))

function Header({ subtitle = true, className = '', back = false, children }) {
  return (
    <div className={`page-header${className ? ` ${className}` : ''}`}>
      <div>
        {back && <span className="notif-page__back"><Bar w={99} className="sk-bar--court" /></span>}
        <h1 className="page-title"><Bar w={99} className="sk-bar--title" /></h1>
        {subtitle && <p className="page-subtitle"><Bar w={80} /></p>}
      </div>
      {children}
    </div>
  )
}

const Gold = () => <Btn className="btn-gold" w={99} />

function Chips({ n, className = 'case-filters' }) {
  return <div className={className}>{times(n, i => <span key={i} className={`sk-filter${i % 3 === 1 ? ' sk-filter--wide' : ''}`} />)}</div>
}

function Stats({ n, className = 'txn-summary-row' }) {
  return (
    <div className={className}>
      {times(n, i => <div key={i} className="stat-card"><p className="stat-card__label"><Bar w={40} /></p><p className="stat-card__value"><Bar w={20} /></p></div>)}
    </div>
  )
}

const Title = () => <h3 className="section-title"><Bar w={99} className="sk-bar--name" /></h3>

function DashboardPage() {
  return (
    <div>
      <div className="page-header page-header--hero">
        <div className="page-header__main">
          <h1 className="page-title page-title--one-line"><Bar w={99} className="sk-bar--title" /></h1>
          <p className="page-subtitle"><Bar w={99} className="sk-bar--name" /></p>
        </div>
      </div>
      <div className="dashboard__grid">
        <div className="dashboard__main">
          <div className="card hearings-panel">
            <div className="hearings-panel__header"><h2 className="section-title"><Bar w={99} className="sk-bar--name" /></h2><span className="sk-chip" /></div>
            <HearingCards n={5} />
          </div>
        </div>
        <div className="dashboard__side">
          <div className="card calendar">
            <MonthGrid />
            <div className="calendar__cross-box">
              <Btn className="btn-outline btn-outline--sm calendar__cross-btn" />
              <Btn className="btn-outline btn-outline--sm calendar__cross-btn" />
            </div>
          </div>
          <div className="card notifications-panel">
            <div className="notifications-panel__header"><h2 className="section-title"><Bar w={99} className="sk-bar--name" /></h2></div>
            <div className="notifications-panel__toolbar"><span className="form-input sk-field u-flex-1"><Bar w={40} /></span></div>
            <NotificationRows n={3} />
          </div>
        </div>
      </div>
    </div>
  )
}

function CasesPage() {
  const [view] = usePersistedState('cases_view', 'cards')
  return (
    <div>
      <Header className="cases-header"><div className="page-header__actions"><Btn w={99} /><Btn w={99} /><Gold /></div></Header>
      <Chips n={5} className="status-tiles case-filters" />
      <div className="list-toolbar">
        <SearchField />
        <div className="case-filter-menu"><Btn w={99} /></div>
        <div className="case-filter-menu case-filter-menu--nofile"><Btn w={99} /></div>
        <Select label wrapperClassName="sort-control sort-control--view" />
        <Select label />
      </div>
      <div className={`case-list case-list--${view}`}><CaseCards view={view} /></div>
    </div>
  )
}

function ClientsPage() {
  return (
    <div className="clients-page">
      <Header><Gold /></Header>
      <Chips n={1} className="status-tiles" />
      <div className="list-toolbar"><SearchField /><Select label /></div>
      <div className="clients-grid"><ClientCards /></div>
    </div>
  )
}

function MiscPage() {
  return (
    <div className="misc-page">
      <Header><Gold /></Header>
      <div className="misc-view-tabs"><span className="misc-view-tab"><Bar w={99} className="sk-bar--label" /></span><span className="misc-view-tab"><Bar w={99} className="sk-bar--label" /></span></div>
      <Chips n={3} />
      <div className="list-toolbar"><SearchField /></div>
      <div className="case-list"><CaseCards n={6} view="" facts={7} /></div>
    </div>
  )
}

function EcourtsPage() {
  return (
    <div className="ecs-page">
      <Header />
      <div className="ecs-tabs">{times(2, i => <span key={i} className="qa-filter-btn ecs-tab"><Bar w={99} className="sk-bar--label" /></span>)}</div>
      <div>
        <Chips n={8} className="ecs-modes" />
        <div className="card ecs-card ecs-hero">
          <div className="ecs-row"><span className="form-input ecs-input sk-field u-flex-1"><Bar w={50} /></span><Gold /></div>
          <p className="ecs-note"><Bar w={60} /></p>
        </div>
      </div>
    </div>
  )
}

function LeavePage() {
  return (
    <div>
      <Header />
      <div className="qa-panel card">
        <div className="qa-panel__body">
          <div className="leave-page">
            <div className="list-toolbar"><SearchField /></div>
            <Chips n={6} className="sk-chips sk-leave" />
            <div className="leave-cal">
              <div className="leave-cal__grid-wrap card calendar"><MonthGrid /></div>
              <div className="leave-cal__day-panel">
                <div className="qa-section-header leave-cal__day-title"><Bar w={99} className="sk-bar--name" /></div>
                <div className="qa-section-header"><Bar w={99} className="sk-bar--court" /></div>
                <JudgeRows />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function TransactionsPage() {
  return (
    <div className="txn-gate">
      <div className="card txn-gate__card">
        <div className="txn-gate__icon"><span className="sk-avatar" /></div>
        <h2 className="section-title"><Bar w={40} /></h2>
        <p className="profile-note"><Bar w={80} /></p>
        <div className="sk-pin">{times(4, i => <span key={i} />)}</div>
        <div className="form-actions u-justify-center"><Gold /></div>
      </div>
    </div>
  )
}

function AttendancePage() {
  return (
    <div>
      <Header className="attendance-head">
        <div className="attendance-header-tools"><div className="attendance-month"><Btn className="btn-outline attendance-iconbtn" /><span className="attendance-month__label"><Bar w={99} className="sk-bar--label" /></span><Btn className="btn-outline attendance-iconbtn" /></div><Btn w={99} /></div>
      </Header>
      <Stats n={5} className="txn-summary-row attendance-stats" />
      <div className="card attendance-mark">
        <div className="attendance-day"><div className="attendance-day__nav"><Btn className="btn-outline attendance-iconbtn" /><div className="attendance-day__label"><Bar w={80} /></div><Btn className="btn-outline attendance-iconbtn" /></div></div>
        <div className="attendance-mark__tools"><Btn w={99} /></div>
        <PersonRows />
      </div>
      <h3 className="section-title"><Bar w={99} className="sk-bar--name" /></h3>
      <div className="card sk-card-pad"><TableRows n={2} /></div>
    </div>
  )
}

function TodosPage() {
  return (
    <div>
      <Header><Gold /></Header>
      <Stats n={3} className="todo-stats-grid" />
      <div className="todo-filter-bar"><SearchField /><div className="todo-filters"><Select wrapperClassName="" /><Select wrapperClassName="" /></div></div>
      <div className="todo-body">
        <aside className="todo-sidebar">
          <div className="todo-sidebar__head"><p className="todo-sidebar__heading"><Bar w={99} className="sk-bar--label" /></p></div>
          <nav className="todo-sidebar__nav">{times(5, i => <div key={i} className="todo-sidebar__row"><span className="todo-sidebar__item"><Bar w={99} className="sk-bar--label" /></span></div>)}</nav>
        </aside>
        <div className="todo-main"><TodoItems /></div>
      </div>
    </div>
  )
}

function DocumentsPage() {
  return (
    <div>
      <Header className="documents__header"><div className="documents__header-actions"><Gold /><Btn w={99} /></div></Header>
      <Chips n={3} />
      <div className="card doc-filter-bar"><div className="doc-filter-row"><SearchField /><Select label wrapperClassName="doc-filter-group doc-filter-group--right" /></div></div>
      <div className="doc-groups"><DocGroups /></div>
    </div>
  )
}

function FormsPage() {
  return (
    <div>
      <Header />
      <div className="list-toolbar"><SearchField /></div>
      <FormCards />
    </div>
  )
}

function CalculatorPage() {
  return (
    <div>
      <Header />
      <div className="calculator__layout">
        <div className="calculator__left">
          <div className="card calc-step">
            <p className="calc-step__label"><Bar w={30} /></p>
            <div className="calc-type-grid">{times(7, i => <span key={i} className="sk-tile" />)}</div>
          </div>
          <div className="card calc-step">
            <p className="calc-step__label"><Bar w={30} /></p>
            <div className="calc-details-grid">{times(2, i => <div key={i}><span className="form-label"><Bar w={40} /></span><Field /></div>)}</div>
            <span className="sk-tile sk-tile--bar" />
          </div>
        </div>
        <div className="calculator__right">
          <div className="card calc-info-card">{times(12, i => <p key={i} className="calc-info-card__note-row"><Bar w={i % 3 === 2 ? 50 : 90} /></p>)}</div>
        </div>
      </div>
    </div>
  )
}

function QuickAccessPage() {
  return (
    <div>
      <Header />
      <div className="qa-cards">
        {times(8, i => (
          <div key={i} className="qa-card">
            <span className="qa-card__icon" />
            <div className="sk-grow"><p className="qa-card__label"><Bar w={99} className="sk-bar--court" /></p><p className="qa-card__sub"><Bar w={99} className="sk-bar--name" /></p></div>
          </div>
        ))}
      </div>
    </div>
  )
}

function NotificationsPage() {
  return (
    <div>
      <Header back />
      <Chips n={9} />
      <div className="list-toolbar"><SearchField /></div>
      <NotificationArchive />
    </div>
  )
}

function ProfilePage() {
  return (
    <div className="profile-page">
      <div className="page-header"><h1 className="page-title"><Bar w={99} className="sk-bar--title" /></h1></div>
      <div className="card profile-card">
        <div className="profile-card__header">
          <span className="sk-avatar sk-avatar--lg" />
          <div className="profile-card__identity"><p className="profile-card__name"><Bar w={40} /></p><p className="profile-card__email"><Bar w={60} /></p></div>
          <Btn className="btn-gold profile-card__edit-btn" w={10} />
        </div>
        <div className="profile-view-grid">{times(6, i => <div key={i} className="profile-view-item"><p className="profile-view-item__label"><Bar w={40} /></p><p className="profile-view-item__value"><Bar w={70} /></p></div>)}</div>
      </div>
      <div className="card profile-card"><Title /><p className="profile-note"><Bar w={70} /></p><Chips n={6} className="sk-chips" /><div className="form-actions u-justify-start"><Gold /></div></div>
      <div className="card profile-card"><Title /><p className="profile-note"><Bar w={90} /></p><span className="sk-tile sk-tile--bar" /></div>
      <div className="card profile-card"><Title /><AssociateRows /></div>
      <div className="card profile-card"><Title /><p className="profile-note"><Bar w={50} /></p></div>
      <div className="card profile-card"><Title /><p className="profile-note"><Bar w={70} /></p></div>
      <div className="card profile-card"><Title /><AssociateRows n={3} /></div>
      <div className="card profile-card"><Title /><AssociateRows /></div>
    </div>
  )
}

function PlanPage() {
  return (
    <div>
      <Header />
      <div className="card profile-card">
        <Title />
        <p className="profile-note"><Bar w={70} /></p>
        <div className="pricing-switch"><span className="sk-filter" /><span className="sk-filter" /></div>
        <div className="pricing-grid pricing-grid--compact">
          {times(3, i => (
            <div key={i} className="pricing-card">
              <div className="pricing-card__head"><h3 className="pricing-card__name"><Bar w={30} /></h3><p className="pricing-card__tag"><Bar w={50} /></p></div>
              <div className="pricing-card__price"><Bar w={40} /></div>
              <div className="pricing-card__seats"><Bar w={30} /></div>
              <ul className="pricing-card__features">{times(4, f => <li key={f}><Bar w={f % 2 ? 50 : 70} /></li>)}</ul>
              <Btn className="lp-btn pricing-card__cta" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function ContactPage() {
  return (
    <div>
      <Header subtitle={false} />
      <div className="contact-layout">
        <div className="card contact-card">
          <Title />
          {times(2, i => <div key={i} className="form-group"><span className="form-label"><Bar w={10} /></span><Field /></div>)}
          <div className="form-group"><span className="form-label"><Bar w={10} /></span><span className="form-input contact-textarea sk-field" /></div>
          <div className="form-group"><span className="form-label"><Bar w={10} /></span><Btn className="btn-outline btn-outline--sm" w={99} /></div>
          <div className="form-actions"><Gold /></div>
        </div>
        <aside className="card contact-card"><Title /><MessageRows /></aside>
      </div>
    </div>
  )
}

function ExpensesPage() {
  return (
    <div>
      <Header><Gold /></Header>
      <Stats n={3} />
      <div className="exp-card exp-card--section">
        <div className="exp-card__head"><span className="sk-avatar" /><div className="exp-card__titles"><p className="exp-card__primary"><Bar w={99} className="sk-bar--name" /></p><p className="exp-card__secondary"><Bar w={99} className="sk-bar--court" /></p></div></div>
      </div>
      <div className="card txn-filters"><div className="list-toolbar"><Select label /><Chips n={3} className="sk-chips" /></div><Chips n={6} className="sk-chips" /></div>
      <div className="card txn-table-wrap"><TableRows /></div>
    </div>
  )
}

function CorporatePage() {
  return (
    <div>
      <Header />
      <Chips n={3} className="corp-tabs" />
      <div className="card corp-card">
        <p className="corp-card__title"><Bar w={20} /></p>
        <div className="corp-grid">{times(5, i => <div key={i}><span className="form-label"><Bar w={30} /></span><Field /></div>)}</div>
        <div className="corp-actions"><Gold /></div>
      </div>
      <div className="card corp-card"><p className="corp-card__title"><Bar w={20} /></p><TableRows n={3} cols={4} /></div>
    </div>
  )
}

function AllottedPage() {
  return (
    <div>
      <Header />
      <Chips n={3} className="corp-tabs" />
      <div className="card sk-card-pad"><TableRows n={5} cols={4} /></div>
    </div>
  )
}

function AdminPage() {
  return (
    <div className="admin">
      <div className="admin__header"><div><h1 className="admin__title"><Bar w={99} className="sk-bar--title" /></h1><p className="admin__subtitle"><Bar w={99} className="sk-bar--name" /></p></div></div>
      <Chips n={6} className="admin__tabs" />
      <div className="admin__toolbar"><SearchField /></div>
      <div className="card sk-card-pad"><TableRows n={8} /></div>
    </div>
  )
}

const PAGES = {
  dashboard: DashboardPage, cases: CasesPage, clients: ClientsPage, miscapps: MiscPage, ecourts: EcourtsPage, judgeleave: LeavePage,
  transactions: TransactionsPage, attendance: AttendancePage, todos: TodosPage, documents: DocumentsPage, forms: FormsPage,
  calculator: CalculatorPage, quickaccess: QuickAccessPage, notifications: NotificationsPage, profile: ProfilePage, myplan: PlanPage,
  contact: ContactPage, expenses: ExpensesPage, corporate: CorporatePage, allotted: AllottedPage, admin: AdminPage,
}

export default function PageSkeleton() {
  const { pathname } = useLocation()
  const Page = PAGES[parseNavPath(pathname).nav] || DashboardPage
  return <Loading label="Loading page"><Page /></Loading>
}
