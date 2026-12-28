import { forwardRef } from 'react'

const ChipBrace = forwardRef(function ChipBrace({ path }, ref) {
  return (
    <svg ref={ref} className="chip-brace" aria-hidden="true" focusable="false">
      <path d={path} />
    </svg>
  )
})

export default ChipBrace
