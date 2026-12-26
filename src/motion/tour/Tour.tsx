import { useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import {
  ArrowLeft, ArrowRight, ArrowUpRight, CheckSquare, FolderOpen, Layers, MousePointer2,
  Pause, Play, RotateCcw, Search
} from 'lucide-react'
import { href } from '../../core/routes'
import { CHAPTERS, type Chapter } from './chapters'
import { Scene } from './Scene'
import { useScenePlayer } from './player'
import './tour.css'
import './cursor.css'

const tools = [
  ['学习资料','/library',FolderOpen], ['找题','/practice',Search],
  ['智能组卷','/compose',Layers], ['考前速刷','/review',CheckSquare],
] as const

function Demo({chapter, reduced, paused, setPaused}: {
  chapter: Chapter; reduced: boolean; paused: boolean; setPaused:(value:boolean)=>void
}) {
  const player = useScenePlayer(chapter, reduced, paused)
  const playLabel = reduced ? '已减少动画' : player.done ? '重播本步' : paused ? '继续演示' : '暂停演示'
  const Playback = player.done ? RotateCcw : paused ? Play : Pause
  const toggle = () => {
    if (reduced) return
    if (player.done) { setPaused(false); player.replay() }
    else setPaused(!paused)
  }
  return <div className="xt-window" role="tabpanel" id="home-tour-panel"
    aria-labelledby={'home-tab-'+chapter.id} data-chapter={chapter.id} data-stopped={player.stopped}>
    <div className="xt-bar">
      <span className="xt-dots" aria-hidden="true"><i/><i/><i/></span>
      <span>{chapter.index} · {chapter.routeTitle}</span>
      <span className="xt-label">操作演示</span>
    </div>
    <div className="xt-stage" ref={player.stage} tabIndex={reduced ? -1 : 0}
      role="group" aria-label={chapter.title+'操作示意'} aria-describedby="tour-caption"
      aria-keyshortcuts={reduced ? undefined : 'Space'}
      onKeyDown={event=>{
        if (!reduced && event.key === ' ') {
          event.preventDefault()
          if (!event.repeat) toggle()
        }
      }}>
      <div key={player.playId} aria-hidden="true" className="xt-scene">
        <Scene id={chapter.id} active={player.active} />
      </div>
      <div ref={player.ripple} className="xt-ripple" aria-hidden="true" />
      <div ref={player.cursor} className="xt-pointer" aria-hidden="true">
        <MousePointer2 size={24} strokeWidth={1.8} fill="currentColor" stroke="white"/>
      </div>
    </div>
    <div className="xt-meter" aria-hidden="true"><i ref={player.meter} /></div>
    <div className="xt-caption">
      <span id="tour-caption">{player.caption}</span>
      <button className="xt-play" type="button" disabled={reduced} onClick={toggle}
        aria-label={playLabel} title={playLabel}>
        <Playback size={16} aria-hidden="true" />
      </button>
    </div>
  </div>
}

const count = CHAPTERS.length
const viewport = () => ({ width:innerWidth, height:innerHeight, fits:innerWidth >= 1100 && innerHeight >= 680 })
type ReadingPosition = { width:number; height:number; pinned:boolean; centre:number; fraction:number }
interface TourProps {
  reducedMotion: boolean
  onReplay: () => void
  sectionRef: RefObject<HTMLElement | null>
}

export function Tour({reducedMotion, onReplay, sectionRef}: TourProps) {
  const [index, select] = useState(0)
  const [paused, setPaused] = useState(false)
  const [size, setSize] = useState(viewport)
  const pinned = size.fits && !reducedMotion
  const position = useRef<ReadingPosition | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const chapter = CHAPTERS[index]

  useLayoutEffect(() => {
    const measure = () => setSize(viewport())
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize',measure)
  }, [])

  useLayoutEffect(() => {
    const section = sectionRef.current
    const panel = screen.current
    const stage = panel?.querySelector<HTMLElement>('.xt-window')
    if (!section || !panel || !stage) return
    // A tall zoomed-in layout must stay scrollable. A resize can opt back into sticky mode.
    if (pinned && panel.scrollHeight > panel.clientHeight + 2) {
      setSize(value=>({...value,fits:false}))
      return
    }
    const last = position.current
    const {width, height} = size
    // Resize changes the number of scroll pixels per chapter. Restore the scene being
    // watched before interpreting the new offset. Never pull the hero or footer into the tour.
    if (last && scrollY > 0 && (last.pinned !== pinned || last.width !== width || (pinned && last.height !== height))) {
      if (pinned) {
        const box = section.getBoundingClientRect()
        const fraction = last.pinned && Math.floor(last.fraction * count) === index
          ? Math.max((index+.01)/count, Math.min((index+.99)/count,last.fraction))
          : (index+.5)/count
        window.scrollTo({top:scrollY+box.top+(box.height-panel.offsetHeight)*fraction, behavior:'instant'})
      } else {
        const box = stage.getBoundingClientRect()
        const centre = box.height >= height * .7 ? .5 : Math.max(.35, Math.min(.6, last.centre))
        window.scrollTo({top:scrollY+box.top+box.height/2-height*centre, behavior:'instant'})
      }
    }
    let frame = 0
    const read = () => {
      frame = 0
      if (innerWidth !== width || innerHeight !== height) return
      const box = section.getBoundingClientRect()
      const canvas = stage.getBoundingClientRect()
      const centre = (canvas.top+canvas.height/2)/height
      const fraction = pinned ? -box.top / Math.max(1,box.height-panel.offsetHeight) : 0
      position.current = centre >= 0 && centre <= 1 ? {width,height,pinned,centre,fraction} : null
      if (pinned) {
        const next = Math.min(count-1, Math.max(0,Math.floor(fraction*count)))
        if (next !== index) select(next)
      }
    }
    const queue = () => { if (!frame) frame=requestAnimationFrame(read) }
    read()
    window.addEventListener('scroll',queue,{passive:true})
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll',queue)
    }
  }, [pinned, sectionRef, size, index])

  function goTo(next:number, focus=false) {
    const target = (next+count)%count
    const section = sectionRef.current
    if (pinned && section && screen.current) {
      const rect = section.getBoundingClientRect()
      const travel = rect.height - screen.current.offsetHeight
      // Choose the centre of the band. Native wheel/touch scrolling is never captured.
      window.scrollTo({top:window.scrollY+rect.top+travel*(target+.5)/count, behavior:'instant'})
    }
    select(target)
    if (focus) track.current?.querySelectorAll('button')[target]?.focus({preventScroll:true})
  }
  function keyboard(event:KeyboardEvent<HTMLButtonElement>, i:number) {
    const targets:Record<string,number> = { ArrowRight:i+1, ArrowDown:i+1, ArrowLeft:i-1, ArrowUp:i-1, Home:0, End:count-1 }
    if (!Object.hasOwn(targets,event.key)) return
    event.preventDefault()
    goTo(targets[event.key],true)
  }

  return <section ref={sectionRef} className={'home-tour x-tour'+(pinned ? ' is-pinned' : '')}
    aria-labelledby="home-tour-heading" data-paused={paused || reducedMotion}>
    <div className="xt-screen" ref={screen}>
      <div className="xt-inner">
        <div className="xt-heading">
          <h2 id="home-tour-heading" tabIndex={-1}>学习路径导览</h2>
          <button type="button" className="xt-replay" onClick={onReplay}>
            <RotateCcw size={14} aria-hidden="true"/>重放入场
          </button>
        </div>
        <div className="xt-body">
          <div className="xt-tabs" ref={track} role="tablist" aria-label="五步学习路径">
            {CHAPTERS.map((item,i)=><button key={item.id} className="xt-tab" type="button"
              role="tab" id={'home-tab-'+item.id} aria-selected={i===index} aria-controls="home-tour-panel"
              tabIndex={i===index ? 0 : -1} onClick={()=>goTo(i)} onKeyDown={event=>keyboard(event,i)}>
              <span aria-hidden="true">{item.index}</span>{item.title}
            </button>)}
          </div>
          <Demo key={'demo-'+chapter.id} chapter={chapter} reduced={reducedMotion} paused={paused} setPaused={setPaused}/>
          <div className="xt-copy" key={chapter.id}>
            <div className="xt-index" aria-hidden="true">{chapter.index} <span>/ 05</span></div>
            <h3>{chapter.title}</h3>
            <p>{chapter.summary}</p>
            <div className="xt-actions">
              <a className="xt-primary" href={href(chapter.path)}>
                {chapter.actionLabel}<ArrowRight size={16} aria-hidden="true"/>
              </a>
              {chapter.secondaryPath && <a className="xt-secondary" href={href(chapter.secondaryPath,chapter.secondaryParams)}>
                {chapter.secondaryLabel}<ArrowUpRight size={15} aria-hidden="true"/>
              </a>}
            </div>
          </div>
        </div>
        <div className="xt-foot">
          <span className="xt-tip">{pinned ? '滚动切换步骤' : '点选步骤查看演示'}</span>
          <div className="xt-paging">
            <button type="button" aria-label="上一步" onClick={()=>goTo(index-1)}><ArrowLeft size={17} aria-hidden="true"/></button>
            <span aria-live="polite">{chapter.index} / 05</span>
            <button type="button" aria-label="下一步" onClick={()=>goTo(index+1)}><ArrowRight size={17} aria-hidden="true"/></button>
          </div>
        </div>
        <nav className="xt-quick" aria-label="快捷工具入口">
          {tools.map(([label,path,Icon])=><a key={path} href={href(path)}>
            <Icon size={19} aria-hidden="true"/><span>{label}</span><ArrowUpRight size={15} aria-hidden="true"/>
          </a>)}
        </nav>
      </div>
    </div>
  </section>
}
