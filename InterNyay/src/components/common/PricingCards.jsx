import { useState } from 'react'
import { hasPrice, isFreePlan, hasDiscount, discountPercent, hasYearlyPlans, periodFor, periodSuffix, MONTH, YEAR } from '../../constants/plans'

export default function PricingCards({ plans = [], currentCode, onSelect, cta = 'Choose plan', compact = false, busy = false }) {
  const [billing, setBilling] = useState(MONTH)

  if (!plans.length) return null
  const showSwitch = hasYearlyPlans(plans)

  return (
    <>
    {showSwitch && (
      <div className="pricing-switch" role="group" aria-label="Billing period">
        <button type="button" className={billing === MONTH ? 'is-on' : ''} aria-pressed={billing === MONTH} onClick={() => setBilling(MONTH)}>Monthly</button>
        <button type="button" className={billing === YEAR ? 'is-on' : ''} aria-pressed={billing === YEAR} onClick={() => setBilling(YEAR)}>Yearly</button>
      </div>
    )}
    <div className={`pricing-grid${compact ? ' pricing-grid--compact' : ''}`} style={{ '--pricing-cols': plans.length }}>
      {plans.map(p => {
        const isCurrent = currentCode === p.code
        const isFeatured = !isCurrent && !!p.mostPopular
        const seats = p.associateLimit < 0
          ? 'Unlimited associates'
          : p.associateLimit === 0 ? 'No associates' : `${p.associateLimit} associate${p.associateLimit === 1 ? '' : 's'}`
        const isComingSoon = !!p.comingSoon
        const period = periodFor(p, showSwitch ? billing : MONTH)
        const isYear = period === YEAR
        const isFree = isFreePlan(p, period)
        const price = isYear ? p.priceYearly : p.priceMonthly
        const offer = isYear ? p.discountPriceYearly : p.discountPrice
        const offerPercent = isYear ? p.discountPercentYearly : p.discountPercent
        const showPrice = hasPrice(p, period)
        const discounted = showPrice && !isFree && hasDiscount(p, period)
        const freeOff = isFree && showPrice && Number(price) > 0
        const blankPriceText = isComingSoon ? 'Pricing soon' : 'Contact us'
        return (
          <div key={p.code} className={`pricing-card${isComingSoon ? ' pricing-card--soon' : ''}${isCurrent ? ' pricing-card--current' : ''}${isFeatured ? ' pricing-card--featured' : ''}`}>
            {isCurrent && <span className="pricing-card__badge pricing-card__badge--current">Current plan</span>}
            {isFeatured && !isComingSoon && <span className="pricing-card__badge">Most popular</span>}
            <div className="pricing-card__head">
              <h3 className="pricing-card__name">{p.name}</h3>
              <p className="pricing-card__tag">{p.tagline || '\u00A0'}</p>
            </div>
            <div className="pricing-card__price">
              {isFree ? (
                <>
                  {freeOff && (
                    <span className="pricing-card__price-old" aria-label={`Original price ₹${Number(price).toLocaleString('en-IN')}`}>
                      <del>₹{Number(price).toLocaleString('en-IN')}</del>
                    </span>
                  )}
                  Free
                </>
              ) : !showPrice ? <span className="pricing-card__price--tba">{blankPriceText}</span> : discounted ? (
                <>
                  <span className="pricing-card__price-old" aria-label={`Original price ₹${Number(price).toLocaleString('en-IN')}`}>
                    <del>₹{Number(price).toLocaleString('en-IN')}</del>
                  </span>
                  ₹{Number(offer).toLocaleString('en-IN')}<span>{periodSuffix(period)}</span>
                </>
              ) : <>₹{Number(price).toLocaleString('en-IN')}<span>{periodSuffix(period)}</span></>}
            </div>
            {discounted && (
              <div className="pricing-card__save">{offerPercent ?? discountPercent(price, offer)}% off</div>
            )}
            {freeOff && <div className="pricing-card__save">100% off</div>}
            <div className="pricing-card__seats">{seats}</div>
            <ul className="pricing-card__features">
              {(p.features || []).map((f, i) => <li key={i}>{f}</li>)}
            </ul>
            {isComingSoon && (
              <button type="button" className="lp-btn pricing-card__cta pricing-card__cta--outline pricing-card__cta--soon" disabled>
                Coming soon
              </button>
            )}
            {onSelect && !isCurrent && !isComingSoon && (
              <button type="button" className={`lp-btn pricing-card__cta ${isFeatured ? 'lp-btn--gold' : 'pricing-card__cta--outline'}`} disabled={busy} onClick={() => onSelect(p, period)}>
                {typeof cta === 'function' ? cta(p, period) : cta}
              </button>
            )}
          </div>
        )
      })}
    </div>
    </>
  )
}
