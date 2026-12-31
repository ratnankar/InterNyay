export function formatCurrency(n) {
  const num = Number(n) || 0
  return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 0 })
}
