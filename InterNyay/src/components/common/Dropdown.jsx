import { Children, isValidElement, useEffect, useMemo, useRef, useState } from 'react'
import FloatingList, { inFloatingList } from './FloatingList'
import useFieldToggle from '../../hooks/useFieldToggle'
import Icon from './Icon'
import Chevron from './Chevron'

function optionText(children) {
  return Array.isArray(children) ? children.map(c => c ?? '').join('') : children
}

function collectOptions(children) {
  const flat = []

  Children.forEach(children, child => {
    if (!isValidElement(child)) return

    if (child.type === 'optgroup') {
      const group = child.props.label
      Children.forEach(child.props.children, opt => {
        if (!isValidElement(opt)) return
        flat.push({
          value: opt.props.value !== undefined ? String(opt.props.value) : String(optionText(opt.props.children) ?? ''),
          label: optionText(opt.props.children),
          disabled: !!opt.props.disabled,
          group,
        })
      })
      return
    }

    if (child.type === 'option') {
      flat.push({
        value: child.props.value !== undefined ? String(child.props.value) : String(optionText(child.props.children) ?? ''),
        label: optionText(child.props.children),
        disabled: !!child.props.disabled,
        icon: child.props['data-icon'],
        group: null,
      })
    }
  })

  return flat
}

function nextEnabledIndex(options, from, dir) {
  let i = from
  for (let step = 0; step < options.length; step++) {
    i += dir
    if (i < 0 || i >= options.length) return from
    if (!options[i].disabled) return i
  }
  return from
}

function useTouchScreen() {
  const query = '(pointer: coarse)'
  const [touch, setTouch] = useState(() => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(query).matches)
  useEffect(() => {
    if (!window.matchMedia) return undefined
    const mq = window.matchMedia(query)
    const onChange = () => setTouch(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return touch
}

export default function Dropdown({
  value,
  onChange,
  children,
  disabled = false,
  className = '',
  wrapperClassName = '',
  style,
  id,
  placeholder,
  searchable = true,
  touchSearch = true,
  'aria-label': ariaLabel,
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [active, setActive] = useState(-1)
  const boxRef = useRef(null)
  const typeBuf = useRef({ text: '', timer: null })
  const touch = useTouchScreen()
  const inlineTyping = searchable && !touch
  const listSearch = searchable && touch && touchSearch
  const toggleProps = useFieldToggle(open, setOpen, disabled)

  const options = useMemo(() => collectOptions(children), [children])
  const currentValue = value === undefined || value === null ? '' : String(value)
  const selected = options.find(o => o.value === currentValue)

  useEffect(() => {
    if (!open) return undefined
    const onDown = e => {
      if (boxRef.current && !boxRef.current.contains(e.target) && !inFloatingList(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [open])

  useEffect(() => {
    if (!open) { setQuery(''); setActive(-1); setSearching(false) }
  }, [open])

  useEffect(() => () => clearTimeout(typeBuf.current.timer), [])

  const shown = useMemo(() => {
    const q = searchable ? query.trim().toLowerCase() : ''
    if (!q) return options
    return options.filter(o => String(o.label ?? '').toLowerCase().includes(q))
  }, [options, query, searchable])

  function pick(option) {
    if (!option || option.disabled) return
    onChange?.({ target: { value: option.value } })
    setOpen(false)
  }

  function onKeyDown(e) {
    if (disabled) return
    if (e.key === 'Escape') { setOpen(false); return }
    if (e.key === 'Tab') { setOpen(false); return }

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) { setOpen(true); return }
      setActive(i => nextEnabledIndex(shown, i, 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) { setOpen(true); return }
      setActive(i => nextEnabledIndex(shown, i, -1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (open && active >= 0) pick(shown[active])
      else setOpen(true)
    } else if (e.key === ' ' && !open && !inlineTyping) {
      e.preventDefault()
      setOpen(true)
    } else if (!inlineTyping && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault()
      const buf = typeBuf.current
      clearTimeout(buf.timer)
      buf.text += e.key.toLowerCase()
      buf.timer = setTimeout(() => { buf.text = '' }, 700)
      const hit = shown.findIndex(o => !o.disabled && String(o.label ?? '').toLowerCase().startsWith(buf.text))
      if (!open) setOpen(true)
      if (hit >= 0) setActive(hit)
    }
  }

  function onSearchKeyDown(e) {
    if (e.key === 'Escape') { setOpen(false); return }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => nextEnabledIndex(shown, i, 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => nextEnabledIndex(shown, i, -1)) }
    else if (e.key === 'Enter') {
      e.preventDefault()
      if (active >= 0) pick(shown[active])
      else if (shown.length === 1) pick(shown[0])
    }
  }

  const rows = []
  let lastGroup = null
  shown.forEach((o, i) => {
    if (o.group && o.group !== lastGroup) rows.push({ kind: 'header', label: o.group, key: `h-${o.group}` })
    lastGroup = o.group
    rows.push({ kind: 'option', option: o, index: i, key: `${o.group || ''}::${o.value}::${i}` })
  })

  const displayValue = inlineTyping && open ? query : String(selected?.label ?? (currentValue === '' ? '' : currentValue))

  return (
    <div
      className={`picker__field dropdown${disabled ? ' dropdown--disabled' : ''}${wrapperClassName ? ` ${wrapperClassName}` : ''}${selected?.icon ? ' dropdown--icon' : ''}`}
      ref={boxRef}
      style={style}
    >
      {selected?.icon && <Icon name={selected.icon} className="dropdown__field-icon" />}
      <input
        id={id}
        className={`${className} dropdown__input`}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete={inlineTyping ? 'list' : undefined}
        aria-label={ariaLabel}
        placeholder={placeholder}
        autoComplete="off"
        disabled={disabled}
        value={displayValue}
        readOnly={!inlineTyping}
        onChange={inlineTyping ? e => { setQuery(e.target.value); setOpen(true); setActive(-1) } : undefined}
        {...toggleProps}
        onKeyDown={onKeyDown}
      />
      <span className="dropdown__chevron" aria-hidden="true"><Chevron /></span>

      {open && !disabled && (
        <FloatingList className="picker__list dropdown__list" role="listbox">
          {listSearch && (
            <div className="dropdown__search">
              {searching ? (
                <input
                  className="form-input dropdown__search-input"
                  type="text"
                  autoFocus
                  autoComplete="off"
                  placeholder="Type to search"
                  aria-label="Search the list"
                  value={query}
                  onChange={e => { setQuery(e.target.value); setActive(-1) }}
                  onKeyDown={onSearchKeyDown}
                />
              ) : (
                <button type="button" className="dropdown__search-btn" onClick={() => setSearching(true)}>
                  <Icon name="search" /> Search
                </button>
              )}
            </div>
          )}
          {rows.length === 0 && <div className="picker__empty">No matches</div>}
          {rows.map(row => row.kind === 'header'
            ? <div key={row.key} className="dropdown__group-label">{row.label}</div>
            : (
              <button
                key={row.key}
                type="button"
                role="option"
                aria-selected={row.option.value === currentValue}
                disabled={row.option.disabled}
                className={`picker__option${row.index === active ? ' picker__option--active' : ''}${row.option.value === currentValue ? ' dropdown__option--selected' : ''}`}
                ref={el => { if (el && row.index === active) el.scrollIntoView({ block: 'nearest' }) }}
                onMouseEnter={() => setActive(row.index)}
                onClick={() => pick(row.option)}
              >
                {row.option.icon && <Icon name={row.option.icon} className="dropdown__option-icon" />}
                {row.option.label}
              </button>
            ))}
        </FloatingList>
      )}
    </div>
  )
}
