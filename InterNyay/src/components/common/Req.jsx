export default function Req() {
  return <span className="req-star" aria-hidden="true">*</span>
}

export function starLabel(label) {
  const text = String(label)
  return /\s\*$/.test(text)
    ? <>{text.replace(/\s\*$/, '')}<Req /></>
    : text
}
