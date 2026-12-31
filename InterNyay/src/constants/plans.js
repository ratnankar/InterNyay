export function advocatePlans(plans = []) {
  return (plans || []).filter(p => !p.comingSoon && p.audience !== 'BUSINESS')
}

export const MONTH = 'month'
export const YEAR = 'year'

const priceKey = period => (period === YEAR ? 'priceYearly' : 'priceMonthly')
const discountKey = period => (period === YEAR ? 'discountPriceYearly' : 'discountPrice')

export function hasPrice(plan, period = MONTH) {
  const v = plan?.[priceKey(period)]
  return v !== null && v !== undefined && v !== ''
}

export function hasYearlyPlans(plans = []) {
  return (plans || []).some(p => !p.comingSoon && hasPrice(p, YEAR) && Number(p.priceYearly) > 0)
}

export function periodFor(plan, wanted = MONTH) {
  return wanted === YEAR && hasPrice(plan, YEAR) && Number(plan.priceYearly) > 0 ? YEAR : MONTH
}

export const periodSuffix = period => (period === YEAR ? '/year' : '/month')

export function discountPercent(price, discountPrice) {
  if (price === '' || price === null || price === undefined) return 0
  if (discountPrice === '' || discountPrice === null || discountPrice === undefined) return 0
  const p = Number(price)
  const d = Number(discountPrice)
  if (!(p > 0) || !(d >= 0) || d >= p) return 0
  return Math.round(((p - d) * 100) / p)
}

export function hasDiscount(plan, period = MONTH) {
  return hasPrice(plan, period) && discountPercent(plan[priceKey(period)], plan[discountKey(period)]) > 0
}

function effectivePrice(plan, period = MONTH) {
  return hasDiscount(plan, period) ? Number(plan[discountKey(period)]) : Number(plan[priceKey(period)])
}

export function priceText(plan, period = MONTH) {
  const used = periodFor(plan, period)
  if (isFreePlan(plan, used)) return ' (Free)'
  if (!hasPrice(plan)) return ''
  return ` (₹${effectivePrice(plan, used).toLocaleString('en-IN')}${periodSuffix(used)})`
}

export function isFreePlan(plan, period = MONTH) {
  if (!plan) return false
  if (period === YEAR) return !!plan.freeYearly
  return !!plan.freeMonthly || !!plan.freeYearly || (hasPrice(plan) && Number(plan.priceMonthly) === 0)
}
