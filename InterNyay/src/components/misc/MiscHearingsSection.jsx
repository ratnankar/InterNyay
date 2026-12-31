import { MISC_APP_NAME } from '../../constants/data'
import useSessionState from '../../hooks/useSessionState'
import { isDisposed, statusSlug } from './miscUtils'
import MiscHearingPanel from './MiscHearingPanel'
import Chevron from '../common/Chevron'
import Icon from '../common/Icon'

export default function MiscHearingsSection({ caseId, apps, onChange }) {
  const [open, setOpen] = useSessionState(`misc_hearings_open_${caseId}`, false)

  if (!apps.length) return null

  return (
    <div className={`exp-card misc-hearings${open ? ' exp-card--open' : ''}`}>
      <button type="button" className="exp-card__head" aria-expanded={open} onClick={() => setOpen(v => !v)}>
        <div className="exp-card__avatar"><Icon name="folders" /></div>
        <div className="exp-card__titles">
          <p className="exp-card__primary">{MISC_APP_NAME.short} Hearings</p>
          <p className="exp-card__secondary">{apps.length} application{apps.length === 1 ? '' : 's'}</p>
        </div>
        <span className="exp-card__arrow"><Chevron open={open} /></span>
      </button>

      {open && (
        <div className="exp-card__body misc-hearings__list">
          {apps.map(a => (
            <div key={a.id} className="misc-hearings__app">
              <div className="misc-hearings__head">
                <span className="misc-hearings__name">{a.applicationType}</span>
                <span className={`misc-status misc-status--${statusSlug(a.status)}`}>{a.status}</span>
                {isDisposed(a) && a.disposalOutcome && (
                  <span className={`misc-status misc-status--${statusSlug(a.disposalOutcome)}`}>{a.disposalOutcome}</span>
                )}
              </div>
              <MiscHearingPanel app={a} onChange={onChange} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
