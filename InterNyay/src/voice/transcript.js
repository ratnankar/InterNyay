const join = words => words.reduce((text, word) => text + (text && !word.join ? ' ' : '') + word.text, '')

export function createTranscript() {
  let committed = []
  let pending = []

  return {
    apply(events) {
      let ended = false
      for (const event of events) {
        if (event.type === 'commit') {
          committed = committed.concat(event.words)
          pending = []
        } else if (event.type === 'replace') {
          committed = event.words
          pending = []
        } else if (event.type === 'partial') {
          pending = [...event.open, ...event.tail]
        } else if (event.type === 'eou' && event.p > 0.5) {
          ended = true
        }
      }
      return { text: join(committed.concat(pending)).replace(/\s*(\.{3}|…)$/, '').trim(), ended }
    },
  }
}
