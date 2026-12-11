const PATTERNS = { success: 12, error: [18, 40, 18], commit: 10, snap: 6 }

let last = 0

export function haptic(kind) {
  const now = performance.now()
  if (now - last < 60) return
  last = now
  try {
    navigator.vibrate?.(PATTERNS[kind] ?? PATTERNS.commit)
  } catch { /* vibration is not available on this device */ }
}
