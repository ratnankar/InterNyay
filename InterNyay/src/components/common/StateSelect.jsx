import Dropdown from './Dropdown'

export default function StateSelect({ value, states, onChange, disabled = false, placeholder = 'Select State' }) {
  return (
    <Dropdown aria-label="State" className="form-input" searchable={false} value={value} disabled={disabled}
      onChange={e => onChange(e.target.value)}>
      {!value && <option value="">{placeholder}</option>}
      {states.map(s => <option key={s} value={s}>{s}</option>)}
    </Dropdown>
  )
}
