import mark from '../../assets/brand/mark.png'
import markLight from '../../assets/brand/mark-light.png'
import wordmark from '../../assets/brand/wordmark.png'
import wordmarkLight from '../../assets/brand/wordmark-light.png'
import lockup from '../../assets/brand/lockup.png'
import lockupDark from '../../assets/brand/lockup-dark.png'
import lockupTag from '../../assets/brand/lockup-tag.png'
import lockupTagDark from '../../assets/brand/lockup-tag-dark.png'
import '../../styles/components/brand.css'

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

const LOCKUP_SIZES = { sm: 26, md: 34, side: 46, lg: 50 }

export function BrandLogo({ size = 'md', tagline = true, className = '' }) {
  const alt = tagline ? 'InterNyay. Your chamber, in your pocket' : 'InterNyay'
  return (
    <span className={`brand-lockup ${className}`.trim()} style={{ height: LOCKUP_SIZES[size] || LOCKUP_SIZES.md }}>
      <img className="brand-on-light" src={tagline ? lockupTag : lockup} alt={alt} />
      <img className="brand-on-dark" src={tagline ? lockupTagDark : lockupDark} alt={alt} />
    </span>
  )
}
