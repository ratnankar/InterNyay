import useSeeMore from '../../hooks/useSeeMore'
import useGridColumns from '../../hooks/useGridColumns'
import SeeMore from './SeeMore'

export default function SeeMoreList({ items, step = 20, resetKey = '', children }) {
  const [columns, gridRef] = useGridColumns()
  const { visible, remaining, showMore } = useSeeMore(items, resetKey, step, 0, { columns })

  return (
    <>
      {children(visible, gridRef)}
      <SeeMore remaining={remaining} onClick={showMore} />
    </>
  )
}
