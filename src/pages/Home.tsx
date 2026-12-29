import { memo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from 'react'
import { ArrowRight, Pause, Play, RotateCcw, Search } from 'lucide-react'
import { Brand, useSite } from '../core/Site'
import { Nav } from '../shell/Chrome'
import { Tour } from '../motion/tour/Tour'
import { useOpening } from '../motion/useOpening'
import { useBreeze, useHint } from '../motion/useAmbient'
import './home.css'
import '../motion/ambient/hero.css'

type SearchScope = 'materials' | 'exams'

function PaperSheet({
  variant,
  className,
}: {
  variant:
    | 'left-near'
    | 'left-mid'
    | 'left-far'
    | 'left-deep'
    | 'right-near'
    | 'right-mid'
    | 'right-far'
    | 'right-deep'
  className: string
}) {
  return (
    <div className={`home-paper ${className}`} aria-hidden="true">
      <div className="home-paper-card">
        {variant === 'left-near' && (
          <svg
            viewBox="0 0 150 216"
            className="home-paper-svg"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="0.75" y="0.75" width="148.5" height="214.5" rx="9" fill="url(#p-ln)" stroke="#b8d9f8" strokeWidth="1.2" />
            <path d="M124 1 L149 26 L128 26 C125.8 26 124 24.2 124 22 Z" fill="#d9ecfe" opacity="0.75" />
            <rect x="14" y="14" width="32" height="16" rx="8" fill="#dbeeff" />
            <text x="30" y="25.5" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#2c5d91">
              真题
            </text>
            <rect x="52" y="17" width="46" height="4" rx="2" fill="#8cb9e5" opacity="0.75" />
            <rect x="52" y="24" width="32" height="3" rx="1.5" fill="#b7d4f0" />
            <line x1="14" y1="38" x2="136" y2="38" stroke="#c8dff6" strokeWidth="1" />
            <line x1="14" y1="41" x2="136" y2="41" stroke="#dcebfb" strokeWidth="0.7" />
            <rect x="14" y="50" width="14" height="5" rx="2.5" fill="#4f85bc" opacity="0.75" />
            <rect x="33" y="50" width="84" height="4.5" rx="2.2" fill="#8bb4dc" opacity="0.7" />
            <rect x="14" y="59" width="108" height="3.5" rx="1.7" fill="#bed7f1" />
            <circle cx="20" cy="74" r="4.2" stroke="#7aaad9" strokeWidth="1.2" />
            <rect x="29" y="72" width="34" height="3.5" rx="1.7" fill="#c1daf2" />
            <circle cx="80" cy="74" r="4.2" fill="#cfe6fc" stroke="#316497" strokeWidth="1.2" />
            <circle cx="80" cy="74" r="1.7" fill="#316497" />
            <rect x="89" y="72" width="36" height="3.5" rx="1.7" fill="#8cb6df" />
            <circle cx="20" cy="87" r="4.2" stroke="#7aaad9" strokeWidth="1.2" />
            <rect x="29" y="85" width="38" height="3.5" rx="1.7" fill="#c1daf2" />
            <circle cx="80" cy="87" r="4.2" stroke="#7aaad9" strokeWidth="1.2" />
            <rect x="89" y="85" width="30" height="3.5" rx="1.7" fill="#c1daf2" />
            <rect x="14" y="102" width="122" height="62" rx="7" fill="#f3f9ff" stroke="#cfe3f7" strokeWidth="1" />
            <line x1="28" y1="152" x2="124" y2="152" stroke="#85b2de" strokeWidth="1.1" />
            <line x1="34" y1="112" x2="34" y2="156" stroke="#85b2de" strokeWidth="1.1" />
            <path d="M34 148 C50 144 62 121 82 121 C98 121 108 139 120 146 L120 152 L34 152 Z" fill="#9bcaf6" opacity="0.28" />
            <path d="M34 148 C50 144 62 121 82 121 C98 121 108 139 120 146" stroke="#316497" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="82" y1="121" x2="82" y2="152" stroke="#6aa0d6" strokeWidth="0.9" strokeDasharray="2.5 2.5" />
            <circle cx="82" cy="121" r="2.4" fill="#316497" />
            <rect x="14" y="175" width="96" height="3.5" rx="1.7" fill="#b4d2ef" />
            <rect x="14" y="184" width="118" height="3.5" rx="1.7" fill="#cde1f6" />
            <rect x="14" y="193" width="76" height="3.5" rx="1.7" fill="#d7e8f8" />
            <rect x="64" y="203" width="22" height="2.6" rx="1.3" fill="#b8d5f1" />
            <defs>
              <linearGradient id="p-ln" x1="0" y1="0" x2="150" y2="216" gradientUnits="userSpaceOnUse">
                <stop stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="1" stopColor="#ebf5ff" stopOpacity="0.86" />
              </linearGradient>
            </defs>
          </svg>
        )}

        {variant === 'left-mid' && (
          <svg
            viewBox="0 0 134 194"
            className="home-paper-svg"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="0.75" y="0.75" width="132.5" height="192.5" rx="8" fill="url(#p-lm)" stroke="#bedaf6" strokeWidth="1.1" />
            <line x1="22" y1="12" x2="22" y2="182" stroke="#d5e7f8" strokeWidth="1" />
            <rect x="30" y="14" width="30" height="15" rx="7.5" fill="#e1f0fe" />
            <text x="45" y="24.5" textAnchor="middle" fontSize="9" fontWeight="600" fill="#316497">
              讲义
            </text>
            <rect x="66" y="18" width="48" height="4" rx="2" fill="#9bc2e8" />
            <rect x="30" y="38" width="88" height="30" rx="6" fill="#edf6ff" stroke="#cde2f7" strokeWidth="1" />
            <rect x="38" y="45" width="42" height="4" rx="2" fill="#5e93c7" opacity="0.75" />
            <rect x="38" y="54" width="68" height="3.5" rx="1.7" fill="#a8cbec" />
            <circle cx="34" cy="82" r="2.2" fill="#5c91c5" />
            <rect x="42" y="80" width="72" height="3.5" rx="1.7" fill="#9fc4e8" />
            <circle cx="34" cy="94" r="2.2" fill="#8bb7e1" />
            <rect x="42" y="92" width="62" height="3.5" rx="1.7" fill="#bdd8f2" />
            <circle cx="34" cy="106" r="2.2" fill="#8bb7e1" />
            <rect x="42" y="104" width="68" height="3.5" rx="1.7" fill="#bdd8f2" />
            <rect x="30" y="118" width="88" height="44" rx="6" fill="#f7fbff" stroke="#d4e6f8" strokeWidth="1" />
            <polygon points="44,152 68,128 84,152" stroke="#4d82b8" strokeWidth="1.3" fill="#cfe6fc" fillOpacity="0.4" />
            <line x1="68" y1="128" x2="68" y2="152" stroke="#7aaad8" strokeWidth="0.9" strokeDasharray="2 2" />
            <rect x="92" y="131" width="18" height="3.2" rx="1.6" fill="#9fc4e8" />
            <rect x="92" y="139" width="15" height="3.2" rx="1.6" fill="#c2dbf3" />
            <rect x="92" y="147" width="20" height="3.2" rx="1.6" fill="#c2dbf3" />
            <rect x="30" y="172" width="54" height="3.5" rx="1.7" fill="#c5ddf4" />
            <defs>
              <linearGradient id="p-lm" x1="0" y1="0" x2="134" y2="194" gradientUnits="userSpaceOnUse">
                <stop stopColor="#ffffff" stopOpacity="0.9" />
                <stop offset="1" stopColor="#e8f3fe" stopOpacity="0.78" />
              </linearGradient>
            </defs>
          </svg>
        )}

        {variant === 'left-far' && (
          <svg
            viewBox="0 0 112 164"
            className="home-paper-svg"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="0.75" y="0.75" width="110.5" height="162.5" rx="7" fill="#f7fbff" fillOpacity="0.88" stroke="#c3ddf7" strokeWidth="1" />
            <rect x="12" y="12" width="28" height="14" rx="7" fill="#e1f0fe" />
            <text x="26" y="21.8" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#3a6ea3">
              练习
            </text>
            <rect x="46" y="16" width="46" height="3.6" rx="1.8" fill="#a8cbed" />
            <line x1="12" y1="33" x2="100" y2="33" stroke="#d5e7f8" strokeWidth="0.9" />
            <rect x="12" y="42" width="12" height="12" rx="3" fill="#e4f1fd" stroke="#a8cbed" strokeWidth="0.9" />
            <rect x="30" y="44" width="62" height="3.5" rx="1.7" fill="#aaccec" />
            <rect x="30" y="51" width="46" height="3" rx="1.5" fill="#cbe0f5" />
            <line x1="12" y1="68" x2="52" y2="68" stroke="#8eb9e2" strokeWidth="1" strokeDasharray="3 2" />
            <line x1="60" y1="68" x2="98" y2="68" stroke="#b5d3f0" strokeWidth="1" />
            <path d="M26 84 H21 V114 H26 M86 84 H91 V114 H86" stroke="#5b90c4" strokeWidth="1.3" strokeLinecap="round" />
            <rect x="33" y="90" width="12" height="4" rx="2" fill="#9bc3e9" />
            <rect x="51" y="90" width="12" height="4" rx="2" fill="#c1dbf3" />
            <rect x="69" y="90" width="10" height="4" rx="2" fill="#9bc3e9" />
            <rect x="33" y="103" width="10" height="4" rx="2" fill="#c1dbf3" />
            <rect x="51" y="103" width="14" height="4" rx="2" fill="#9bc3e9" />
            <rect x="71" y="103" width="8" height="4" rx="2" fill="#c1dbf3" />
            <rect x="12" y="128" width="84" height="3.5" rx="1.7" fill="#bed8f2" />
            <rect x="12" y="137" width="68" height="3.5" rx="1.7" fill="#d1e5f7" />
            <rect x="12" y="146" width="44" height="3.5" rx="1.7" fill="#dcebfb" />
          </svg>
        )}

        {variant === 'left-deep' && (
          <svg
            viewBox="0 0 94 146"
            className="home-paper-svg"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="0.75" y="0.75" width="92.5" height="144.5" rx="7" fill="#ffffff" fillOpacity="0.82" stroke="#cde2f7" strokeWidth="1" />
            <rect x="12" y="14" width="48" height="4" rx="2" fill="#9fc6eb" />
            <line x1="12" y1="25" x2="82" y2="25" stroke="#d9eaf9" strokeWidth="0.9" />
            <rect x="12" y="34" width="32" height="3.5" rx="1.7" fill="#b7d4f0" />
            <rect x="50" y="34" width="32" height="3.5" rx="1.7" fill="#cde1f6" />
            <rect x="12" y="44" width="32" height="3.5" rx="1.7" fill="#cde1f6" />
            <rect x="50" y="44" width="26" height="3.5" rx="1.7" fill="#b7d4f0" />
            <rect x="12" y="58" width="70" height="36" rx="5" fill="#edf6ff" stroke="#d2e6f8" strokeWidth="0.9" />
            <rect x="12" y="104" width="64" height="3.5" rx="1.7" fill="#c3ddf5" />
            <rect x="12" y="114" width="52" height="3.5" rx="1.7" fill="#d4e7f8" />
            <rect x="12" y="124" width="40" height="3.5" rx="1.7" fill="#dcebfb" />
          </svg>
        )}

        {variant === 'right-near' && (
          <svg
            viewBox="0 0 150 218"
            className="home-paper-svg"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="0.75" y="0.75" width="148.5" height="216.5" rx="9" fill="url(#p-rn)" stroke="#b8d9f8" strokeWidth="1.2" />
            <line x1="16" y1="12" x2="16" y2="206" stroke="#cfe3f7" strokeWidth="1" strokeDasharray="3 3" />
            <rect x="26" y="14" width="32" height="16" rx="8" fill="#dbeeff" />
            <text x="42" y="25.5" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#2c5d91">
              真题
            </text>
            <rect x="92" y="14" width="44" height="16" rx="4" stroke="#c3ddf5" strokeWidth="1" fill="#f7fbff" />
            <line x1="107" y1="14" x2="107" y2="30" stroke="#d5e7f8" strokeWidth="0.9" />
            <line x1="122" y1="14" x2="122" y2="30" stroke="#d5e7f8" strokeWidth="0.9" />
            <line x1="26" y1="38" x2="136" y2="38" stroke="#c8dff6" strokeWidth="1" />
            <rect x="26" y="48" width="94" height="4.5" rx="2.2" fill="#82b0dc" opacity="0.8" />
            <rect x="26" y="57" width="106" height="3.5" rx="1.7" fill="#bdd7f1" />
            <rect x="26" y="65" width="84" height="3.5" rx="1.7" fill="#d0e4f7" />
            <rect x="26" y="79" width="10" height="10" rx="2.5" stroke="#7aaad8" strokeWidth="1.1" />
            <rect x="41" y="82.5" width="32" height="3.5" rx="1.7" fill="#bdd7f1" />
            <rect x="84" y="79" width="10" height="10" rx="2.5" fill="#d4e9fd" stroke="#316497" strokeWidth="1.1" />
            <path d="M86.7 84.2 L88.6 86.2 L91.8 82.4" stroke="#316497" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="99" y="82.5" width="34" height="3.5" rx="1.7" fill="#82b0dc" />
            <rect x="26" y="96" width="10" height="10" rx="2.5" stroke="#7aaad8" strokeWidth="1.1" />
            <rect x="41" y="99.5" width="36" height="3.5" rx="1.7" fill="#bdd7f1" />
            <rect x="84" y="96" width="10" height="10" rx="2.5" stroke="#7aaad8" strokeWidth="1.1" />
            <rect x="99" y="99.5" width="28" height="3.5" rx="1.7" fill="#bdd7f1" />
            <rect x="26" y="118" width="110" height="58" rx="7" fill="#f3f9ff" stroke="#cfe3f7" strokeWidth="1" />
            <line x1="36" y1="164" x2="126" y2="164" stroke="#85b2de" strokeWidth="1.1" />
            <line x1="81" y1="126" x2="81" y2="166" stroke="#b5d3f0" strokeWidth="0.9" strokeDasharray="2.5 2.5" />
            <path d="M38 162 C52 161 62 132 81 132 C100 132 110 161 124 162" stroke="#316497" strokeWidth="1.5" strokeLinecap="round" fill="#a9d5fb" fillOpacity="0.28" />
            <rect x="26" y="186" width="102" height="3.5" rx="1.7" fill="#b4d2ef" />
            <rect x="26" y="195" width="80" height="3.5" rx="1.7" fill="#cde1f6" />
            <defs>
              <linearGradient id="p-rn" x1="150" y1="0" x2="0" y2="218" gradientUnits="userSpaceOnUse">
                <stop stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="1" stopColor="#ebf5ff" stopOpacity="0.86" />
              </linearGradient>
            </defs>
          </svg>
        )}

        {variant === 'right-mid' && (
          <svg
            viewBox="0 0 134 194"
            className="home-paper-svg"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="0.75" y="0.75" width="132.5" height="192.5" rx="8" fill="url(#p-rm)" stroke="#bedaf6" strokeWidth="1.1" />
            <rect x="14" y="14" width="30" height="15" rx="7.5" fill="#e1f0fe" />
            <text x="29" y="24.5" textAnchor="middle" fontSize="9" fontWeight="600" fill="#316497">
              讲义
            </text>
            <rect x="50" y="18" width="66" height="4" rx="2" fill="#9bc2e8" />
            <rect x="14" y="38" width="106" height="56" rx="7" fill="#f4faff" stroke="#d1e5f8" strokeWidth="1" />
            <rect x="46" y="45" width="42" height="14" rx="4" fill="#dceeff" stroke="#7aaad8" strokeWidth="1" />
            <line x1="67" y1="59" x2="42" y2="72" stroke="#7aaad8" strokeWidth="1" />
            <line x1="67" y1="59" x2="92" y2="72" stroke="#7aaad8" strokeWidth="1" />
            <rect x="24" y="72" width="36" height="14" rx="4" fill="#ffffff" stroke="#a6cbee" strokeWidth="1" />
            <rect x="74" y="72" width="36" height="14" rx="4" fill="#ffffff" stroke="#a6cbee" strokeWidth="1" />
            <rect x="14" y="105" width="106" height="18" rx="4" fill="#e4f2fe" />
            <rect x="22" y="112" width="76" height="4" rx="2" fill="#4f84b8" opacity="0.72" />
            <rect x="14" y="133" width="48" height="3.5" rx="1.7" fill="#aaccec" />
            <rect x="70" y="133" width="50" height="3.5" rx="1.7" fill="#c3ddf5" />
            <rect x="14" y="143" width="44" height="3.5" rx="1.7" fill="#c3ddf5" />
            <rect x="70" y="143" width="46" height="3.5" rx="1.7" fill="#aaccec" />
            <rect x="14" y="153" width="50" height="3.5" rx="1.7" fill="#d3e6f8" />
            <rect x="70" y="153" width="40" height="3.5" rx="1.7" fill="#d3e6f8" />
            <rect x="14" y="170" width="84" height="3.5" rx="1.7" fill="#c3ddf5" />
            <defs>
              <linearGradient id="p-rm" x1="134" y1="0" x2="0" y2="194" gradientUnits="userSpaceOnUse">
                <stop stopColor="#ffffff" stopOpacity="0.9" />
                <stop offset="1" stopColor="#e8f3fe" stopOpacity="0.78" />
              </linearGradient>
            </defs>
          </svg>
        )}

        {variant === 'right-far' && (
          <svg
            viewBox="0 0 112 166"
            className="home-paper-svg"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="0.75" y="0.75" width="110.5" height="164.5" rx="7" fill="#f7fbff" fillOpacity="0.88" stroke="#c3ddf7" strokeWidth="1" />
            <rect x="12" y="12" width="28" height="14" rx="7" fill="#e1f0fe" />
            <text x="26" y="21.8" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#3a6ea3">
              练习
            </text>
            <rect x="46" y="16" width="50" height="3.6" rx="1.8" fill="#a8cbed" />
            <rect x="12" y="34" width="88" height="58" rx="6" fill="#ffffff" stroke="#d2e6f8" strokeWidth="0.9" />
            <line x1="34" y1="34" x2="34" y2="92" stroke="#e4f0fb" strokeWidth="0.8" />
            <line x1="56" y1="34" x2="56" y2="92" stroke="#e4f0fb" strokeWidth="0.8" />
            <line x1="78" y1="34" x2="78" y2="92" stroke="#e4f0fb" strokeWidth="0.8" />
            <line x1="12" y1="53" x2="100" y2="53" stroke="#e4f0fb" strokeWidth="0.8" />
            <line x1="12" y1="72" x2="100" y2="72" stroke="#e4f0fb" strokeWidth="0.8" />
            <polyline points="20,82 40,66 60,72 88,44" stroke="#4c82b8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="88" cy="44" r="2.5" fill="#316497" />
            <rect x="12" y="104" width="76" height="3.5" rx="1.7" fill="#b4d2ef" />
            <rect x="12" y="114" width="88" height="3.5" rx="1.7" fill="#cbe0f5" />
            <rect x="12" y="128" width="88" height="22" rx="5" stroke="#9fc6eb" strokeWidth="1" strokeDasharray="3 2.5" fill="#f3f9ff" />
          </svg>
        )}

        {variant === 'right-deep' && (
          <svg
            viewBox="0 0 94 146"
            className="home-paper-svg"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="0.75" y="0.75" width="92.5" height="144.5" rx="7" fill="#ffffff" fillOpacity="0.82" stroke="#cde2f7" strokeWidth="1" />
            <path d="M74 1 L93 20 L78 20 C75.8 20 74 18.2 74 16 Z" fill="#dceeff" />
            <rect x="12" y="16" width="44" height="4" rx="2" fill="#9fc6eb" />
            <rect x="12" y="30" width="70" height="3.5" rx="1.7" fill="#bdd7f1" />
            <rect x="12" y="40" width="58" height="3.5" rx="1.7" fill="#d0e4f7" />
            <rect x="12" y="56" width="70" height="30" rx="5" fill="#f1f8ff" stroke="#d5e8f8" strokeWidth="0.9" />
            <rect x="12" y="96" width="70" height="3.5" rx="1.7" fill="#c3ddf5" />
            <rect x="12" y="106" width="60" height="3.5" rx="1.7" fill="#d4e7f8" />
            <rect x="12" y="116" width="46" height="3.5" rx="1.7" fill="#dcebfb" />
          </svg>
        )}
      </div>
    </div>
  )
}

const Papers = memo(function Papers() {
  return (
    <div className="home-papers">
      <PaperSheet variant="left-deep" className="home-paper-l4" />
      <PaperSheet variant="left-far" className="home-paper-l3" />
      <PaperSheet variant="left-mid" className="home-paper-l2" />
      <PaperSheet variant="left-near" className="home-paper-l1" />

      <PaperSheet variant="right-deep" className="home-paper-r4" />
      <PaperSheet variant="right-far" className="home-paper-r3" />
      <PaperSheet variant="right-mid" className="home-paper-r2" />
      <PaperSheet variant="right-near" className="home-paper-r1" />
    </div>
  )
})

function Hint({ scope, active }: { scope: SearchScope; active: boolean }) {
  const text = useHint(scope, active)
  return text === null ? null : <span className="home-hint" aria-hidden="true">{text}</span>
}

export default function Home({paperNav}: {paperNav?: React.ReactNode} = {}) {
  const { go } = useSite()
  const opening = useOpening()
  const tour = useRef<HTMLElement>(null)
  const [scope, choose] = useState<SearchScope>('materials')
  const [query, setQuery] = useState('')
  const [focused, setFocus] = useState(false)
  const composing = useRef(false)
  const quiet = opening.frozen || focused
  const ambient = opening.phase === 'ready' && !quiet
  useBreeze(opening.hero, ambient)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (composing.current) return
    const q = query.trim() || undefined
    if (scope === 'materials') go('/library', { q })
    else go('/practice', { source: '真题', q })
  }

  function handleScrollToTour(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail === 0) {
      tour.current?.querySelector<HTMLElement>('#home-tour-heading')?.focus({preventScroll:true})
    }
    tour.current?.scrollIntoView({behavior: opening.reduced || opening.paused ? 'auto' : 'smooth', block:'start'})
  }

  return (
    <>
      <section
        className="home-hero-frame hero"
        ref={opening.hero}
        data-phase={opening.phase}
        data-paused={quiet}
        style={{'--beat': opening.beat + 'ms'} as CSSProperties}
        aria-label="习课会首页搜索"
      >
        <div className="home-hero wrap">
          <div className="home-sky-clip" aria-hidden="true">
            <div className="home-sky-wash" />
            <div className="home-clouds" />
            <Papers />
            {opening.phase === 'intro' && <canvas className="home-ink-canvas" ref={opening.canvas} />}
          </div>

          <div className="home-nav-wrap">{paperNav || <Nav />}</div>

          <div className="home-hero-core">
            <h1 className="home-brand-heading">
              <Brand className="home-brand-mark" />
              <span className="sr-only">习课会，高校课程资料与真题自习站</span>
            </h1>
            <form className="home-search" role="search" aria-label="检索学习资料与真题" onSubmit={paperNav ? event => {
              event.preventDefault()
              if (!composing.current) go(scope === 'materials' ? '/library' : '/practice', {q:query.trim()})
            } : submit}>
              <div className="home-scope-group" data-scope={scope} role="group" aria-label="检索范围">
                {(['materials', 'exams'] as const).map(key =>
                  <button key={key} type="button" className={'home-scope-btn' + (scope === key ? ' is-active' : '')}
                    aria-pressed={scope === key} onClick={() => choose(key)}>
                    {paperNav ? (key === 'materials' ? '原卷' : '挑题') : (key === 'materials' ? '资料' : '真题')}
                  </button>
                )}
              </div>
              <label htmlFor="home-search-query" className="home-search-divider">
                <Search aria-hidden="true" size={16} strokeWidth={1.8} />
                <span className="sr-only">{scope === 'materials' ? '搜索学习资料' : '搜索真题'}</span>
              </label>
              <div className="home-query">
                <input id="home-search-query" type="search" className="home-search-input"
                  value={query} maxLength={600}
                  onChange={event => setQuery(event.currentTarget.value)}
                  onFocus={() => setFocus(true)}
                  onBlur={() => { composing.current = false; setFocus(false) }}
                  onCompositionStart={() => { composing.current = true }}
                  onCompositionEnd={() => { composing.current = false }}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && (composing.current || event.nativeEvent.isComposing || event.keyCode === 229)) {
                      event.preventDefault()
                    }
                  }}
                  placeholder={paperNav ? (scope === 'materials' ? '搜索课程、年份、卷别' : '搜索课程、题目、考点') : (scope === 'materials' ? '搜课程、原卷、讲义' : '搜课程、真题、考点')}
                  aria-label={scope === 'materials' ? '搜索学习资料' : '搜索真题'}
                  autoComplete="off"
                />
                {!paperNav && <Hint key={scope} scope={scope} active={ambient && !query} />}
              </div>
              <button type="submit" className="home-search-submit" aria-label="搜索">
                <ArrowRight size={19} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </form>
          </div>

          <button
            type="button"
            className="home-scroll-btn"
            onClick={paperNav ? () => go('/library') : handleScrollToTour}
            aria-label={paperNav ? '查看全部原卷' : '向下查看学习路径导览'}
          >
            <svg
              viewBox="0 0 48 48"
              className="home-scroll-svg"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M10 27 C16 36 32 36 38 27"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                opacity="0.72"
              />
              <path
                d="M24 14 V25"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="M18.5 20.5 L24 26 L29.5 20.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {opening.phase === 'intro' && (
            <button type="button" className="home-skip-intro" onClick={opening.finish}>跳过入场</button>
          )}
          {opening.phase === 'ready' && !opening.reduced && (
            <div className="home-playback" role="group" aria-label="首页动画">
              <button type="button" aria-label="重播开场" title="重播开场" onClick={opening.replay}>
                <RotateCcw size={16} aria-hidden="true" />
              </button>
              <button type="button" aria-label={opening.paused ? '继续背景动画' : '暂停背景动画'}
                title={opening.paused ? '继续背景动画' : '暂停背景动画'} onClick={opening.togglePause}>
                {opening.paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
              </button>
            </div>
          )}
        </div>
      </section>
      {!paperNav && <Tour sectionRef={tour} reducedMotion={opening.reduced} onReplay={opening.replay} />}
    </>
  )
}
