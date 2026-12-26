import { useEffect, useState, type RefObject } from 'react'
import { motion } from './timeline'

const examples = {
  materials: ['搜课程名称', '搜原卷和讲义'],
  exams: ['搜知识点', '按题型查找']
}
const hint = motion.ambient.hint

/** Only the decorative overlay is typed. The input keeps its real placeholder and accessible name. */
export function useHint(scope:keyof typeof examples, active:boolean) {
  const [text, show] = useState<string | null>(null)
  useEffect(() => {
    show(null)
    if (!active) return
    let index = 0, count = 0
    let timer = window.setTimeout(type, hint.start)
    function type() {
      const word = examples[scope][index]
      show(word.slice(0, ++count))
      const done = count === word.length
      timer = window.setTimeout(done ? erase : type, done ? hint.hold : hint.type)
    }
    function erase() {
      show(examples[scope][index].slice(0, --count))
      if (!count) index = (index + 1) % examples[scope].length
      timer = window.setTimeout(count ? erase : type, count ? hint.erase : hint.gap)
    }
    return () => window.clearTimeout(timer)
  }, [scope, active])
  return active ? text : null
}

/** Coalesce pointer input once per frame. CSS handles depth and easing. */
export function useBreeze(frame:RefObject<HTMLElement | null>, active:boolean) {
  useEffect(() => {
    const el = frame.current
    if (!active || !el) return
    const fine = window.matchMedia('(hover:hover) and (pointer:fine)')
    const cap = motion.limits.decorativePointerPx
    let x = 0, y = 0, id = 0
    const paint = () => {
      el.style.setProperty('--wind-x', x.toFixed(2)+'px')
      el.style.setProperty('--wind-y', y.toFixed(2)+'px')
      id = 0
    }
    function drift(a:number, b:number) {
      x = a
      y = b
      if (!id) id = requestAnimationFrame(paint)
    }
    const move = (event:PointerEvent) => {
      if (!fine.matches || event.pointerType !== 'mouse') return
      const rect = el.getBoundingClientRect()
      const offset = (v:number) => Math.max(-1, Math.min(1, 2*v-1)) * cap
      drift(offset((event.clientX-rect.left)/rect.width), offset((event.clientY-rect.top)/rect.height))
    }
    const leave = () => drift(0,0)
    el.addEventListener('pointermove',move,{passive:true})
    el.addEventListener('pointerleave',leave)
    fine.addEventListener('change',leave)
    return () => {
      cancelAnimationFrame(id)
      el.removeEventListener('pointermove',move)
      el.removeEventListener('pointerleave',leave)
      fine.removeEventListener('change',leave)
      el.style.removeProperty('--wind-x')
      el.style.removeProperty('--wind-y')
    }
  }, [frame, active])
}
