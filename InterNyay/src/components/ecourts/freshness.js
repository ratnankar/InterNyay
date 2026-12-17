// eCourts sessions (captcha, order PDFs) expire on the server, so a remembered result is only reused for this long
export const RESULT_LIFE_MS = 25 * 60 * 1000

export const isFresh = item => !!item && Date.now() - (item.at || 0) < RESULT_LIFE_MS
