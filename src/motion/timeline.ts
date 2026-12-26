import settings from '../../docs/motion/motion-spec.json' with { type: 'json' }

// The storyboard and the live page use the same desktop time coordinates.
export const motion = settings
export type Phase = 'intro' | 'return' | 'ready'
export type Opening = {phase: Phase; duration: number}
export const still: Opening = {phase: 'ready', duration: 0}

interface Start {
  width: number
  reduced: boolean
  skip: boolean
  returning: boolean
  replay?: boolean
}

export function chooseOpening({width, reduced, skip, returning, replay}: Start): Opening {
  if (reduced || (skip && !replay)) return still
  if (returning && !replay) return {phase: 'return', duration: motion.intro.returning}
  return {phase: 'intro', duration: width <= motion.limits.compactMax ? motion.intro.mobile : motion.intro.desktop}
}

// Only foreground time counts. The owner disposes this clock on every skip or remount.
export function openingClock(started: number, duration: number) {
  let hiddenAt: number | null = null
  let elapsed = 0
  let last = started
  const tick = (now: number) => {
    if (hiddenAt === null) {
      elapsed = Math.min(duration, elapsed + Math.max(0, now - last))
      last = Math.max(now, last)
    }
    return {time: duration ? elapsed * motion.intro.desktop / duration : motion.intro.desktop, done: elapsed >= duration}
  }
  return {
    tick,
    pause(now: number) {
      if (hiddenAt !== null) return
      tick(now)
      hiddenAt = now
    },
    resume(now: number) {
      if (hiddenAt === null) return
      if (now - hiddenAt >= 10000) elapsed = duration
      hiddenAt = null
      last = now
    }
  }
}
