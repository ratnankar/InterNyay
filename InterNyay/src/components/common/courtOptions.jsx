import { groupCourtsByState } from '../../constants/courts'

const option = c => <option key={c} value={c}>{c}</option>

export default function renderCourtOptions(courts) {
  const groups = groupCourtsByState(courts)
  if (groups.length < 2) return courts.map(option)
  return groups.map(([state, list]) => (
    <optgroup key={state || 'other'} label={state || 'All India'}>
      {list.map(option)}
    </optgroup>
  ))
}
