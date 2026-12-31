import { useState } from 'react'

export default function useSeeMore(items, resetKey = '', step = 20, minCount = 0, opts = {}) {
  const { columns = 1, groupOf } = opts
  const rowStep = columns > 1 ? Math.ceil(step / columns) * columns : step
  const [state, setState] = useState({ key: resetKey, count: rowStep })
  if (state.key !== resetKey) setState({ key: resetKey, count: rowStep })

  const settle = n => {
    let c = n
    if (columns > 1) c = Math.ceil(c / columns) * columns
    if (groupOf) {
      while (c > 0 && c < items.length && groupOf(items[c - 1]) === groupOf(items[c])) c++
    }
    return Math.min(c, items.length)
  }

  const base = state.key === resetKey ? state.count : rowStep
  const count = settle(Math.max(base, minCount))

  return {
    visible: items.slice(0, count),
    remaining: Math.max(items.length - count, 0),
    showMore: () => setState({ key: resetKey, count: count + rowStep }),
  }
}
