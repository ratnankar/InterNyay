// The InterNyay logo: the "NI with scales" mark and the wordmark. One place for every appearance, so only the size changes.
//   sm: top bar   md: sidebar, landing nav, footer, error page   lg: sign-in and register
// Each has a second version for dark backgrounds; styles/components/brand.css decides which one shows.
import mark from '../../assets/brand/mark.png'
import markLight from '../../assets/brand/mark-light.png'
import wordmark from '../../assets/brand/wordmark.png'
import wordmarkLight from '../../assets/brand/wordmark-light.png'
import lockup from '../../assets/brand/lockup.png'
import lockupDark from '../../assets/brand/lockup-dark.png'
import lockupTag from '../../assets/brand/lockup-tag.png'
import lockupTagDark from '../../assets/brand/lockup-tag-dark.png'
import '../../styles/components/brand.css'

// Mark height and wordmark height (px) for each size, kept together so the two always stay in proportion
const BRAND_MARK_SIZES = { sm: 24, md: 28, lg: 40 }
const BRAND_WORD_SIZES = { sm: 17, md: 20, lg: 28 }

export default function BrandMark({ size = 'md', className = '' }) {
  const px = BRAND_MARK_SIZES[size] || BRAND_MARK_SIZES.md
  return (
    <span className={`brand-mark ${className}`.trim()} style={{ height: px }} aria-hidden="true">
      <img className="brand-on-light" src={mark} alt="" />
      <img className="brand-on-dark" src={markLight} alt="" />
    </span>
  )
}

export function BrandName({ size = 'md', className = '' }) {
  return (
    <span className={`brand-word ${className}`.trim()} style={{ height: BRAND_WORD_SIZES[size] || BRAND_WORD_SIZES.md }}>
      <img className="brand-on-light" src={wordmark} alt="InterNyay" />
      <img className="brand-on-dark" src={wordmarkLight} alt="InterNyay" />
    </span>
  )
}

// Full logo (mark, gold line, name and optionally "Practice Management") as one picture cut from the logo artwork,
// so spacing, line and proportions always match it. Height in px; the width follows.
const LOCKUP_SIZES = { sm: 26, md: 34, side: 40, lg: 50 }

export function BrandLogo({ size = 'md', tagline = true, className = '' }) {
  const alt = tagline ? 'InterNyay Practice Management' : 'InterNyay'
  return (
    <span className={`brand-lockup ${className}`.trim()} style={{ height: LOCKUP_SIZES[size] || LOCKUP_SIZES.md }}>
      <img className="brand-on-light" src={tagline ? lockupTag : lockup} alt={alt} />
      <img className="brand-on-dark" src={tagline ? lockupTagDark : lockupDark} alt={alt} />
    </span>
  )
}
