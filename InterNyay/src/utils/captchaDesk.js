let host = null

export function registerCaptchaHost(fn) {
  host = fn
  return () => { if (host === fn) host = null }
}

export function askCaptcha(challenge) {
  if (!host) return Promise.reject(new Error('The CAPTCHA window could not be opened, please try again'))
  return host(challenge)
}

export function isCaptchaChallenge(res) {
  return !!res && res.needsCaptcha === true && !!res.challengeId
}
