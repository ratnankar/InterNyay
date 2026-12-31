import AutoLoad from './AutoLoad'

export default function SeeMore({ remaining, onClick }) {
  return <AutoLoad onLoad={onClick} active={!!remaining && remaining > 0} depKey={remaining} />
}
