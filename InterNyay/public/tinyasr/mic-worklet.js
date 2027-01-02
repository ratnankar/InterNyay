class Microphone extends AudioWorkletProcessor {
  constructor() {
    super()
    this.ratio = sampleRate / 16000
    this.time = 0
    this.last = 0
    this.smoothed = 0
    this.out = []
  }

  process(inputs) {
    const input = inputs[0][0]
    if (!input) return true
    const count = input.length
    const audio = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const before = i > 0 ? input[i - 1] : this.last
      const after = i + 1 < count ? input[i + 1] : input[i]
      audio[i] = this.ratio >= 2 ? (before + input[i] + after) / 3 : input[i]
    }
    let time = this.time
    while (time < count - 1) {
      const index = Math.floor(time)
      const left = index < 0 ? this.smoothed : audio[index]
      this.out.push(left + (audio[index + 1] - left) * (time - index))
      time += this.ratio
    }
    this.time = time - count
    this.last = input[count - 1]
    this.smoothed = audio[count - 1]
    if (this.out.length >= 1600) {
      const chunk = Float32Array.from(this.out)
      this.out = []
      this.port.postMessage(chunk, [chunk.buffer])
    }
    return true
  }
}

registerProcessor('internyay-mic', Microphone)
