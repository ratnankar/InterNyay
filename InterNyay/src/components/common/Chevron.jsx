const TURN = { down: 0, up: 180, left: 90, right: -90 }

export default function Chevron({ open = false, dir = 'down' }) {
  const turn = open ? (dir === 'down' ? TURN.up : TURN.down) : TURN[dir]
  return (
    <span className="chevron" data-turn={turn} aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false"><path d="m6 9 6 6 6-6" /></svg>
    </span>
  )
}
