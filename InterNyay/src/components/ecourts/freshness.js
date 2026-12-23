// eCourts sessions (captcha, order PDFs) expire on the server, so a remembered result is only reused for this long
export const RESULT_LIFE_MS = 25 * 60 * 1000

export const isFresh = item => !!item && Date.now() - (item.at || 0) < RESULT_LIFE_MS

export const TIMED_OUT = 'The eCourts session timed out. Type the new CAPTCHA.'

export async function restartIfExpired(answer, restart) {
  if (answer.status !== 'EXPIRED' || !restart) return answer
  const next = await restart()
  return next.status === 'CAPTCHA' ? { ...next, message: TIMED_OUT } : next
}
