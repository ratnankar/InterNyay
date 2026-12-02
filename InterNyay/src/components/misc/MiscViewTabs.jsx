export const MISC_VIEWS = ['applications', 'mediations']

const TABS = [
  ['applications', 'Applications'],
  ['mediations', 'Mediations'],
]

export default function MiscViewTabs({ view, onChange }) {
  return (
    <div className="misc-view-tabs" role="tablist" aria-label="Section">
      {TABS.map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="tab"
          aria-selected={view === value}
          className={view === value ? 'misc-view-tab misc-view-tab--active' : 'misc-view-tab'}
          onClick={() => onChange(value)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
