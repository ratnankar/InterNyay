import { forwardRef } from 'react'
import Icon from './Icon'

const SearchInput = forwardRef(function SearchInput(
  { value, onChange, placeholder = 'Search…', wrapperClassName = '', ...rest },
  ref
) {
  return (
    <div className={`doc-search-wrap${wrapperClassName ? ` ${wrapperClassName}` : ''}`}>
      <span className="doc-search-icon"><Icon name="search" /></span>
      <input
        ref={ref}
        type="text"
        autoComplete="off"
        className="form-input doc-search-input"
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        {...rest}
      />
      {value && (
        <button type="button" className="doc-search-clear" aria-label="Clear search" onClick={() => onChange('')}>
          <Icon name="close" />
        </button>
      )}
    </div>
  )
})

export default SearchInput
