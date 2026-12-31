import { useCourts, getDistricts, hasNamedDistricts } from '../../constants/courts'
import Dropdown from '../common/Dropdown'

export const firstDistrict = court => getDistricts(court)[0] || ''

export default function CourtFields({ court, district, onChange, allowNoDistrict = false }) {
  const { courtNames } = useCourts()
  return (
    <>
      <div className="form-group">
        <label className="form-label">Court</label>
        <Dropdown aria-label="Court"
          className="form-input"
          value={court}
          onChange={e => onChange({ court: e.target.value, district: firstDistrict(e.target.value) })}
        >
          {courtNames.map(c => <option key={c} value={c}>{c}</option>)}
        </Dropdown>
      </div>

      {hasNamedDistricts(court) ? (
        <div className="form-group">
          <label className="form-label">District</label>
          <Dropdown aria-label="District"
            className="form-input"
            value={district}
            onChange={e => onChange({ court, district: e.target.value })}
          >
            {allowNoDistrict && <option value="">No district</option>}
            {getDistricts(court).map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </Dropdown>
          {allowNoDistrict && !district && (
            <p className="admin__hint">No district chosen: no court number is moved into a district.</p>
          )}
        </div>
      ) : (
        <div className="form-group">
          <label className="form-label">District</label>
          <p className="admin__hint">{court} has no district of its own.</p>
        </div>
      )}
    </>
  )
}
