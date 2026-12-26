import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useSite } from '../core/context'
import { parseRoute } from '../core/routes'
import { createInk, T_CLEAR } from './intro/ink'
import { chooseOpening, motion, openingClock, still } from './timeline'

const system = window.matchMedia('(prefers-reduced-motion: reduce)')
const watchMotion = (update: () => void) => {
  system.addEventListener('change', update)
  return () => system.removeEventListener('change', update)
}
const prefersQuiet = () => system.matches
const firstPage = parseRoute(window.location.hash).path
let visited = false

export function useOpening() {
  const { preferences, setPreference, notify } = useSite()
  const canvas = useRef<HTMLCanvasElement>(null)
  const hero = useRef<HTMLElement>(null)
  const reduced = useSyncExternalStore(watchMotion, prefersQuiet) || preferences.motion === 'reduce'
  const paused = preferences['motion.paused'] === '1'
  const skip = preferences['home.noIntro'] === '1'
  const [opening, change] = useState(() => chooseOpening({
    width: window.innerWidth, reduced, skip: skip || paused,
    returning: visited || firstPage !== '/' || preferences['home.introSeen'] === '1'
  }))
  const [hidden, setHidden] = useState(document.hidden)
  const [inView, setInView] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)

  const finish = useCallback(() => {
    change(still)
    setPreference('home.introSeen', '1')
  }, [setPreference])

  useLayoutEffect(() => {
    visited = true
    const frame = hero.current
    if (!frame) return
    const visibility = () => setHidden(document.hidden)
    const dialog = () => setModalOpen(Boolean(frame.querySelector('dialog[open]')))
    const observer = new MutationObserver(dialog)
    observer.observe(frame, {subtree:true, attributes:true, attributeFilter:['open']})
    const intersection = typeof IntersectionObserver === 'undefined' ? null :
      new IntersectionObserver(([entry]) => setInView(entry.isIntersecting))
    intersection?.observe(frame)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      observer.disconnect()
      intersection?.disconnect()
    }
  }, [])

  useLayoutEffect(() => {
    if (opening.phase === 'ready') return
    if (reduced) { change(still); return }
    const el = canvas.current
    let ink: ReturnType<typeof createInk> = null
    let id = 0
    let ended = false
    let previous = 0, recentSlowFrames = 0, nextDraw = 0
    const stop = () => {
      if (ended) return
      ended = true
      cancelAnimationFrame(id)
      finish()
    }
    const resize = () => {
      if (!el || !ink || ended) return
      const width = el.clientWidth, height = el.clientHeight
      const compact = innerWidth <= motion.limits.compactMax
      const limit = compact ? motion.limits.mobileDpr : motion.limits.desktopDpr
      try {
        ink.resize(width, height, Math.min(devicePixelRatio || 1, limit), compact)
      } catch { stop() }
    }
    function paint(now: number) {
      if (ended || document.hidden) return
      const { time, done } = clock.tick(now)
      if (done) { stop(); return }
      if (ink && previous && now > previous) {
        recentSlowFrames = now - previous > 1000 / motion.limits.fpsFloor + 1 ? recentSlowFrames + 1 : 0
        // Sustained frame starvation should never delay access to the search box.
        if (recentSlowFrames >= 9) { stop(); return }
      }
      previous = now
      if (ink && (now >= nextDraw || time >= T_CLEAR)) {
        try {
          ink.draw(time)
          // Avoid overdraw on 120/165 Hz displays without drifting off the CSS clock.
          const step = 1000 / 60
          nextDraw = now + step - ((now - nextDraw) % step)
          if (time >= T_CLEAR) {
            ink.dispose()
            ink = null
          }
        } catch { stop(); return }
      }
      id = requestAnimationFrame(paint)
    }
    const visibility = () => {
      cancelAnimationFrame(id)
      previous = recentSlowFrames = nextDraw = 0
      if (document.hidden) clock.pause(performance.now())
      else {
        clock.resume(performance.now())
        paint(performance.now())
      }
    }

    if (opening.phase === 'intro') {
      try { if (el) ink = createInk(el) } catch { /* The static search works without canvas. */ }
      if (!ink) { stop(); return }
      resize()
    }
    const clock = openingClock(performance.now(), opening.duration)
    visibility()

    // Interrupt the artwork without consuming the input or moving the search field in the DOM.
    const key = (event: KeyboardEvent) => {
      if (!['Shift','Meta','Alt','Control','CapsLock'].includes(event.key)) stop()
    }
    const interact = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('.home-skip-intro')) return
      stop()
    }
    const focus = (event: FocusEvent) => {
      if (event.target instanceof Element && event.target.matches('input, button, a, textarea, select')) interact(event)
    }
    const onScroll = () => { if (window.scrollY > 1) stop() }
    const controller = new AbortController()
    const opts = { capture:true, passive:true, signal:controller.signal }
    document.addEventListener('visibilitychange', visibility, opts)
    window.addEventListener('resize', resize, opts)
    window.addEventListener('keydown', key, opts)
    window.addEventListener('focusin', focus, opts)
    window.addEventListener('pointerdown', interact, opts)
    window.addEventListener('wheel', stop, opts)
    window.addEventListener('touchmove', stop, opts)
    window.addEventListener('scroll', onScroll, opts)
    window.addEventListener('pagehide', stop, opts)
    return () => {
      ended = true
      controller.abort()
      cancelAnimationFrame(id)
      ink?.dispose()
    }
  }, [opening, finish, reduced])

  function replay() {
    window.scrollTo({top:0, behavior:'instant'})
    if (reduced) { notify('已开启减少动画，首页保持静止展示'); return }
    change(chooseOpening({width:window.innerWidth, reduced, skip:false, returning:false, replay:true}))
  }

  const phase = reduced ? 'ready' : opening.phase
  const beat = opening.duration === motion.intro.mobile ? motion.intro.mobile / motion.intro.desktop : 1
  const frozen = hidden || (phase === 'ready' && (paused || !inView || modalOpen || reduced))
  return {
    hero, canvas, phase, beat, frozen, paused, reduced, finish, replay,
    togglePause() { setPreference('motion.paused', paused ? '0' : '1') }
  }
}
