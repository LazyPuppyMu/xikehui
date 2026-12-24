import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import {
  ArrowRight,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Search,
} from 'lucide-react'
import { Brand, href, useSite } from '../core/Site'
import { Nav } from '../shell/Chrome'
import './home.css'

type SearchScope = 'materials' | 'exams'
type StepId = 'courses' | 'library' | 'compose' | 'review' | 'knowledge'
type IntroPhase = 'idle' | 'playing' | 'done'

interface TourStep {
  id: StepId
  index: string
  title: string
  summary: string
  actionLabel: string
  path: string
  secondaryLabel?: string
  secondaryPath?: string
  secondaryParams?: Record<string, string | undefined>
  routeTitle: string
}

interface QuickTool {
  label: string
  path: string
  icon: typeof FolderOpen
}

const INTRO_PREF_KEY = 'home.introSeen'
const INTRO_DURATION_MS = 1020
const TOUR_INTERVAL_MS = 4600

const QUICK_TOOLS: QuickTool[] = [
  { label: '学习资料', path: '/library', icon: FolderOpen },
  { label: '找题', path: '/practice', icon: Search },
  { label: '智能组卷', path: '/compose', icon: Layers },
  { label: '考前速刷', path: '/review', icon: CheckSquare },
]

const TOUR_STEPS: readonly [TourStep, ...TourStep[]] = [
  {
    id: 'courses',
    index: '01',
    title: '找课程',
    summary: '按学科浏览课程分类与网课入口。',
    actionLabel: '进入精选网课',
    path: '/courses',
    secondaryLabel: '学习资料',
    secondaryPath: '/library',
    routeTitle: '精选网课',
  },
  {
    id: 'library',
    index: '02',
    title: '查资料',
    summary: '按年份、类别和答案状态筛选资料目录。',
    actionLabel: '进入学习资料',
    path: '/library',
    secondaryLabel: '贡献资料',
    secondaryPath: '/vault',
    secondaryParams: { tab: 'contribute' },
    routeTitle: '学习资料',
  },
  {
    id: 'compose',
    index: '03',
    title: '组试卷',
    summary: '按题型设置分值，保存自己的试卷结构。',
    actionLabel: '进入智能组卷',
    path: '/compose',
    secondaryLabel: '去题库找题',
    secondaryPath: '/practice',
    routeTitle: '智能组卷',
  },
  {
    id: 'review',
    index: '04',
    title: '速刷设置',
    summary: '设置速刷范围与复习偏好，在本地保存配置。',
    actionLabel: '进入考前速刷',
    path: '/review',
    secondaryLabel: '打开学习库',
    secondaryPath: '/vault',
    routeTitle: '考前速刷',
  },
  {
    id: 'knowledge',
    index: '05',
    title: '刷考点',
    summary: '查看考点列表，在本地整理复习笔记。',
    actionLabel: '进入刷考点',
    path: '/knowledge',
    secondaryLabel: '学习助手',
    secondaryPath: '/agent',
    routeTitle: '刷考点',
  },
]

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches)
    setReduced(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  return reduced
}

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

function StepSchematic({ stepId }: { stepId: StepId }) {
  if (stepId === 'courses') {
    return (
      <svg
        viewBox="0 0 640 370"
        className="home-schematic-svg"
        role="img"
        aria-label="找课程界面结构示意"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="16" y="16" width="142" height="338" rx="14" fill="#f5f9fd" stroke="#e2eaf3" />
        <rect x="30" y="34" width="64" height="9" rx="4.5" fill="#9db7d4" />
        <rect x="28" y="58" width="118" height="30" rx="9" fill="#e2f0fe" stroke="#9ec5eb" />
        <circle cx="43" cy="73" r="4" fill="#316497" />
        <rect x="55" y="69" width="66" height="8" rx="4" fill="#316497" opacity="0.82" />
        <rect x="28" y="98" width="118" height="28" rx="9" fill="#ffffff" stroke="#e2eaf3" />
        <circle cx="43" cy="112" r="3.5" fill="#a8c3df" />
        <rect x="55" y="108.5" width="58" height="7" rx="3.5" fill="#aec7e1" />
        <rect x="28" y="134" width="118" height="28" rx="9" fill="#ffffff" stroke="#e2eaf3" />
        <circle cx="43" cy="148" r="3.5" fill="#a8c3df" />
        <rect x="55" y="144.5" width="70" height="7" rx="3.5" fill="#bfd4ea" />
        <rect x="28" y="170" width="118" height="28" rx="9" fill="#ffffff" stroke="#e2eaf3" />
        <circle cx="43" cy="184" r="3.5" fill="#a8c3df" />
        <rect x="55" y="180.5" width="52" height="7" rx="3.5" fill="#bfd4ea" />
        <rect x="28" y="218" width="118" height="1" fill="#e2eaf3" />
        <rect x="30" y="234" width="76" height="7" rx="3.5" fill="#c3d7ec" />
        <rect x="30" y="252" width="52" height="20" rx="10" fill="#ffffff" stroke="#d5e4f3" />
        <rect x="88" y="252" width="54" height="20" rx="10" fill="#ffffff" stroke="#d5e4f3" />
        <rect x="30" y="280" width="66" height="20" rx="10" fill="#ffffff" stroke="#d5e4f3" />

        <rect x="176" y="16" width="448" height="44" rx="22" fill="#ffffff" stroke="#d4e4f5" />
        <circle cx="201" cy="38" r="7" stroke="#5f86b0" strokeWidth="1.8" />
        <line x1="206.5" y1="43.5" x2="211.5" y2="48.5" stroke="#5f86b0" strokeWidth="1.8" strokeLinecap="round" />
        <rect x="224" y="34" width="142" height="8" rx="4" fill="#c3d8ee" />
        <rect x="554" y="24" width="60" height="28" rx="14" fill="#316497" />
        <rect x="570" y="35" width="28" height="6" rx="3" fill="#ffffff" />

        {[
          { x: 176, y: 78, active: true },
          { x: 408, y: 78, active: false },
          { x: 176, y: 224, active: false },
          { x: 408, y: 224, active: false },
        ].map((card, idx) => (
          <g key={idx}>
            <rect
              x={card.x}
              y={card.y}
              width="216"
              height="130"
              rx="14"
              fill="#ffffff"
              stroke={card.active ? '#68a8e5' : '#e2eaf3'}
              strokeWidth={card.active ? 1.6 : 1}
            />
            <rect
              x={card.x + 14}
              y={card.y + 14}
              width="188"
              height="56"
              rx="10"
              fill={card.active ? 'url(#sc-c1)' : '#f3f8fd'}
            />
            <circle
              cx={card.x + 108}
              cy={card.y + 42}
              r="14"
              fill="#ffffff"
              fillOpacity="0.9"
              stroke={card.active ? '#68a8e5' : '#d2e2f2'}
            />
            <polygon
              points={`${card.x + 105},${card.y + 36} ${card.x + 115},${card.y + 42} ${card.x + 105},${card.y + 48}`}
              fill={card.active ? '#316497' : '#8cb2d8'}
            />
            <rect
              x={card.x + 14}
              y={card.y + 82}
              width={card.active ? 128 : 112}
              height="9"
              rx="4.5"
              fill={card.active ? '#234a73' : '#94b2d0'}
              opacity={card.active ? 0.86 : 0.72}
            />
            <rect
              x={card.x + 14}
              y={card.y + 98}
              width="86"
              height="6.5"
              rx="3.2"
              fill="#c5d9ee"
            />
            <rect
              x={card.x + 150}
              y={card.y + 94}
              width="52"
              height="18"
              rx="9"
              fill={card.active ? '#e4f2fe' : '#f4f8fc'}
            />
            <rect
              x={card.x + 162}
              y={card.y + 100.5}
              width="28"
              height="5"
              rx="2.5"
              fill={card.active ? '#316497' : '#aac4df'}
            />
          </g>
        ))}

        <defs>
          <linearGradient id="sc-c1" x1="190" y1="92" x2="378" y2="148" gradientUnits="userSpaceOnUse">
            <stop stopColor="#dceeff" />
            <stop offset="1" stopColor="#eef7ff" />
          </linearGradient>
        </defs>
      </svg>
    )
  }

  if (stepId === 'library') {
    return (
      <svg
        viewBox="0 0 640 370"
        className="home-schematic-svg"
        role="img"
        aria-label="查资料界面结构示意"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="16" y="16" width="608" height="44" rx="12" fill="#f5f9fd" stroke="#e2eaf3" />
        <rect x="28" y="25" width="64" height="26" rx="13" fill="#316497" />
        <text x="60" y="42" textAnchor="middle" fontSize="11" fontWeight="600" fill="#ffffff">
          真题
        </text>
        <rect x="100" y="25" width="64" height="26" rx="13" fill="#ffffff" stroke="#d4e4f4" />
        <text x="132" y="42" textAnchor="middle" fontSize="11" fill="#4f6d8c">
          讲义
        </text>
        <rect x="172" y="25" width="64" height="26" rx="13" fill="#ffffff" stroke="#d4e4f4" />
        <text x="204" y="42" textAnchor="middle" fontSize="11" fill="#4f6d8c">
          练习
        </text>
        <rect x="248" y="25" width="76" height="26" rx="13" fill="#e5f2fe" />
        <text x="286" y="42" textAnchor="middle" fontSize="11" fill="#2c5e92">
          含参考答案
        </text>
        <rect x="498" y="28" width="112" height="20" rx="10" fill="#ffffff" stroke="#dce8f5" />
        <rect x="514" y="35" width="62" height="6" rx="3" fill="#b4cee8" />

        {[0, 1, 2, 3].map((row) => {
          const y = 76 + row * 71
          const active = row === 0
          return (
            <g key={row}>
              <rect
                x="16"
                y={y}
                width="344"
                height="60"
                rx="13"
                fill={active ? '#f3f9ff' : '#ffffff'}
                stroke={active ? '#68a8e5' : '#e2eaf3'}
                strokeWidth={active ? 1.5 : 1}
              />
              <rect
                x="30"
                y={y + 13}
                width="28"
                height="34"
                rx="6"
                fill={active ? '#dceeff' : '#f2f7fc'}
                stroke={active ? '#8ab9e6' : '#d6e5f4'}
              />
              <line x1="36" y1={y + 23} x2="52" y2={y + 23} stroke="#699dd0" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="36" y1={y + 30} x2="49" y2={y + 30} stroke="#a6c7e7" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="36" y1={y + 37} x2="46" y2={y + 37} stroke="#c2daf0" strokeWidth="1.5" strokeLinecap="round" />
              <rect
                x="72"
                y={y + 16}
                width={active ? 174 : 152 - row * 12}
                height="8.5"
                rx="4.2"
                fill={active ? '#1d3c61' : '#8aa8c7'}
                opacity={active ? 0.85 : 0.72}
              />
              <rect x="72" y={y + 33} width="54" height="14" rx="7" fill={active ? '#dceeff' : '#f2f7fc'} />
              <rect x="134" y={y + 36} width="72" height="6" rx="3" fill="#bfd5eb" />
              <rect x="302" y={y + 18} width="44" height="24" rx="12" fill={active ? '#316497' : '#f5f9fd'} stroke={active ? '#316497' : '#dce7f3'} />
              <path
                d={`M320 ${y + 30} H328 M325 ${y + 26.5} L328.5 ${y + 30} L325 ${y + 33.5}`}
                stroke={active ? '#ffffff' : '#6c8eb2'}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          )
        })}

        <rect x="378" y="76" width="246" height="273" rx="16" fill="#ffffff" stroke="#d2e4f6" strokeWidth="1.2" />
        <rect x="396" y="94" width="210" height="188" rx="10" fill="#f7fbff" stroke="#dbeaf8" />
        <rect x="412" y="110" width="96" height="8" rx="4" fill="#6a9dcf" />
        <rect x="412" y="124" width="160" height="5" rx="2.5" fill="#bfd6ee" />
        <line x1="412" y1="138" x2="590" y2="138" stroke="#dbeaf8" />
        <rect x="412" y="150" width="174" height="5" rx="2.5" fill="#9fc2e6" />
        <rect x="412" y="162" width="148" height="5" rx="2.5" fill="#c7dcf1" />
        <rect x="412" y="180" width="174" height="58" rx="8" fill="#ffffff" stroke="#d5e6f7" />
        <path d="M428 224 C454 220 470 194 498 194 C522 194 538 214 568 220" stroke="#316497" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="426" y1="224" x2="572" y2="224" stroke="#aac9e8" strokeWidth="1.2" />
        <rect x="412" y="250" width="136" height="5" rx="2.5" fill="#bfd6ee" />
        <rect x="412" y="262" width="104" height="5" rx="2.5" fill="#d3e5f6" />
        <rect x="396" y="298" width="114" height="34" rx="17" fill="#316497" />
        <rect x="424" y="312" width="58" height="6" rx="3" fill="#ffffff" />
        <rect x="520" y="298" width="86" height="34" rx="17" fill="#f5f9fd" stroke="#d6e5f4" />
        <rect x="542" y="312" width="42" height="6" rx="3" fill="#6b8eb2" />
      </svg>
    )
  }

  if (stepId === 'compose') {
    return (
      <svg
        viewBox="0 0 640 370"
        className="home-schematic-svg"
        role="img"
        aria-label="智能组卷界面结构示意"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="16" y="16" width="286" height="338" rx="16" fill="#f7fbff" stroke="#e2eaf3" />
        <rect x="32" y="32" width="118" height="28" rx="14" fill="#ffffff" stroke="#d7e6f5" />
        <rect x="36" y="36" width="54" height="20" rx="10" fill="#e2f0fe" />
        <rect x="47" y="43.5" width="32" height="5" rx="2.5" fill="#316497" />
        <rect x="102" y="43.5" width="34" height="5" rx="2.5" fill="#9fb9d4" />
        <rect x="196" y="36" width="90" height="20" rx="10" fill="#ffffff" stroke="#dde9f5" />
        <rect x="212" y="43.5" width="58" height="5" rx="2.5" fill="#9cb8d6" />

        {[
          { y: 76, selected: true, tag: '真题' },
          { y: 146, selected: true, tag: '练习' },
          { y: 216, selected: false, tag: '真题' },
          { y: 286, selected: true, tag: '练习' },
        ].map((item, idx) => (
          <g key={idx}>
            <rect
              x="32"
              y={item.y}
              width="254"
              height="56"
              rx="12"
              fill="#ffffff"
              stroke={item.selected ? '#68a8e5' : '#e2eaf3'}
              strokeWidth={item.selected ? 1.4 : 1}
            />
            <rect
              x="46"
              y={item.y + 19}
              width="18"
              height="18"
              rx="5"
              fill={item.selected ? '#316497' : '#f5f9fd'}
              stroke={item.selected ? '#316497' : '#b8d1ea'}
            />
            {item.selected && (
              <path
                d={`M50.5 ${item.y + 28} L53.8 ${item.y + 31.3} L59.8 ${item.y + 24.8}`}
                stroke="#ffffff"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <rect x="76" y={item.y + 16} width="128" height="7" rx="3.5" fill={item.selected ? '#335a84' : '#9eb8d3'} opacity="0.82" />
            <rect x="76" y={item.y + 31} width="94" height="5.5" rx="2.7" fill="#c7dcf1" />
            <rect x="232" y={item.y + 18} width="40" height="20" rx="10" fill={item.selected ? '#e5f2fe' : '#f3f8fd'} />
            <text x="252" y={item.y + 31.5} textAnchor="middle" fontSize="9.5" fill={item.selected ? '#2e5f92' : '#7391b0'}>
              {item.tag}
            </text>
          </g>
        ))}

        <path d="M306 112 C328 112 332 134 352 134" stroke="#68a8e5" strokeWidth="1.8" strokeDasharray="4 4" />
        <path d="M306 176 C328 176 332 192 352 192" stroke="#68a8e5" strokeWidth="1.8" strokeDasharray="4 4" />
        <path d="M306 310 C330 310 332 252 352 252" stroke="#68a8e5" strokeWidth="1.8" strokeDasharray="4 4" />
        <polygon points="354,192 346,187 346,197" fill="#68a8e5" />

        <rect x="366" y="24" width="252" height="322" rx="16" fill="#ffffff" stroke="#c8dff5" strokeWidth="1.3" />
        <rect x="386" y="42" width="126" height="9" rx="4.5" fill="#2c5988" opacity="0.86" />
        <rect x="386" y="57" width="84" height="5.5" rx="2.7" fill="#b4cfe9" />
        <rect x="546" y="42" width="52" height="22" rx="6" fill="#f3f8fd" stroke="#d5e6f6" />
        <line x1="572" y1="42" x2="572" y2="64" stroke="#d5e6f6" />
        <line x1="386" y1="76" x2="598" y2="76" stroke="#dceaf7" />

        {[
          { y: 92, h: 52 },
          { y: 156, h: 52 },
          { y: 220, h: 52 },
        ].map((slot, idx) => (
          <g key={idx}>
            <rect x="386" y={slot.y} width="212" height={slot.h} rx="10" fill="#f7fbff" stroke="#cfe3f7" />
            <rect x="398" y={slot.y + 13} width="18" height="18" rx="9" fill="#e2f0fe" />
            <rect x="424" y={slot.y + 15} width={144 - idx * 14} height="6.5" rx="3.2" fill="#7aa6d3" />
            <rect x="424" y={slot.y + 29} width="112" height="5" rx="2.5" fill="#c3daf0" />
          </g>
        ))}

        <rect x="386" y="294" width="132" height="34" rx="17" fill="#316497" />
        <rect x="418" y="308" width="68" height="6" rx="3" fill="#ffffff" />
        <rect x="528" y="294" width="70" height="34" rx="17" fill="#f5f9fd" stroke="#d6e5f4" />
        <rect x="546" y="308" width="34" height="6" rx="3" fill="#6b8eb2" />
      </svg>
    )
  }

  if (stepId === 'review') {
    return (
      <svg
        viewBox="0 0 640 370"
        className="home-schematic-svg"
        role="img"
        aria-label="刷题练习界面结构示意"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="24" y="18" width="592" height="334" rx="16" fill="#ffffff" stroke="#d8e6f4" strokeWidth="1.2" />
        <rect x="44" y="36" width="368" height="8" rx="4" fill="#edf4fb" />
        <rect x="44" y="36" width="164" height="8" rx="4" fill="#68a8e5" />
        <rect x="448" y="29" width="64" height="22" rx="11" fill="#f5f9fd" stroke="#dbe8f5" />
        <rect x="464" y="37.5" width="32" height="5" rx="2.5" fill="#7fa2c6" />
        <rect x="522" y="29" width="74" height="22" rx="11" fill="#e5f2fe" />
        <rect x="538" y="37.5" width="42" height="5" rx="2.5" fill="#316497" />

        <rect x="44" y="68" width="356" height="10" rx="5" fill="#1e3c60" opacity="0.84" />
        <rect x="44" y="88" width="318" height="7" rx="3.5" fill="#9bb8d6" />
        <rect x="44" y="103" width="268" height="7" rx="3.5" fill="#bfd5eb" />

        <rect x="432" y="66" width="164" height="82" rx="12" fill="#f5faff" stroke="#d4e6f7" />
        <line x1="448" y1="132" x2="580" y2="132" stroke="#8cb6e0" strokeWidth="1.2" />
        <line x1="464" y1="80" x2="464" y2="138" stroke="#8cb6e0" strokeWidth="1.2" />
        <path d="M464 128 Q514 82 568 122" stroke="#316497" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <circle cx="516" cy="102" r="3.2" fill="#316497" />

        {[
          { label: 'A', y: 164, chosen: false },
          { label: 'B', y: 204, chosen: true },
          { label: 'C', y: 244, chosen: false },
        ].map((opt) => (
          <g key={opt.label}>
            <rect
              x="44"
              y={opt.y}
              width="552"
              height="32"
              rx="10"
              fill={opt.chosen ? '#eaf4fe' : '#fbfdff'}
              stroke={opt.chosen ? '#68a8e5' : '#e2eaf3'}
              strokeWidth={opt.chosen ? 1.4 : 1}
            />
            <circle
              cx="66"
              cy={opt.y + 16}
              r="9.5"
              fill={opt.chosen ? '#316497' : '#ffffff'}
              stroke={opt.chosen ? '#316497' : '#bdd4eb'}
            />
            <text
              x="66"
              y={opt.y + 19.8}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill={opt.chosen ? '#ffffff' : '#5b7999'}
            >
              {opt.label}
            </text>
            <rect
              x="88"
              y={opt.y + 12.5}
              width={opt.chosen ? 236 : 194}
              height="7"
              rx="3.5"
              fill={opt.chosen ? '#2c5b8c' : '#a7c2dd'}
              opacity={opt.chosen ? 0.85 : 0.78}
            />
            {opt.chosen && (
              <path
                d={`M568 ${opt.y + 16} L572.5 ${opt.y + 20.5} L580.5 ${opt.y + 12}`}
                stroke="#316497"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </g>
        ))}

        <rect x="44" y="288" width="552" height="48" rx="12" fill="#f5f9fd" stroke="#dbe8f5" />
        <rect x="60" y="301" width="38" height="20" rx="10" fill="#dceeff" />
        <text x="79" y="314.5" textAnchor="middle" fontSize="10" fontWeight="600" fill="#2c5d91">
          解析
        </text>
        <rect x="110" y="302" width="320" height="6.5" rx="3.2" fill="#89aed4" />
        <rect x="110" y="315" width="234" height="5.5" rx="2.7" fill="#bfd6ec" />
      </svg>
    )
  }

  return (
    <svg
      viewBox="0 0 640 370"
      className="home-schematic-svg"
      role="img"
      aria-label="刷考点界面结构示意"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="16" y="16" width="286" height="338" rx="16" fill="#f6faff" stroke="#e2eaf3" />
      <line x1="158" y1="92" x2="88" y2="174" stroke="#a6cbee" strokeWidth="1.8" />
      <line x1="158" y1="92" x2="226" y2="174" stroke="#68a8e5" strokeWidth="2" />
      <line x1="88" y1="174" x2="112" y2="270" stroke="#bdd9f4" strokeWidth="1.6" />
      <line x1="226" y1="174" x2="210" y2="270" stroke="#a6cbee" strokeWidth="1.8" />
      <line x1="88" y1="174" x2="226" y2="174" stroke="#d0e4f7" strokeWidth="1.4" strokeDasharray="4 4" />

      <circle cx="158" cy="92" r="30" fill="#ffffff" stroke="#85b5e3" strokeWidth="1.6" />
      <rect x="139" y="88" width="38" height="7" rx="3.5" fill="#4f82b6" />

      <circle cx="88" cy="174" r="26" fill="#ffffff" stroke="#bdd7f1" strokeWidth="1.4" />
      <rect x="72" y="170.5" width="32" height="6.5" rx="3.2" fill="#94b5d6" />

      <circle cx="226" cy="174" r="38" fill="#dceeff" opacity="0.55" />
      <circle cx="226" cy="174" r="28" fill="#316497" />
      <text x="226" y="178" textAnchor="middle" fontSize="11" fontWeight="600" fill="#ffffff">
        考点
      </text>

      <circle cx="112" cy="270" r="24" fill="#ffffff" stroke="#c7ddf3" strokeWidth="1.4" />
      <rect x="98" y="267" width="28" height="6" rx="3" fill="#a8c4e0" />

      <circle cx="210" cy="270" r="24" fill="#ffffff" stroke="#a6cbee" strokeWidth="1.4" />
      <rect x="196" y="267" width="28" height="6" rx="3" fill="#7ba5cf" />

      <rect x="320" y="16" width="304" height="338" rx="16" fill="#ffffff" stroke="#d2e4f6" strokeWidth="1.2" />
      <rect x="342" y="38" width="54" height="22" rx="11" fill="#e5f2fe" />
      <text x="369" y="52.5" textAnchor="middle" fontSize="10" fontWeight="600" fill="#2d5f92">
        核心点
      </text>
      <rect x="342" y="74" width="196" height="11" rx="5.5" fill="#1e3c60" opacity="0.86" />
      <rect x="342" y="96" width="248" height="6.5" rx="3.2" fill="#9ebad6" />
      <rect x="342" y="110" width="214" height="6.5" rx="3.2" fill="#c3d9ee" />

      <rect x="342" y="136" width="260" height="104" rx="12" fill="#f7fbff" stroke="#dceaf7" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <circle cx="362" cy={160 + i * 28} r="4.5" fill={i === 0 ? '#316497' : '#8cb9e5'} />
          <rect x="378" y={156.5 + i * 28} width={198 - i * 22} height="7" rx="3.5" fill={i === 0 ? '#3b6a99' : '#9bbbd9'} opacity="0.82" />
        </g>
      ))}

      <rect x="342" y="258" width="260" height="8" rx="4" fill="#edf4fb" />
      <rect x="342" y="258" width="184" height="8" rx="4" fill="#68a8e5" />

      <rect x="342" y="294" width="124" height="36" rx="18" fill="#316497" />
      <rect x="374" y="309" width="60" height="6" rx="3" fill="#ffffff" />
      <rect x="478" y="294" width="124" height="36" rx="18" fill="#f5f9fd" stroke="#d5e4f3" />
      <rect x="510" y="309" width="60" height="6" rx="3" fill="#5e83a8" />
    </svg>
  )
}

export default function Home() {
  const { go, notify, preferences, setPreference } = useSite()
  const systemReducedMotion = usePrefersReducedMotion()
  const reducedMotion = systemReducedMotion || preferences.motion === 'reduce'

  const [searchScope, setSearchScope] = useState<SearchScope>('materials')
  const [query, setQuery] = useState('')
  const [activeStepIndex, setActiveStepIndex] = useState(0)
  const [tourPlaying, setTourPlaying] = useState(() => !reducedMotion)
  const [tourHoverPaused, setTourHoverPaused] = useState(false)
  const [replayNonce, setReplayNonce] = useState(0)

  const seenBefore = preferences[INTRO_PREF_KEY] === '1'
  const [introPhase, setIntroPhase] = useState<IntroPhase>(() =>
    seenBefore || reducedMotion ? 'done' : 'playing',
  )

  const tourSectionRef = useRef<HTMLElement | null>(null)
  const introTimerRef = useRef<number | null>(null)
  const stepListRef = useRef<HTMLDivElement | null>(null)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const clearIntroTimer = useCallback(() => {
    if (introTimerRef.current !== null) {
      window.clearTimeout(introTimerRef.current)
      introTimerRef.current = null
    }
  }, [])

  const finishIntro = useCallback(() => {
    clearIntroTimer()
    setIntroPhase('done')
    if (preferences[INTRO_PREF_KEY] !== '1') {
      setPreference(INTRO_PREF_KEY, '1')
    }
  }, [clearIntroTimer, preferences, setPreference])

  useEffect(() => {
    if (reducedMotion) {
      clearIntroTimer()
      setIntroPhase('done')
      setTourPlaying(false)
    }
  }, [reducedMotion, clearIntroTimer])

  useEffect(() => {
    if (introPhase !== 'playing') return
    clearIntroTimer()
    introTimerRef.current = window.setTimeout(() => {
      finishIntro()
    }, INTRO_DURATION_MS)
    return clearIntroTimer
  }, [introPhase, replayNonce, clearIntroTimer, finishIntro])

  useEffect(() => {
    if (introPhase !== 'playing') return
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        finishIntro()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [introPhase, finishIntro])

  useEffect(() => {
    if (!tourPlaying || tourHoverPaused || reducedMotion) return
    const timer = window.setInterval(() => {
      setActiveStepIndex((prev) => (prev + 1) % TOUR_STEPS.length)
    }, TOUR_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [tourPlaying, tourHoverPaused, reducedMotion])

  useEffect(() => {
    const list = stepListRef.current
    const activeTab = tabRefs.current[activeStepIndex]
    if (!list || !activeTab) return
    if (list.scrollWidth <= list.clientWidth + 1) return

    const targetLeft = Math.max(
      0,
      Math.min(
        activeTab.offsetLeft - (list.clientWidth - activeTab.offsetWidth) / 2,
        list.scrollWidth - list.clientWidth,
      ),
    )
    list.scrollTo({
      left: targetLeft,
      behavior: reducedMotion ? 'auto' : 'smooth',
    })
  }, [activeStepIndex, reducedMotion])

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = query.trim()
    if (searchScope === 'materials') {
      go('/library', trimmed ? { q: trimmed } : undefined)
      return
    }
    go('/practice', trimmed ? { source: '真题', q: trimmed } : { source: '真题' })
  }

  const handleScrollToTour = () => {
    tourSectionRef.current?.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    })
  }

  const handleReplayIntro = () => {
    if (reducedMotion) {
      window.scrollTo({ top: 0, behavior: 'auto' })
      notify('已开启减少动画，首页保持静止展示')
      return
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
    clearIntroTimer()
    setIntroPhase('idle')
    window.requestAnimationFrame(() => {
      setReplayNonce((n) => n + 1)
      setIntroPhase('playing')
    })
  }

  const handleSelectStep = (index: number) => {
    setActiveStepIndex(index)
    setTourPlaying(false)
  }

  const handleStepKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      nextIndex = (index + 1) % TOUR_STEPS.length
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TOUR_STEPS.length) % TOUR_STEPS.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = TOUR_STEPS.length - 1
    }
    if (nextIndex !== null) {
      event.preventDefault()
      handleSelectStep(nextIndex)
      tabRefs.current[nextIndex]?.focus()
    }
  }

  const handleToggleTourPlay = () => {
    if (reducedMotion) {
      notify('已开启减少动画，请手动切换步骤')
      return
    }
    setTourPlaying((prev) => !prev)
  }

  const activeStep = TOUR_STEPS[activeStepIndex] ?? TOUR_STEPS[0]
  const placeholder =
    searchScope === 'materials' ? '搜课程、原卷、讲义' : '搜课程、真题、考点'

  return (
    <>
      <section
        className={`home-hero-frame hero${introPhase === 'playing' ? ' home-is-intro' : ''}`}
        data-replay={replayNonce}
        aria-label="习课会首页搜索"
      >
        <div className="home-hero wrap">
          <div className="home-sky-clip" aria-hidden="true">
            <div className="home-sky-wash" />
            <div className="home-clouds" />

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
          </div>

          <div className="home-nav-wrap">
            <Nav />
          </div>

          <div className="home-hero-core">
            <h1 className="home-brand-heading">
              <Brand className="home-brand-mark" />
              <span className="sr-only">习课会，高校课程资料与真题自习站</span>
            </h1>

            <form
              className="home-search"
              role="search"
              aria-label="检索学习资料与真题"
              onSubmit={handleSearchSubmit}
            >
              <div
                className="home-scope-group"
                role="group"
                aria-label="检索范围"
              >
                <button
                  type="button"
                  className={`home-scope-btn${searchScope === 'materials' ? ' is-active' : ''}`}
                  aria-pressed={searchScope === 'materials'}
                  onClick={() => setSearchScope('materials')}
                >
                  资料
                </button>
                <button
                  type="button"
                  className={`home-scope-btn${searchScope === 'exams' ? ' is-active' : ''}`}
                  aria-pressed={searchScope === 'exams'}
                  onClick={() => setSearchScope('exams')}
                >
                  真题
                </button>
              </div>

                <label htmlFor="home-search-query" className="home-search-divider">
                  <Search aria-hidden="true" size={16} strokeWidth={1.8} />
                  <span className="sr-only">{searchScope === 'materials' ? '搜索学习资料' : '搜索真题'}</span>
                </label>

              <input
                  id="home-search-query"
                type="search"
                className="home-search-input"
                value={query}
                  maxLength={600}
                onChange={(event) => setQuery(event.target.value)}
                onFocus={() => {
                  if (introPhase === 'playing') finishIntro()
                }}
                placeholder={placeholder}
                aria-label={searchScope === 'materials' ? '搜索学习资料' : '搜索真题'}
                autoComplete="off"
              />

              <button
                type="submit"
                className="home-search-submit"
                aria-label="搜索"
              >
                <ArrowRight size={19} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </form>
          </div>

          <button
            type="button"
            className="home-scroll-btn"
            onClick={handleScrollToTour}
            aria-label="向下查看学习路径导览"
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

          {introPhase === 'playing' && (
            <button
              type="button"
              className="home-skip-intro"
              onClick={finishIntro}
            >
              跳过入场
            </button>
          )}
        </div>
      </section>

      <section
        ref={tourSectionRef}
        className="home-tour"
        aria-labelledby="home-tour-heading"
      >
        <div className="home-tour-inner wrap">
          <nav className="home-quick-bar" aria-label="快捷工具入口">
            <ul className="home-quick-list">
              {QUICK_TOOLS.map((tool) => {
                const Icon = tool.icon
                return (
                  <li key={tool.path}>
                    <a className="home-quick-link" href={href(tool.path)}>
                      <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
                      <span>{tool.label}</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </nav>

          <div className="home-tour-head">
            <div className="home-tour-head-copy">
              <h2 id="home-tour-heading" className="home-tour-title">
                学习路径导览
              </h2>
              <p className="home-tour-sub">
                按复习顺序切换步骤，点选可前往对应页面
              </p>
            </div>

            <div className="home-tour-controls">
              <button
                type="button"
                className="btn home-control-btn"
                onClick={handleToggleTourPlay}
                aria-pressed={tourPlaying && !reducedMotion}
              >
                {tourPlaying && !reducedMotion ? (
                  <>
                    <Pause size={15} strokeWidth={2} aria-hidden="true" />
                    <span>暂停引导</span>
                  </>
                ) : (
                  <>
                    <Play size={15} strokeWidth={2} aria-hidden="true" />
                    <span>播放引导</span>
                  </>
                )}
              </button>

              <div className="home-step-nav" role="group" aria-label="切换导览步骤">
                <button
                  type="button"
                  className="home-icon-btn"
                  aria-label="上一步"
                  onClick={() =>
                    handleSelectStep(
                      (activeStepIndex - 1 + TOUR_STEPS.length) % TOUR_STEPS.length,
                    )
                  }
                >
                  <ChevronLeft size={17} strokeWidth={2} aria-hidden="true" />
                </button>
                <span className="home-step-counter" aria-live="polite">
                  {activeStep.index} / 0{TOUR_STEPS.length}
                </span>
                <button
                  type="button"
                  className="home-icon-btn"
                  aria-label="下一步"
                  onClick={() =>
                    handleSelectStep((activeStepIndex + 1) % TOUR_STEPS.length)
                  }
                >
                  <ChevronRight size={17} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                className="btn home-control-btn"
                onClick={handleReplayIntro}
              >
                <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
                <span>重放入场</span>
              </button>
            </div>
          </div>

          <div
            className="home-tour-stage"
            onMouseEnter={() => setTourHoverPaused(true)}
            onMouseLeave={() => setTourHoverPaused(false)}
            onFocus={() => setTourHoverPaused(true)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                setTourHoverPaused(false)
              }
            }}
          >
            <div
              ref={stepListRef}
              className="home-step-list"
              role="tablist"
              aria-label="五步学习路径"
            >
              {TOUR_STEPS.map((step, index) => {
                const isActive = index === activeStepIndex
                return (
                  <button
                    key={step.id}
                    ref={(el) => {
                      tabRefs.current[index] = el
                    }}
                    type="button"
                    role="tab"
                    id={`home-tab-${step.id}`}
                    aria-selected={isActive}
                    aria-controls="home-tour-panel"
                    tabIndex={isActive ? 0 : -1}
                    className={`home-step-item${isActive ? ' is-active' : ''}`}
                    onClick={() => handleSelectStep(index)}
                    onKeyDown={(event) => handleStepKeyDown(event, index)}
                  >
                    <span className="home-step-num" aria-hidden="true">
                      {step.index}
                    </span>
                    <span className="home-step-body">
                      <span className="home-step-name">{step.title}</span>
                      <span className="home-step-desc">{step.summary}</span>
                    </span>
                    {isActive && tourPlaying && !tourHoverPaused && !reducedMotion && (
                      <span
                        key={`${step.id}-progress`}
                        className="home-step-progress"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                )
              })}
            </div>

            <div
              id="home-tour-panel"
              role="tabpanel"
              aria-labelledby={`home-tab-${activeStep.id}`}
              className="panel home-preview-panel"
            >
              <div className="home-preview-bar">
                <div className="home-preview-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
                <span className="home-preview-route">
                  {activeStep.index} {activeStep.routeTitle}
                </span>
                <a className="btn primary home-preview-cta" href={href(activeStep.path)}>
                  <span>{activeStep.actionLabel}</span>
                  <ArrowRight size={15} strokeWidth={2.1} aria-hidden="true" />
                </a>
              </div>

              <div className="home-preview-canvas">
                <div key={activeStep.id} className="home-schematic-wrap">
                  <StepSchematic stepId={activeStep.id} />
                </div>
              </div>

              <div className="home-preview-foot">
                <p className="home-preview-note">{activeStep.summary}</p>
                <div className="home-preview-links">
                  {activeStep.secondaryPath && activeStep.secondaryLabel && (
                    <a
                      className="text-link home-secondary-link"
                      href={href(activeStep.secondaryPath, activeStep.secondaryParams)}
                    >
                      {activeStep.secondaryLabel}
                    </a>
                  )}
                  <a
                    className="btn home-mobile-cta"
                    href={href(activeStep.path)}
                  >
                    <span>{activeStep.actionLabel}</span>
                    <ArrowRight size={15} strokeWidth={2.1} aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
