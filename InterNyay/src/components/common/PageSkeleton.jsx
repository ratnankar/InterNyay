export default function PageSkeleton() {
  return (
    <div className="skeleton" role="status" aria-label="Loading page">
      <div className="skeleton__head">
        <span className="skeleton__line skeleton__line--title" />
        <span className="skeleton__line skeleton__line--sub" />
      </div>
      <span className="skeleton__block skeleton__block--bar" />
      <div className="skeleton__grid">
        {[0, 1, 2, 3].map(n => <span key={n} className="skeleton__block" />)}
      </div>
    </div>
  )
}
