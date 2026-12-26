import { useId, useSyncExternalStore, type ReactNode } from 'react'
import { BookOpen, Bookmark, Check, ChevronRight, Clock, FileText, Layers, ListOrdered, Minus, Play, Plus, Save, Search, Shuffle, Sparkles, type LucideIcon } from 'lucide-react'
import type { ChapterId } from './chapters'

/* 习课会 · 导览微电影舞台：纯展示 SVG，状态全部由外部 active 驱动，过渡只用 CSS。 */
const C = { bg: '#eef3f8', ink: '#17325c', sub: '#516985', line: '#dce6f1', sky: '#2677be', skyL: '#e4f1fd', paper: '#fffdf7', gold: '#f0b43c', goldL: '#fdf1d6', goldD: '#8e6009', soft: '#f5f8fb' }
const CSS = `.xsc text{font-family:"PingFang SC","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif}
.xsc *{transition:fill .28s ease,stroke .28s ease,opacity .32s ease,transform .48s cubic-bezier(.2,.8,.2,1),stroke-dashoffset .8s cubic-bezier(.4,0,.2,1)}
.xsc .xm,.xsc .xsc-ring{transform-box:fill-box;transform-origin:center}
.xsc-ring{opacity:0;animation:xsc-ring .7s ease-out}
.xsc .xsc-swap > .xm{transition-duration:.14s,.14s,.13s,.24s,.8s}
@keyframes xsc-ring{from{opacity:.6;transform:scale(1)}to{opacity:0;transform:scale(1.18)}}
@media (prefers-reduced-motion:reduce){.xsc *{transition:none!important;animation:none!important}}`

type Pt = { x: number; y: number }
type Rect = Pt & { w: number; h: number }
type On = { on: (k: string) => boolean }

/* ---------- 基础件 ---------- */
function T({ x, y, s = 14, c = C.ink, w = 500, a = 'start', children }: Pt & { s?: number; c?: string; w?: number; a?: 'start' | 'middle' | 'end'; children: ReactNode }) {
  return <text x={x} y={y} fontSize={s} fontWeight={w} textAnchor={a} dominantBaseline="central" style={{ fill: c }}>{children}</text>
}
function Mo({ o = 1, dx = 0, dy = 0, r = 0, s = 1, sx, delay = 0, origin, children }: { o?: number; dx?: number; dy?: number; r?: number; s?: number; sx?: number; delay?: number; origin?: string; children: ReactNode }) {
  return <g className="xm" style={{ opacity: o, transform: `translate(${dx}px,${dy}px) rotate(${r}deg) scale(${sx ?? s},${s})`, transitionDelay: delay ? `${delay}ms` : undefined, transformOrigin: origin }}>{children}</g>
}
function Stages({ i, items, delay = 0 }: { i: number; items: ReactNode[]; delay?: number }) {
  return <g className="xsc-swap">{items.map((n, k) => <Mo key={k} o={k === i ? 1 : 0} dy={(k - i) * 9} delay={delay + (k === i ? 115 : 0)}>{n}</Mo>)}</g>
}
function Ico({ I, x, y, s = 18, c = C.ink, sw = 2, f }: Pt & { I: LucideIcon; s?: number; c?: string; sw?: number; f?: string }) {
  return <I x={x - s / 2} y={y - s / 2} size={s} color={c} strokeWidth={sw} {...(f ? { fill: f } : {})} />
}
function Bar({ x, y, w, h = 6, c = C.line }: Pt & { w: number; h?: number; c?: string }) {
  return <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={c} />
}
function Panel({ x, y, w, h, r = 14, fill = '#fff', line = C.line }: Rect & { r?: number; fill?: string; line?: string }) {
  return <><rect x={x} y={y + 3} width={w} height={h} rx={r} fill={C.ink} opacity={0.06} /><rect x={x} y={y} width={w} height={h} rx={r} strokeWidth={1.2} style={{ fill, stroke: line }} /></>
}
function Ring({ on, x, y, w, h, r }: Rect & { on: boolean; r: number }) {
  return on ? <rect className="xsc-ring" x={x - 2} y={y - 2} width={w + 4} height={h + 4} rx={r + 2} fill="none" stroke={C.sky} strokeWidth={2} /> : null
}
function Head({ I, title }: { I: LucideIcon; title: string }) {
  return <><rect x={28} y={22} width={34} height={34} rx={10} fill={C.skyL} /><Ico I={I} x={45} y={39} c={C.sky} /><T x={74} y={39} s={22} w={700}>{title}</T></>
}
function Pill({ x, y, w, h = 34, label, on, aim }: Pt & { w: number; h?: number; label: string; on: boolean; aim?: string }) {
  return <g data-aim={aim}>
    <rect x={x} y={y} width={w} height={h} rx={h / 2} strokeWidth={1.2} style={{ fill: on ? C.sky : '#fff', stroke: on ? C.sky : C.line }} />
    <Mo o={on ? 1 : 0} s={on ? 1 : 0.4}><Ico I={Check} x={x + 18} y={y + h / 2} s={14} c="#fff" sw={3} /></Mo>
    <Mo dx={on ? 7 : 0}><T x={x + w / 2} y={y + h / 2} w={600} a="middle" c={on ? '#fff' : C.ink}>{label}</T></Mo>
    <Ring on={on} x={x} y={y} w={w} h={h} r={h / 2} />
  </g>
}
function Tag({ x, y, label, gold }: Pt & { label: string; gold?: boolean }) {
  const w = label.length * 12 + 16
  return <><rect x={x} y={y} width={w} height={20} rx={6} fill={gold ? C.goldL : C.skyL} /><T x={x + w / 2} y={y + 10} s={11} w={700} a="middle" c={gold ? C.goldD : C.sky}>{label}</T></>
}
function SaveBtn({ x, y, w, h = 36, on, label, done }: Pt & { w: number; h?: number; on: boolean; label: string; done: string }) {
  const cx = x + w / 2 + 10, cy = y + h / 2
  const face = (I: LucideIcon, t: string) => <><Ico I={I} x={cx - t.length * 7.5 - 14} y={cy} s={16} c="#fff" sw={2.4} /><T x={cx} y={cy} s={15} w={700} c="#fff" a="middle">{t}</T></>
  return <g data-aim="save">
    <rect x={x} y={y} width={w} height={h} rx={h / 2} style={{ fill: on ? C.ink : C.sky }} />
    <Stages i={on ? 1 : 0} items={[face(Save, label), face(Check, done)]} />
    <Ring on={on} x={x} y={y} w={w} h={h} r={h / 2} />
  </g>
}
function Seg({ x, y, w, h = 40, opts, idx, aims }: Pt & { w: number; h?: number; opts: string[]; idx: number; aims: Partial<Record<number, string>> }) {
  const cw = w / opts.length
  return <g>
    <rect x={x} y={y} width={w} height={h} rx={12} fill="#edf2f8" />
    <Mo dx={idx * cw}><rect x={x + 3} y={y + 4} width={cw - 6} height={h - 6} rx={9} fill={C.ink} opacity={0.06} /><rect x={x + 3} y={y + 3} width={cw - 6} height={h - 6} rx={9} fill="#fff" /></Mo>
    {opts.map((o, k) => <g key={o} data-aim={aims[k]}>
      <rect x={x + k * cw} y={y} width={cw} height={h} fill="transparent" />
      <T x={x + k * cw + cw / 2} y={y + h / 2} s={15} w={k === idx ? 700 : 500} c={k === idx ? C.sky : C.sub} a="middle">{o}</T>
    </g>)}
  </g>
}
function Cloud({ x, y, k = 1 }: Pt & { k?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${k})`} fill="#fff"><ellipse cx={0} cy={6} rx={28} ry={8} /><circle cx={-10} cy={1} r={10} /><circle cx={6} cy={-2} r={13} /></g>
}
function Sheet({ x, y }: Pt) {
  return <g><path d={`M${x} ${y}h17l7 7v23h-24z`} fill={C.paper} stroke="#c9d6e4" /><path d={`M${x + 17} ${y}v7h7`} fill="none" stroke="#c9d6e4" />
    {[14, 17, 10].map((w, k) => <Bar key={k} x={x + 4} y={y + 12 + k * 6} w={w} h={2} c="#c9d6e4" />)}</g>
}

/* ---------- 第一章 找课程 ---------- */
const COURSE = [['课程导读', '课堂笔记', '例题讲解'], ['基础概念', '配套讲义', '方法小结']]
const TINT = [['#e4f1fd', '#fdf1d6', '#e6f4ee'], ['#dde9fb', '#e4f1fd', '#fdf1d6']]
function Courses({ on }: On) {
  const chip = on('chip'), entry = on('entry'), i = chip ? 1 : 0
  const cid = `xsc${useId().replace(/[^\w-]/g, '')}`
  return <>
    <Head I={BookOpen} title="找课程" />
    <rect x={380} y={21} width={232} height={34} rx={17} fill="#fff" stroke={C.line} />
    <Ico I={Search} x={401} y={38} s={15} c={C.sub} /><T x={416} y={38} s={13} c={C.sub}>搜索课程名称</T>
    {['全部', '公共课', '专业课', '实验课'].map((l, k) => <Pill key={l} x={28 + k * 98} y={72} w={88} label={l} on={chip ? k === 2 : k === 0} aim={k === 2 ? 'chip' : undefined} />)}
    <Mo dy={entry ? -4 : 0}>
      <Panel x={28} y={122} w={300} h={216} r={16} line={entry ? C.sky : C.line} />
      <defs>
        <linearGradient id={`${cid}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cfe6fb" /><stop offset="1" stopColor="#f1f7fd" /></linearGradient>
        <clipPath id={`${cid}c`}><path d="M29 234V138a15 15 0 0 1 15-15h268a15 15 0 0 1 15 15v96z" /></clipPath>
      </defs>
      <g clipPath={`url(#${cid}c)`}>
        <rect x={28} y={122} width={300} height={112} fill={`url(#${cid}g)`} />
        <circle cx={284} cy={154} r={28} fill={C.gold} opacity={0.16} /><circle cx={284} cy={154} r={15} fill={C.gold} />
        <Cloud x={84} y={150} /><Cloud x={206} y={136} k={0.7} />
        <path d="M28 234C86 204 136 214 186 222S288 196 330 208V234Z" fill="#bcdcf6" />
        <path d="M28 234C70 220 120 226 160 230S260 214 330 224V234Z" fill="#9fcbef" />
        <path d="M178 222C160 212 136 212 118 216V186C136 182 160 182 178 192ZM178 222C196 212 220 212 238 216V186C220 182 196 182 178 192Z" fill={C.paper} stroke={C.ink} strokeOpacity={0.25} />
        <path d="M128 197q20-4 40 2M128 206q20-4 40 2M188 199q20-6 40-2M188 208q20-6 40-2" stroke={C.sky} strokeOpacity={0.5} fill="none" />
        <path d="M232 170l26-12-8 22-6-7z" fill="#fff" stroke={C.sky} strokeWidth={1.2} strokeLinejoin="round" />
        <path d="M228 174q-30 14-52 4" stroke={C.sky} strokeDasharray="2 4" fill="none" opacity={0.6} />
        <Mo o={entry ? 1 : 0}>
          <rect x={28} y={122} width={300} height={112} fill={C.ink} opacity={0.32} />
          <Mo s={entry ? 1 : 0.6}><circle cx={178} cy={172} r={22} fill="#fff" /><Ico I={Play} x={180} y={172} s={18} c={C.sky} f={C.sky} /></Mo>
          <Bar x={44} y={222} w={268} h={4} c="rgba(255,255,255,.55)" />
          <rect className="xm" x={44} y={222} width={268} height={4} rx={2} fill={C.gold} style={{ transform: `scaleX(${entry ? 0.34 : 0})`, transformOrigin: 'left center', transition: 'transform 1.4s cubic-bezier(.3,.7,.2,1) .25s' }} />
        </Mo>
      </g>
      <Tag x={46} y={246} label="精讲" gold />
      <Stages i={i} items={['课程导学', '专业课 · 基础导学'].map(t => <T x={96} y={256} s={17} w={700}>{t}</T>)} />
      <Ico I={Clock} x={52} y={281} s={13} c={C.sub} /><T x={64} y={281} s={12} c={C.sub}>查看配套讲义与练习</T>
      <g data-aim="entry">
        <rect x={46} y={298} width={128} height={30} rx={15} style={{ fill: entry ? C.ink : C.sky }} />
        <Stages i={entry ? 1 : 0} items={['进入网课', '网课预览'].map(t => <><Ico I={Play} x={70} y={313} s={12} c="#fff" f="#fff" /><T x={118} y={313} s={13} w={700} c="#fff" a="middle">{t}</T></>)} />
        <Ring on={entry} x={46} y={298} w={128} h={30} r={15} />
      </g>
      <Stages i={entry ? 1 : 0} items={['课程介绍', '进入网课 →'].map(t => <T x={310} y={313} s={12} c={C.sub} a="end">{t}</T>)} />
    </Mo>
    {[Layers, FileText, Sparkles].map((I, k) => { const y = 122 + k * 75; return <g key={k}>
      <Panel x={344} y={y} w={268} h={64} />
      <rect x={354} y={y + 8} width={48} height={48} rx={11} style={{ fill: TINT[i][k], transitionDelay: `${k * 70}ms` }} />
      <Ico I={I} x={378} y={y + 32} s={20} c={C.sky} />
      <Stages i={i} delay={k * 70} items={COURSE.map(r => <T x={416} y={y + 24} s={15} w={600}>{r[k]}</T>)} />
      <Bar x={416} y={y + 40} w={128} />
      <Mo o={chip ? 1 : 0} sx={chip ? 1 : 0.01} origin="left center" delay={k * 70 + 150}><Bar x={416} y={y + 40} w={[84, 52, 30][k]} c={C.sky} /></Mo>
      <Ico I={ChevronRight} x={592} y={y + 32} s={16} c={C.sub} />
    </g> })}
  </>
}

/* ---------- 第二章 查资料 ---------- */
const LIB = [
  { t: '期末真题 · 附解析', m: '近年 · 附答案解析', k: true, r: true, a: true },
  { t: '章节讲义', m: '讲义 · 课堂整理', k: false, r: true, a: false },
  { t: '期末真题 · 试题', m: '近年 · 仅试题', k: true, r: true, a: false },
  { t: '期末真题 · 往年卷', m: '往年 · 附答案解析', k: true, r: false, a: true },
]
const DIR: [string, LucideIcon][] = [['全部资料', Layers], ['真题', FileText], ['讲义', BookOpen], ['习题', Bookmark]]
function Library({ on }: On) {
  const kind = on('kind'), year = on('year'), ans = on('answer'), st = [kind, year, ans].filter(Boolean).length
  return <>
    <Head I={FileText} title="查资料" />
    <Stages i={st} items={['全部资料', '真题', '近三年真题', '近三年真题 · 附答案'].map(t => <T x={612} y={30} s={13} w={600} c={C.sub} a="end">{t}</T>)} />
    <Bar x={452} y={46} w={160} />
    <rect className="xm" x={452} y={46} width={160} height={6} rx={3} fill={C.sky} style={{ transform: `scaleX(${[1, 0.46, 0.24, 0.12][st]})`, transformOrigin: 'left center' }} />
    <Panel x={20} y={72} w={150} h={266} />
    <T x={36} y={94} s={12} w={600} c={C.sub}>资料目录</T>
    <Mo dy={kind ? 46 : 0}><rect x={28} y={110} width={134} height={38} rx={10} fill={C.skyL} /><rect x={28} y={120} width={3} height={18} rx={1.5} fill={C.sky} /></Mo>
    {DIR.map(([l, I], k) => { const y = 110 + k * 46, sel = kind ? k === 1 : k === 0; return <g key={l} data-aim={k === 1 ? 'kind' : undefined}>
      <rect x={28} y={y} width={134} height={38} rx={10} fill="transparent" />
      <Mo o={kind && !sel ? 0.42 : 1}>
        <Ico I={I} x={48} y={y + 19} s={16} c={sel ? C.sky : C.sub} />
        <T x={64} y={y + 19} w={sel ? 700 : 500} c={sel ? C.ink : C.sub}>{l}</T>
        {sel && <Ico I={Check} x={146} y={y+19} s={14} c={C.sky}/>}
      </Mo>
    </g> })}
    <T x={36} y={312} s={12} c={C.sub}>已筛选</T>
    {[0, 1, 2].map(k => <circle key={k} cx={124 + k * 14} cy={312} r={4} style={{ fill: k < st ? C.sky : C.line }} />)}
    <Pill x={186} y={72} w={110} label="近三年" on={year} aim="year" />
    <Pill x={306} y={72} w={110} label="附答案" on={ans} aim="answer" />
    <T x={612} y={89} s={12} c={C.sub} a="end">按时间排序</T>
    {LIB.map((r, k) => { const y = 122 + k * 54, hit = (!kind || r.k) && (!year || r.r) && (!ans || r.a), lit = hit && st > 0; return <Mo key={r.t} o={hit ? 1 : 0.32} dx={hit ? 0 : 8} delay={k * 50}>
      <Panel x={186} y={y} w={426} h={46} r={12} line={lit ? '#bcdcf6' : C.line} />
      <rect x={186} y={y + 12} width={3} height={22} rx={1.5} fill={C.sky} style={{ opacity: lit ? 1 : 0 }} />
      <Sheet x={200} y={y + 8} />
      <T x={240} y={y + 16} w={600}>{r.t}</T>
      <T x={240} y={y + 33} s={11} c={C.sub}>{r.m}</T>
      <Tag x={504} y={y + 13} label={r.k ? '真题' : '讲义'} />
      <Mo o={ans && r.a ? 1 : 0} s={ans && r.a ? 1 : 0.6}><Tag x={552} y={y + 13} label="附答案" gold /></Mo>
    </Mo> })}
  </>
}

/* ---------- 第三章 组试卷 ---------- */
const ROWS = [{ l: '单选题', n: 5, p: 2 }, { l: '填空题', n: 5, p: 2 }, { l: '计算题', n: 8, p: 8 }, { l: '证明题', n: 2, p: 8 }]
function Compose({ on }: On) {
  const plus = on('plus'), save = on('save'), i = plus ? 1 : 0
  const num = (t: string, x: number, y: number, s: number, c: string = C.ink) => <T x={x} y={y} s={s} w={800} c={c} a={x > 560 ? 'end' : 'middle'}>{t}</T>
  return <>
    <g transform="rotate(-2 153 184)">
      <Panel x={30} y={28} w={246} h={312} r={6} fill={C.paper} />
      <T x={153} y={58} s={20} w={800} a="middle">组卷结构预览</T>
      <Stages i={i} items={['共 20 题 · 满分 100 分', '共 21 题 · 满分 102 分'].map(t => <T x={153} y={80} s={11} c={C.sub} a="middle">{t}</T>)} />
      <line x1={50} x2={256} y1={94} y2={94} stroke="#e3dccd" strokeDasharray="4 3" />
      <T x={50} y={112} s={12} w={700}>一、单选题</T>
      {[0, 1, 2, 3, 4, 5].map(k => <Mo key={k} o={k < 5 || plus ? 1 : 0} s={k < 5 || plus ? 1 : 0.3}>
        <rect x={50 + k * 34} y={124} width={28} height={24} rx={6} strokeWidth={1.2} fill={k === 5 ? C.goldL : '#fff'} stroke={k === 5 ? C.gold : '#d8e1ec'} />
        <T x={64 + k * 34} y={136} s={11} w={600} c={k === 5 ? C.goldD : C.sub} a="middle">{k + 1}</T>
      </Mo>)}
      <T x={50} y={170} s={12} w={700}>二、填空题</T>
      {[0, 1, 2].map(k => <g key={k}><Bar x={50} y={182 + k * 16} w={[110, 92, 124][k]} h={5} c="#dfe5ec" /><line x1={[166, 148, 180][k]} x2={[214, 200, 236][k]} y1={188 + k * 16} y2={188 + k * 16} stroke={C.sky} strokeOpacity={0.5} /></g>)}
      <T x={50} y={242} s={12} w={700}>三、计算题与证明题</T>
      {[0, 1].map(k => <g key={k}><rect x={50} y={254 + k * 36} width={206} height={28} rx={6} fill="#f4f0e6" /><Bar x={60} y={265 + k * 36} w={[120, 90][k]} h={5} c="#ddd4c2" /></g>)}
      <Mo o={save ? 1 : 0} s={save ? 1 : 1.5} r={save ? -12 : -28}>
        <circle cx={220} cy={296} r={28} fill="none" stroke={C.goldD} strokeWidth={2.5} />
        <circle cx={220} cy={296} r={22} fill={C.goldL} fillOpacity={0.7} stroke={C.goldD} />
        <T x={220} y={296} s={13} w={800} c={C.goldD} a="middle">已保存</T>
      </Mo>
    </g>
    <Panel x={298} y={28} w={314} h={312} />
    <T x={318} y={56} s={18} w={700}>题型配置</T>
    <T x={596} y={56} s={12} c={C.sub} a="end">可调整题数与分值</T>
    {ROWS.map((r, k) => { const y = 74 + k * 41, cy = y + 18, first = k === 0, hot = first && plus; return <g key={r.l}>
      <rect x={310} y={y} width={290} height={36} rx={10} style={{ fill: hot ? C.skyL : C.soft }} />
      <T x={324} y={cy} s={15} w={600}>{r.l}</T>
      <circle cx={420} cy={cy} r={12} fill="#fff" stroke={C.line} /><Ico I={Minus} x={420} y={cy} s={12} c={C.sub} sw={2.5} />
      {first ? <Stages i={i} items={['5', '6'].map(v => num(v, 448, cy, 17))} /> : num(String(r.n), 448, cy, 17)}
      <g data-aim={first ? 'plus' : undefined}>
        <circle cx={476} cy={cy} r={12} strokeWidth={1.2} style={{ fill: hot ? C.sky : '#fff', stroke: first ? C.sky : C.line }} />
        <Ico I={Plus} x={476} y={cy} s={12} c={hot ? '#fff' : first ? C.sky : C.sub} sw={2.5} />
        {first && <Ring on={plus} x={464} y={y + 6} w={24} h={24} r={12} />}
      </g>
      <T x={500} y={cy} s={12} c={C.sub}>× {r.p} 分</T>
      {first ? <Stages i={i} items={['10 分', '12 分'].map(v => num(v, 588, cy, 15))} /> : num(`${r.n * r.p} 分`, 588, cy, 15)}
    </g> })}
    <rect x={310} y={240} width={290} height={48} rx={12} fill={C.goldL} />
    <T x={326} y={264} s={13} w={600} c={C.goldD}>合计</T>
    <Stages i={i} items={['20 题', '21 题'].map(v => num(v, 400, 264, 24))} />
    <Stages i={i} items={['100 分', '102 分'].map(v => num(v, 588, 264, 24, C.goldD))} />
    <SaveBtn x={310} y={298} w={290} h={34} on={save} label="保存配置" done="配置已保存" />
  </>
}

/* ---------- 第四章 速刷设置 ---------- */
const FAN = [0, -8, 7, -13, 11, -5, 15, -10, 4, -16]
function Review({ on }: On) {
  const cnt = on('count'), rnd = on('order'), save = on('save'), total = cnt ? 5 : 10
  return <>
    <Head I={Clock} title="速刷" />
    <circle cx={162} cy={176} r={96} fill={C.skyL} opacity={0.75} />
    <circle cx={162} cy={176} r={114} fill="none" stroke="#d3e5f6" strokeDasharray="2 6" />
    {FAN.map((_, n) => 9 - n).map(k => { const f = FAN[k], vis = k < total; return <Mo key={k} o={vis ? 1 : 0} dx={rnd ? f * 1.5 : k * 3} dy={(rnd ? -Math.abs(f) * 0.3 : -k * 3) + (vis ? 0 : 18)} r={rnd ? f : 0} delay={(9 - k) * 22}>
      <rect x={102} y={98} width={120} height={156} rx={12} strokeWidth={1.2} fill={k ? (k % 2 ? '#f8fbfe' : '#eef5fc') : '#fff'} stroke={k ? '#d3e0ee' : '#bcdcf6'} />
      {k === 0 && <>
        <circle cx={124} cy={122} r={12} fill={C.skyL} />
        <Stages i={rnd ? 1 : 0} items={['1', '7'].map(t => <T x={124} y={122} s={12} w={800} c={C.sky} a="middle">{t}</T>)} />
        <Bar x={144} y={119} w={56} c="#e3eaf2" />
        <Bar x={116} y={146} w={92} c="#d7e2ee" /><Bar x={116} y={160} w={68} c="#d7e2ee" />
        {['A', 'B', 'C', 'D'].map((l, j) => <g key={l}>
          <rect x={116 + (j % 2) * 48} y={180 + Math.floor(j / 2) * 32} width={44} height={26} rx={7} fill={j === 1 ? C.goldL : C.soft} stroke={j === 1 ? C.gold : '#e1e8f0'} />
          <T x={138 + (j % 2) * 48} y={193 + Math.floor(j / 2) * 32} s={11} w={700} c={j === 1 ? C.goldD : C.sub} a="middle">{l}</T>
        </g>)}
      </>}
    </Mo> })}
    <Mo o={save ? 1 : 0} s={save ? 1 : 0.4}><circle cx={222} cy={98} r={13} fill={C.gold} stroke="#fff" strokeWidth={2} /><Ico I={Check} x={222} y={98} s={14} c="#fff" sw={3} /></Mo>
    <Stages i={cnt ? 1 : 0} items={['每组 10 题', '每组 5 题'].map(t => <T x={162} y={304} s={22} w={800} a="middle">{t}</T>)} />
    <Stages i={rnd ? 1 : 0} items={[<><Ico I={ListOrdered} x={124} y={330} s={14} c={C.sub} /><T x={170} y={330} s={12} c={C.sub} a="middle">按题号顺序</T></>, <><Ico I={Shuffle} x={130} y={330} s={14} c={C.sky} /><T x={170} y={330} s={12} w={700} c={C.sky} a="middle">随机打乱</T></>]} />
    <Panel x={320} y={26} w={292} h={314} />
    <T x={340} y={56} s={18} w={700}>速刷设置</T>
    <T x={340} y={88} s={13} c={C.sub}>每组题数</T>
    <Seg x={340} y={100} w={252} opts={['5 题', '10 题', '20 题']} idx={cnt ? 0 : 1} aims={{ 0: 'count' }} />
    <T x={340} y={162} s={13} c={C.sub}>出题顺序</T>
    <Seg x={340} y={174} w={252} opts={['顺序', '随机']} idx={rnd ? 1 : 0} aims={{ 1: 'order' }} />
    <rect x={340} y={230} width={252} height={44} rx={10} fill={C.soft} />
    <Ico I={Sparkles} x={360} y={252} s={16} c={C.gold} />
    <Stages i={(cnt ? 1 : 0) + (rnd ? 2 : 0)} items={[0, 1, 2, 3].map(n => <T x={376} y={252} s={13} w={600}>{`每组 ${n & 1 ? 5 : 10} 题 · ${n & 2 ? '随机出题' : '顺序出题'}`}</T>)} />
    <SaveBtn x={340} y={290} w={252} on={save} label="自动保存" done="偏好已保存" />
  </>
}

/* ---------- 第五章 刷考点 ---------- */
const SATS: [number, number, number, string][] = [[72, 98, 15, '定义'], [236, 92, 13, '性质'], [44, 204, 9, ''], [86, 292, 16, '例题'], [236, 288, 12, '易错']]
function Knowledge({ on }: On) {
  const pt = on('point'), note = on('note')
  return <>
    <Head I={Sparkles} title="刷考点" />
    {SATS.map(([x, y, r, l], k) => <g key={k}>
      <line x1={150} y1={190} x2={x} y2={y} strokeDasharray="3 5" strokeWidth={1.5} style={{ stroke: pt ? '#a9d1f3' : C.line }} />
      <circle cx={x} cy={y} r={r} strokeWidth={1.5} style={{ fill: pt ? C.skyL : '#fff', stroke: pt ? C.sky : '#c9d6e4', transitionDelay: `${k * 60}ms` }} />
      {l && <T x={x} y={y + r + 12} s={11} c={C.sub} a="middle">{l}</T>}
    </g>)}
    {[104, 258].map((y, k) => { const d = `M186 190C244 190 244 ${y} 300 ${y}`; return <g key={y}>
      <path d={d} fill="none" stroke={C.line} strokeWidth={1.5} strokeDasharray="3 5" />
      <path d={d} fill="none" stroke={C.sky} strokeWidth={2.2} pathLength={1} strokeDasharray="1 1" style={{ strokeDashoffset: pt ? 0 : 1, transitionDelay: `${k * 160}ms` }} />
      <circle cx={300} cy={y} r={4} fill={C.sky} style={{ opacity: pt ? 1 : 0, transitionDelay: `${k * 160 + 500}ms` }} />
    </g> })}
    <g data-aim="point">
      <Mo o={pt ? 1 : 0} s={pt ? 1 : 0.7}><circle cx={150} cy={190} r={50} fill={C.sky} opacity={0.12} /></Mo>
      <circle cx={150} cy={190} r={36} strokeWidth={2} style={{ fill: pt ? C.sky : '#fff', stroke: C.sky }} />
      <T x={150} y={177} s={11} w={600} c={pt ? '#d6ebfd' : C.sub} a="middle">章节</T>
      <T x={150} y={197} s={17} w={800} c={pt ? '#fff' : C.ink} a="middle">考点 A</T>
      <Ring on={pt} x={114} y={154} w={72} h={72} r={36} />
    </g>
    <Mo o={pt ? 1 : 0.5}>
      <Panel x={300} y={50} w={150} h={108} line={pt ? '#bcdcf6' : C.line} />
      <Ico I={FileText} x={320} y={74} s={16} c={C.sky} /><T x={334} y={74} s={15} w={700}>相关题目</T>
      <Bar x={316} y={94} w={118} /><Bar x={316} y={108} w={84} />
      <T x={316} y={136} s={12} w={700} c={C.sky}>查看相关题目 ›</T>
    </Mo>
    <g data-aim="note">
      <Mo o={pt ? 1 : 0.5}>
        <Panel x={300} y={204} w={150} h={108} line={note ? C.gold : pt ? '#bcdcf6' : C.line} />
        <Ico I={Bookmark} x={320} y={228} s={16} c={C.goldD} /><T x={334} y={228} s={15} w={700}>考点笔记</T>
        <Bar x={316} y={248} w={118} /><Bar x={316} y={262} w={96} />
        <Stages i={note ? 1 : 0} items={['展开笔记 ›', '已展开'].map(t => <T x={316} y={290} s={12} w={700} c={C.goldD}>{t}</T>)} />
      </Mo>
      <Ring on={note} x={300} y={204} w={150} h={108} r={14} />
    </g>
    <rect x={470} y={40} width={142} height={292} rx={10} fill="none" stroke="#cad8e6" strokeDasharray="4 6" />
    <path d="M450 258H470" stroke={C.gold} strokeWidth={2} style={{ opacity: note ? 1 : 0 }} />
    <Mo o={note ? 1 : 0} sx={note ? 1 : 0.12} origin="left center">
      <Panel x={470} y={40} w={142} h={292} r={10} fill={C.paper} />
      {Array.from({ length: 10 }, (_, k) => <line key={k} x1={478} x2={604} y1={92 + k * 22} y2={92 + k * 22} stroke="#ebf0f6" />)}
      <line x1={488} x2={488} y1={44} y2={328} stroke="#f4d9a0" />
      <T x={498} y={68} s={16} w={800}>小笔记</T>
      <rect x={496} y={100} width={92} height={11} rx={3} fill={C.goldL} /><Bar x={498} y={103} w={84} h={5} c="#3d5a80" />
      <Bar x={498} y={125} w={96} h={5} c="#c3d1e0" /><Bar x={498} y={147} w={70} h={5} c="#c3d1e0" />
      <rect x={494} y={168} width={108} height={54} rx={8} fill={C.skyL} stroke={C.sky} strokeDasharray="3 3" />
      <T x={504} y={184} s={12} w={800} c={C.sky}>要点</T><Bar x={504} y={200} w={84} h={5} c="#9cc8ef" /><Bar x={504} y={210} w={56} h={5} c="#9cc8ef" />
      {[246, 268].map((y, k) => <g key={y}><Ico I={Check} x={502} y={y} s={12} c={C.sky} sw={3} /><Bar x={514} y={y - 3} w={[70, 56][k]} h={5} c="#c3d1e0" /></g>)}
      <Bar x={498} y={301} w={44} h={5} c="#c3d1e0" /><circle cx={592} cy={308} r={6} fill={C.gold} />
    </Mo>
  </>
}

// On small screens the demo keeps the action in focus at reading size.
// The same cue keys drive both layouts and every target stays measurable.
const narrow = window.matchMedia('(max-width: 600px)')
function watchSize(notify:()=>void) {
  narrow.addEventListener('change',notify)
  return () => narrow.removeEventListener('change',notify)
}
function Compact({ id, on }: On & { id:ChapterId }) {
  if (id === 'courses') {
    const picked = on('chip'), open = on('entry')
    return <>
      {['全部','专业课','公共课'].map((label,i)=>
        <Pill key={label} x={15+i*105} y={14} w={100} label={label} on={picked ? i===1 : i===0} aim={i===1 ? 'chip' : undefined} />
      )}
      <Panel x={15} y={60} w={310} h={148} line={open ? C.sky : C.line}/>
      <rect x={24} y={69} width={292} height={74} rx={10} fill="#cce6fc"/>
      <circle cx={246} cy={95} r={13} fill={C.gold}/>
      <Cloud x={65} y={97} k={.7}/><Cloud x={275} y={115} k={.8}/>
      <Mo dy={picked ? -4 : 0}>
        <path d="M170 102Q140 91 112 97V130Q142 124 170 136Q198 124 228 130V97Q198 91 170 102Z" fill={C.paper} stroke="#96bfde"/>
        <path d="M170 102V136M124 106L154 108M124 114L150 116M186 109L216 106M186 117L208 115" stroke="#7fb4d9" strokeLinecap="round" strokeWidth={2}/>
      </Mo>
      <Mo o={open ? 1 : 0} s={open ? 1 : .72}>
        <circle cx={170} cy={105} r={21} fill={C.ink}/><Ico I={Play} x={171} y={105} s={19} c="#fff" f="#fff"/>
      </Mo>
      <T x={31} y={174} s={16} w={700}>{picked ? '专业课 · 基础导学' : '课程导学'}</T>
      <g data-aim="entry">
        <rect x={200} y={157} width={110} height={35} rx={17.5} fill={open ? C.ink : C.sky}/>
        <T x={255} y={175} s={15} w={700} c="#fff" a="middle">{open ? '网课预览' : '进入网课'}</T>
      </g>
    </>
  }
  if (id === 'library') return <>
    {['真题','近三年','附答案'].map((label,i)=>{
      const key=['kind','year','answer'][i]
      return <Pill key={key} x={14+i*106} y={14} w={100} label={label} aim={key} on={on(key)}/>
    })}
    {[LIB[0],LIB[2],LIB[1]].map((r,i)=>{
      const y=63+51*i
      const matches=(!on('kind') || r.k) && (!on('year') || r.r) && (!on('answer') || r.a)
      return <Mo key={r.t} o={matches ? 1 : .32} dx={matches ? 0 : 5}>
        <Panel x={14} y={y} w={312} h={43} line={on('answer') && matches ? C.sky : C.line} r={10}/>
        <Sheet x={26} y={y+6}/>
        <T x={64} y={y+22} w={650} s={15}>{r.t}</T>
        <T x={309} y={y+22} c={r.a ? C.sky : C.sub} a="end">{r.a ? '附答案' : r.k ? '仅试题' : '讲义'}</T>
      </Mo>
    })}
  </>
  if (id === 'compose') {
    const n=on('plus') ? 6 : 5
    return <>
      <Panel x={14} y={13} w={312} h={196}/>
      <T x={30} y={38} s={17} w={750}>单选题</T>
      <T x={30} y={69} c={C.sub}>每题 2 分</T>
      <circle cx={177} cy={49} r={17} fill={C.soft} stroke={C.line}/><Ico I={Minus} x={177} y={49}/>
      <T x={224} y={49} w={800} a="middle" s={21}>{n}</T>
      <g data-aim="plus">
        <circle cx={272} cy={49} r={17} fill={on('plus') ? C.sky : C.skyL}/>
        <Ico I={Plus} x={272} y={49} c={on('plus') ? '#fff' : C.sky}/>
      </g>
      <rect x={28} y={91} width={284} height={51} rx={11} fill={C.goldL}/>
      <T x={46} y={117} c={C.goldD} w={650}>合计</T>
      <T x={147} y={117} s={19} w={800} a="middle">{15+n} 题</T>
      <T x={292} y={117} c={C.goldD} w={800} s={19} a="end">{90+2*n} 分</T>
      <SaveBtn x={28} y={158} w={284} on={on('save')} label="保存配置" done="配置已保存"/>
    </>
  }
  if (id === 'review') return <>
    <Panel x={14} y={13} w={312} h={196} />
    <T x={29} y={54} w={650}>每组题数</T>
    <Seg x={99} y={32} w={211} opts={['5 题','10 题','20 题']} idx={on('count') ? 0 : 1} aims={{0:'count'}}/>
    <T x={29} y={115} w={650}>出题顺序</T>
    <Seg x={99} y={94} w={211} opts={['顺序','随机']} idx={on('order') ? 1 : 0} aims={{1:'order'}}/>
    <SaveBtn x={29} y={157} w={281} on={on('save')} label="自动保存" done="偏好已保存"/>
  </>
  const lit = on('point'), note = on('note')
  return <>
    {[58,159].map(y=><path key={y} d={`M111 111 C155 111 136 ${y} 177 ${y}`}
      pathLength={1} strokeDasharray="1 1" strokeWidth={2.5} stroke={C.sky} fill="none" style={{strokeDashoffset:lit ? 0 : 1}}/>)}
    <circle cx={74} cy={111} r={54} fill="none" stroke="#b3d4ed" strokeDasharray="4 6"/>
    <g data-aim="point">
      <circle cx={74} cy={111} r={39} fill={lit ? C.sky : '#fff'} stroke={C.sky} strokeWidth={2}/>
      <T x={74} y={111} c={lit ? '#fff' : C.ink} a="middle" s={17} w={700}>考点</T>
    </g>
    <Mo o={lit ? 1 : .65}>
      <Panel x={175} y={20} w={149} h={77}/>
      <Ico I={FileText} x={198} y={44} c={C.sky}/>
      <T x={216} y={44} s={15} w={650}>相关题目</T>
      <Bar x={193} y={64} w={104}/><Bar x={193} y={77} w={79}/>
    </Mo>
    <g data-aim="note">
      <Panel x={175} y={120} w={149} h={81} line={note ? C.gold : C.line} fill={note ? C.paper : '#fff'}/>
      <Ico I={Bookmark} x={198} y={145} c={C.goldD}/>
      <T x={216} y={145} s={15} w={650}>{note ? '笔记要点' : '考点笔记'}</T>
      <Mo sx={note ? 1 : .5} origin="left center">
        <Bar x={193} y={166} w={111} c={note ? C.gold : C.line}/><Bar x={193} y={180} w={84}/>
      </Mo>
    </g>
  </>
}

const SCENES: Record<ChapterId, (p: On) => ReactNode> = { courses: Courses, library: Library, compose: Compose, review: Review, knowledge: Knowledge }

export function Scene({ id, active }: { id: ChapterId; active: ReadonlySet<string> }) {
  const compact = useSyncExternalStore(watchSize, () => narrow.matches)
  const Body = SCENES[id]
  const on = (k: string) => active.has(k)
  return (
    <svg className="xsc" viewBox={compact ? '0 0 340 224' : '0 0 640 360'} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" style={{ display: 'block', background: C.bg, pointerEvents: 'none' }}>
      <style>{CSS}</style>
      <rect width={640} height={360} fill={C.bg} />
      <circle cx={612} cy={-30} r={160} fill="#e3edf7" />
      <circle cx={-20} cy={380} r={120} fill="#e8f0f8" />
      {compact ? <Compact id={id} on={on}/> : <Body on={on} />}
    </svg>
  )
}
