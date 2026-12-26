import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { motion } from '../timeline'
import { SCENE_MS, type Chapter } from './chapters'

/** Bind a single running chapter to its own visibility, not to the entire sticky section. */
export function useStageVisibility(ref: RefObject<HTMLElement | null>) {
  const [visible, set] = useState(false)
  useEffect(() => {
    let inside = typeof IntersectionObserver === 'undefined'
    const update = () => set(inside && !document.hidden)
    const observer = inside ? null : new IntersectionObserver(([entry]) => {
      inside = entry.intersectionRatio >= .3
      update()
    }, { threshold:[0,.3] })
    if (ref.current) observer?.observe(ref.current)
    document.addEventListener('visibilitychange', update)
    update()
    return () => {
      observer?.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [ref])
  return visible
}

type Point = {x:number;y:number}
const clamp = (n:number) => Math.min(1,Math.max(0,n))
const mix = (from:number,to:number,t:number) => from+(to-from)*t

// Work in stage pixels: the same target coordinates work at every responsive width.
// Only remeasure on a cue or resize. Never force layout or update React on each paint.
function position(stage:HTMLElement, target:string|undefined): Point {
  const rect = stage.getBoundingClientRect()
  const hit = target && stage.querySelector<SVGElement>('[data-aim="'+target+'"]')
  if (!hit) return {x:rect.width*.78,y:rect.height*.85}
  const box = hit.getBoundingClientRect()
  return {x:box.left+box.width/2-rect.left, y:box.top+box.height/2-rect.top}
}

export function useScenePlayer(chapter:Chapter, reduced:boolean, paused:boolean) {
  const stage = useRef<HTMLDivElement>(null)
  const cursor = useRef<HTMLDivElement>(null)
  const ripple = useRef<HTMLDivElement>(null)
  const meter = useRef<HTMLElement>(null)
  const elapsed = useRef(0)
  const visible = useStageVisibility(stage)
  const [beat, setBeat] = useState(0)
  const [done, finish] = useState(false)
  const [playId, restart] = useState(0)
  const stopped = paused || !visible || reduced
  const {cues} = chapter

  useLayoutEffect(() => {
    const bar = meter.current, field = stage.current, pointer = cursor.current, ring = ripple.current
    if (!bar || !field || !pointer || !ring) return
    if (reduced) {
      elapsed.current = SCENE_MS
      setBeat(cues.length-1)
      finish(true)
    }
    if (elapsed.current >= SCENE_MS) {
      bar.style.transform = 'scaleX(1)'
      pointer.style.opacity = ring.style.opacity = '0'
      return
    }

    let lastBeat = -1, aim = '', cached = false
    let from:Point, to:Point
    const paint = (t:number) => {
      bar.style.transform = 'scaleX('+clamp(t/SCENE_MS)+')'
      let current = 0, move = 0, pressedAt = -Infinity
      let previous = '', target = ''
      for (let i = 0; i < cues.length && cues[i].at<=t; i++) {
        const cue = cues[i]
        current = i
        if (cue.aim !== undefined) {
          previous = target
          target = cue.aim ?? ''
          move = cue.at
        }
        if (cue.press) pressedAt = cue.at
      }
      if (lastBeat !== current) { setBeat(current); lastBeat = current }
      if (!cached || aim !== target) {
        aim = target
        from = position(field, previous)
        to = position(field, target || previous)
        cached = true
      }
      const progress = clamp((t-move)/motion.tour.pointer)
      const v = progress*progress*(3-2*progress)
      const x = mix(from.x,to.x,v), y = mix(from.y,to.y,v)
      const down = Math.sin(Math.PI*clamp((t-pressedAt)/motion.tour.press))
      const opacity = target ? (previous ? 1 : clamp((t-move)/160)) : previous ? 1-clamp((t-move)/180) : 0
      pointer.style.opacity = String(opacity)
      pointer.style.transform = 'translate3d('+x+'px,'+y+'px,0) scale('+(1-down*.19)+')'
      const wave = clamp((t-pressedAt)/motion.tour.ripple)
      ring.style.opacity = wave < 1 ? String(.8*(1-wave)) : '0'
      if (wave<1) {
        ring.style.transform = 'translate3d('+to.x+'px,'+to.y+'px,0) translate(-50%,-50%) scale('+(.16+.84*(1-(1-wave)**3))+')'
      }
    }
    paint(elapsed.current)
    // A paused clock still needs a new pointer position when the compact SVG replaces the wide one.
    const measure = () => {
      cached = false
      if (stopped) paint(elapsed.current)
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(field)
    if (!observer) window.addEventListener('resize',measure)
    let frame = 0
    let last = performance.now()
    const run = (now:number) => {
      elapsed.current = Math.min(SCENE_MS,elapsed.current+Math.max(0,now-last))
      last = now
      paint(elapsed.current)
      if (elapsed.current < SCENE_MS) frame = requestAnimationFrame(run)
      else finish(true)
    }
    if (!stopped) frame = requestAnimationFrame(run)
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      if (!observer) window.removeEventListener('resize',measure)
    }
  },[cues, playId, reduced, stopped])

  function replay() {
    elapsed.current = 0
    finish(false)
    setBeat(0)
    restart(n=>n+1)
  }

  const active = new Set<string>()
  let caption = ''
  for (const cue of cues.slice(0, reduced ? cues.length : beat+1)) {
    if (cue.key) active.add(cue.key)
    if (cue.cap) caption = cue.cap
  }
  return {stage, cursor, ripple, meter, active, caption, done, replay, playId, stopped}
}
