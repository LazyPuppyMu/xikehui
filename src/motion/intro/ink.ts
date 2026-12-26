/**
 * 习课会 · 首屏片头「笔墨」层（Canvas 2D，透明画布）
 *
 * 画面：两翼各一组手写流线携带课程短词卷入 → 词流化成墨点与光点 →
 * 凝成白色「今天复习哪一课？」并补一笔手写下划线 → 停留可读 →
 * 由右向左松开，墨点让出中轴，沿右上、右下两股风向散去，少量光点
 * 落向真实字标位置 → 3100ms 起整体淡出，3550ms 完全清屏。
 *
 * 接入约定（由外部负责）：
 * - canvas 由宿主 CSS absolute 铺满 hero，pointer-events:none，aria-hidden。
 * - resize(width, height, dpr, compact)：CSS 像素 + 已限幅 DPR。尺寸或模式
 *   变化时重新烘焙素材；相同参数重复调用会被忽略。
 * - draw(t)：t 为桌面标准化毫秒 0..4800，纯函数式取样，可任意前进/回拖。
 * - 本模块不创建 rAF、定时器、监听或 React 状态。
 */

import { motion } from '../timeline'

const PHRASE = motion.phrase
const SEED = 0x58_4b_48
const T_TOTAL = motion.intro.desktop
const T_FADE = motion.intro.phases.paper[0]
export const T_CLEAR = 3550
const [RIB_START, RIB_END] = motion.intro.phases.ribbons
const [GATHER_START] = motion.intro.phases.gather
const HOLD_END = motion.intro.phases.hold[1]
const RELEASE_SPAN = 380
const APPEAR = 220

const { desktopDots: CAP_DESKTOP, mobileDots: CAP_COMPACT,
  ribbonLines: LANES_DESKTOP, mobileLines: LANES_COMPACT } = motion.limits
const LUT_N = 112

const LIGHT_SPRITE_SCALE = 2.6
const INK_SPRITE_SCALE = 1.5

const INK_RGB = 'rgb(22, 58, 104)'
const FONT_STACK =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Source Han Sans SC", sans-serif'

/** 中性学习词，不含任何真实课程或资料名。 */
const WORDS: readonly string[] = [
  '课程', '讲义', '练习', '复习', '笔记', '思考', '∑', '∫', '例题', '错题',
  '公式', '定理', '章节', '概念', '推导', '提纲', '重点', '单元', '回顾', 'π',
  '√x', 'Δy', 'x²', '小结',
]

/* ------------------------------------------------------------------ */
/* 数学工具                                                            */
/* ------------------------------------------------------------------ */

type Ease = (u: number) => number

const clamp01 = (v: number): number => (v <= 0 ? 0 : v >= 1 ? 1 : v)
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v)
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u
const smooth = (u: number): number => {
  const k = clamp01(u)
  return k * k * (3 - 2 * k)
}
const span = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a))
const rd = (a: Float32Array, i: number): number => a[i] ?? 0

/** 预烘焙的 cubic-bezier 缓动（与 motion-spec 的 ease 数组同义）。 */
function cubicBezierEase(p1x: number, p1y: number, p2x: number, p2y: number): Ease {
  const SAMPLES = 96
  const xs = new Float32Array(SAMPLES + 1)
  const ys = new Float32Array(SAMPLES + 1)
  for (let i = 0; i <= SAMPLES; i++) {
    const p = i / SAMPLES
    const q = 1 - p
    xs[i] = 3 * q * q * p * p1x + 3 * q * p * p * p2x + p * p * p
    ys[i] = 3 * q * q * p * p1y + 3 * q * p * p * p2y + p * p * p
  }
  const N = 128
  const table = new Float32Array(N + 1)
  let j = 0
  for (let i = 0; i <= N; i++) {
    const x = i / N
    while (j < SAMPLES - 1 && rd(xs, j + 1) < x) j++
    const xa = rd(xs, j)
    const xb = rd(xs, j + 1)
    const f = xb - xa > 1e-6 ? clamp01((x - xa) / (xb - xa)) : 0
    table[i] = lerp(rd(ys, j), rd(ys, j + 1), f)
  }
  table[0] = 0
  table[N] = 1
  return (u: number): number => {
    const k = clamp01(u) * N
    const i = Math.floor(k)
    if (i >= N) return 1
    return lerp(rd(table, i), rd(table, i + 1), k - i)
  }
}

const EASE_ENTER = cubicBezierEase(0.22, 1, 0.36, 1)
const EASE_FLIP = cubicBezierEase(0.65, 0, 0.22, 1)
const EASE_TAIL = cubicBezierEase(0.55, 0, 0.45, 1)
const EASE_WIND = cubicBezierEase(0.5, 0, 0.75, 1)

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return (): number => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* 帧内复用的临时对象，绘制期间不分配内存。 */
const S = { x: 0, y: 0, a: 0, s: 1 }
const P = { x: 0, y: 0, c: 1, s: 0 }
const FRAME = { textIn: 0, lineNx: 0 }

function bez(
  x0: number, y0: number, x1: number, y1: number,
  x2: number, y2: number, x3: number, y3: number, u: number,
): void {
  const q = 1 - u
  const a = q * q * q
  const b = 3 * q * q * u
  const c = 3 * q * u * u
  const d = u * u * u
  S.x = a * x0 + b * x1 + c * x2 + d * x3
  S.y = a * y0 + b * y1 + c * y2 + d * y3
}

/* ------------------------------------------------------------------ */
/* 类型                                                                */
/* ------------------------------------------------------------------ */

interface Surface {
  c: HTMLCanvasElement
  g: CanvasRenderingContext2D
}

interface Sprite {
  c: HTMLCanvasElement
  w: number
  h: number
}

interface Ribbon {
  /** 等弧长查找表：[x, y, cos, sin] × LUT_N */
  lut: Float32Array
  len: number
  side: number
  depth: number
  ink: boolean
  start: number
  travel: number
  tailDelay: number
  tailTravel: number
  chipTravel: number
  chipOffset: number
  gapS: number
  chipScale: number
  chipA: number
  lineW: number
  lineA: number
  stroke: string
  seed: number
}

interface Dot {
  tx: number
  ty: number
  nx: number
  line: boolean
  ink: boolean
  handoff: boolean
  ox: number
  oy: number
  dx0: number
  dy0: number
  c1x: number
  c1y: number
  c2x: number
  c2y: number
  gStart: number
  gDur: number
  rel: number
  dDur: number
  e1x: number
  e1y: number
  e2x: number
  e2y: number
  ex: number
  ey: number
  perpX: number
  perpY: number
  wAmp: number
  wPhase: number
  r: number
  spark: number
  weight: number
}

interface PhraseArt {
  text: HTMLCanvasElement
  line: HTMLCanvasElement | null
  mask: Surface
  left: number
  top: number
  w: number
  h: number
  fs: number
  textCx: number
  textCy: number
  textW: number
  /** 字形 + 下划线并集的横向范围（绝对 CSS px），用于 nx 与扫除遮罩 */
  minX: number
  maxX: number
  lineX0: number
  lineX1: number
  lineY: number
}

interface PhraseBuild {
  art: PhraseArt
  textPts: number[]
  linePts: number[]
}

interface Geo {
  w: number
  h: number
  dpr: number
  cy: number
  ribbons: Ribbon[]
  chipLight: Sprite[]
  chipInk: Sprite[]
  inkDots: Dot[]
  lightDots: Dot[]
  phrase: PhraseArt | null
  dotLight: HTMLCanvasElement | null
  dotInk: HTMLCanvasElement | null
  glow: HTMLCanvasElement | null
  shade: HTMLCanvasElement | null
  shadeAlpha: number
}

/* ------------------------------------------------------------------ */
/* 素材烘焙                                                            */
/* ------------------------------------------------------------------ */

function makeSurface(w: number, h: number, readback = false): Surface | null {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil(w))
  c.height = Math.max(1, Math.ceil(h))
  const g = readback ? c.getContext('2d', { willReadFrequently: true }) : c.getContext('2d')
  return g ? { c, g } : null
}

function radialSprite(size: number, stops: ReadonlyArray<readonly [number, string]>): HTMLCanvasElement | null {
  const s = makeSurface(size, size)
  if (!s) return null
  const r = size / 2
  const grad = s.g.createRadialGradient(r, r, 0, r, r, r)
  for (const [o, col] of stops) grad.addColorStop(o, col)
  s.g.fillStyle = grad
  s.g.fillRect(0, 0, size, size)
  return s.c
}

const phraseFont = (size: number): string => `600 ${size}px ${FONT_STACK}`

function bakeChips(W: number, dpr: number, compact: boolean, rng: () => number, ink: boolean): Sprite[] {
  const out: Sprite[] = []
  const probe = makeSurface(2, 2)
  if (!probe) return out
  const count = compact ? 8 : 12
  const base = compact ? clamp(W * 0.021, 7.5, 9) : clamp(W * 0.0068, 8, 10.5)
  for (let i = 0; i < count; i++) {
    const w1 = WORDS[Math.floor(rng() * WORDS.length)] ?? '复习'
    const w2 = WORDS[Math.floor(rng() * WORDS.length)] ?? '笔记'
    const label = i % 4 === 3 ? w1 : w1 + (i % 3 === 0 ? ' · ' : '  ') + w2
    const fs = Math.round((base + (rng() - 0.5) * 1.2) * 10) / 10
    const font = `${ink ? 400 : 500} ${fs}px ${FONT_STACK}`
    probe.g.font = font
    const tw = Math.ceil(probe.g.measureText(label).width) + 8
    const th = Math.ceil(fs * 1.8) + 6
    const s = makeSurface(tw * dpr, th * dpr)
    if (!s) continue
    const g = s.g
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.font = font
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    if (ink) {
      g.fillStyle = INK_RGB
    } else {
      // 亮天空上的白字需要一圈极淡的深蓝托底，烘焙一次，不做实时滤镜
      g.shadowColor = 'rgba(16, 50, 94, 0.42)'
      g.shadowBlur = 2.4 * dpr
      g.shadowOffsetY = 0.6 * dpr
      g.fillStyle = '#ffffff'
    }
    g.fillText(label, tw / 2, th / 2)
    out.push({ c: s.c, w: tw, h: th })
  }
  return out
}

/** 下划线笔锋中心线：轻微上扬、带波，末端回勾。 */
function brushCenter(y: number, fs: number, u: number): number {
  const flick = u > 0.86 ? (u - 0.86) * (u - 0.86) * fs * 6 : 0
  return y - fs * 0.07 * u + fs * 0.035 * Math.sin(u * Math.PI * 1.6 + 0.3) - flick
}

function traceBrush(g: CanvasRenderingContext2D, x0: number, x1: number, y: number, fs: number): void {
  const N = 44
  const len = x1 - x0
  g.beginPath()
  for (let i = 0; i <= N; i++) {
    const u = i / N
    const body = Math.pow(Math.sin(Math.PI * clamp01(u * 1.02)), 0.55)
    const hw = fs * (0.016 + 0.062 * body * (1.12 - 0.5 * u))
    const x = x0 + len * u
    const yc = brushCenter(y, fs, u)
    if (i === 0) g.moveTo(x, yc - hw)
    else g.lineTo(x, yc - hw)
  }
  for (let i = N; i >= 0; i--) {
    const u = i / N
    const body = Math.pow(Math.sin(Math.PI * clamp01(u * 1.02)), 0.55)
    const hw = fs * (0.016 + 0.062 * body * (1.12 - 0.5 * u))
    g.lineTo(x0 + len * u, brushCenter(y, fs, u) + hw * 0.85)
  }
  g.closePath()
}

function readInk(g: CanvasRenderingContext2D, w: number, h: number): number[] {
  const out: number[] = []
  let img: ImageData | null = null
  try {
    img = g.getImageData(0, 0, w, h)
  } catch {
    img = null
  }
  if (!img) return out
  const data = img.data
  for (let y = 0; y < h; y++) {
    const row = y * w * 4
    for (let x = 0; x < w; x++) {
      if ((data[row + x * 4 + 3] ?? 0) > 96) out.push(x + 0.5, y + 0.5)
    }
  }
  return out
}

function bounds(pts: number[]): [number, number, number, number] | null {
  if (pts.length < 2) return null
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i] ?? 0
    const y = pts[i + 1] ?? 0
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  return [x0, y0, x1, y1]
}

function shufflePairs(pts: number[], rng: () => number): void {
  const n = pts.length >> 1
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const ax = pts[2 * i] ?? 0
    const ay = pts[2 * i + 1] ?? 0
    pts[2 * i] = pts[2 * j] ?? 0
    pts[2 * i + 1] = pts[2 * j + 1] ?? 0
    pts[2 * j] = ax
    pts[2 * j + 1] = ay
  }
}

function buildPhrase(W: number, cx: number, cy: number, dpr: number, compact: boolean): PhraseBuild | null {
  const probe = makeSurface(4, 4)
  if (!probe) return null
  const chars = Array.from(PHRASE)
  const track = 0.06
  const layout = (size: number): { widths: number[]; total: number } => {
    probe.g.font = phraseFont(size)
    const widths = chars.map((ch) => probe.g.measureText(ch).width)
    let total = size * track * Math.max(0, chars.length - 1)
    for (const w of widths) total += w
    return { widths, total }
  }

  let fs = Math.round(compact ? clamp(W * 0.058, 20, 24) : clamp(W * 0.026, 30, 38))
  let lay = layout(fs)
  const maxW = W * (compact ? 0.84 : 0.6)
  if (lay.total > maxW && lay.total > 0) {
    fs = Math.max(14, Math.floor((fs * maxW) / lay.total))
    lay = layout(fs)
  }

  const pad = Math.ceil(fs * 0.9)
  const sw = Math.ceil(lay.total + pad * 2)
  const textY = pad + fs * 0.62
  const sh = Math.ceil(textY + fs * 1.3 + pad * 0.7)
  const xs: number[] = []
  let acc = pad
  for (const w of lay.widths) {
    xs.push(acc)
    acc += w + fs * track
  }
  const fillChars = (g: CanvasRenderingContext2D): void => {
    chars.forEach((ch, i) => g.fillText(ch, xs[i] ?? pad, textY))
  }

  // 1) 采样字形实心像素（CSS 像素网格，步长 1，alpha > 96）
  const samp = makeSurface(sw, sh, true)
  if (!samp) return null
  const sg = samp.g
  sg.font = phraseFont(fs)
  sg.textAlign = 'left'
  sg.textBaseline = 'middle'
  sg.fillStyle = '#000'
  fillChars(sg)
  const textLocal = readInk(sg, sw, sh)
  const tb = bounds(textLocal) ?? [pad, textY - fs * 0.5, pad + lay.total, textY + fs * 0.5]
  const [tMinX, tMinY, tMaxX, tMaxY] = tb

  // 2) 采样手写下划线
  const lx0 = tMinX + fs * 0.04
  const lx1 = tMaxX - fs * 0.14
  const ly = tMaxY + fs * 0.32
  sg.clearRect(0, 0, sw, sh)
  traceBrush(sg, lx0, lx1, ly, fs)
  sg.fill()
  const lineLocal = readInk(sg, sw, sh)
  const lb = bounds(lineLocal)

  // 3) 以字形墨迹包围盒做光学居中，并对齐设备像素
  const ox = Math.round((cx - (tMinX + tMaxX) / 2) * dpr) / dpr
  const oy = Math.round((cy - (tMinY + tMaxY) / 2) * dpr) / dpr

  const text = makeSurface(sw * dpr, sh * dpr)
  const mask = makeSurface(sw * dpr, sh * dpr)
  if (!text || !mask) return null
  const lineSurf = makeSurface(sw * dpr, sh * dpr)

  const paint = (g: CanvasRenderingContext2D, body: () => void): void => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.fillStyle = '#ffffff'
    // 宽而淡的云影 + 贴身细影：白字在亮蓝天上依然有体积和边界
    g.shadowColor = 'rgba(14, 44, 86, 0.30)'
    g.shadowBlur = fs * 0.42 * dpr
    g.shadowOffsetY = fs * 0.06 * dpr
    body()
    g.shadowColor = 'rgba(12, 40, 80, 0.36)'
    g.shadowBlur = 2.2 * dpr
    g.shadowOffsetY = 0.8 * dpr
    body()
    g.shadowColor = 'rgba(0, 0, 0, 0)'
    g.shadowBlur = 0
    g.shadowOffsetY = 0
    body()
  }

  text.g.font = phraseFont(fs)
  text.g.textAlign = 'left'
  text.g.textBaseline = 'middle'
  paint(text.g, () => fillChars(text.g))
  if (lineSurf) {
    paint(lineSurf.g, () => {
      traceBrush(lineSurf.g, lx0, lx1, ly, fs)
      lineSurf.g.fill()
    })
  }

  const textPts: number[] = []
  for (let i = 0; i < textLocal.length; i += 2) {
    textPts.push((textLocal[i] ?? 0) + ox, (textLocal[i + 1] ?? 0) + oy)
  }
  const linePts: number[] = []
  if (lineSurf) {
    for (let i = 0; i < lineLocal.length; i += 2) {
      linePts.push((lineLocal[i] ?? 0) + ox, (lineLocal[i + 1] ?? 0) + oy)
    }
  }

  const uMinX = lb && lineSurf ? Math.min(tMinX, lb[0]) : tMinX
  const uMaxX = lb && lineSurf ? Math.max(tMaxX, lb[2]) : tMaxX

  return {
    art: {
      text: text.c,
      line: lineSurf ? lineSurf.c : null,
      mask,
      left: ox,
      top: oy,
      w: sw,
      h: sh,
      fs,
      textCx: ox + (tMinX + tMaxX) / 2,
      textCy: oy + (tMinY + tMaxY) / 2,
      textW: tMaxX - tMinX,
      minX: uMinX + ox,
      maxX: uMaxX + ox,
      lineX0: lx0 + ox,
      lineX1: lx1 + ox,
      lineY: ly + oy,
    },
    textPts,
    linePts,
  }
}

/* ------------------------------------------------------------------ */
/* 字带几何                                                            */
/* ------------------------------------------------------------------ */

function pushCubic(
  raw: number[], x0: number, y0: number, x1: number, y1: number,
  x2: number, y2: number, x3: number, y3: number, skipFirst: boolean,
): void {
  const STEPS = 48
  for (let i = skipFirst ? 1 : 0; i <= STEPS; i++) {
    bez(x0, y0, x1, y1, x2, y2, x3, y3, i / STEPS)
    raw.push(S.x, S.y)
  }
}

/** 把折线重采样为等弧长 LUT，并写入单位切线。返回 [lut, 总长]。 */
function resample(raw: number[]): [Float32Array, number] {
  const n = raw.length >> 1
  const cum = new Float32Array(n)
  let total = 0
  for (let i = 1; i < n; i++) {
    const dx = (raw[2 * i] ?? 0) - (raw[2 * i - 2] ?? 0)
    const dy = (raw[2 * i + 1] ?? 0) - (raw[2 * i - 1] ?? 0)
    total += Math.sqrt(dx * dx + dy * dy)
    cum[i] = total
  }
  const lut = new Float32Array(LUT_N * 4)
  let j = 0
  for (let k = 0; k < LUT_N; k++) {
    const target = (k / (LUT_N - 1)) * total
    while (j < n - 2 && rd(cum, j + 1) < target) j++
    const a = rd(cum, j)
    const b = rd(cum, j + 1)
    const f = b - a > 1e-6 ? clamp01((target - a) / (b - a)) : 0
    lut[k * 4] = lerp(raw[2 * j] ?? 0, raw[2 * j + 2] ?? 0, f)
    lut[k * 4 + 1] = lerp(raw[2 * j + 1] ?? 0, raw[2 * j + 3] ?? 0, f)
  }
  for (let k = 0; k < LUT_N; k++) {
    const pa = Math.max(0, k - 1)
    const pb = Math.min(LUT_N - 1, k + 1)
    const dx = rd(lut, pb * 4) - rd(lut, pa * 4)
    const dy = rd(lut, pb * 4 + 1) - rd(lut, pa * 4 + 1)
    const l = Math.sqrt(dx * dx + dy * dy) || 1
    lut[k * 4 + 2] = dx / l
    lut[k * 4 + 3] = dy / l
  }
  return [lut, total]
}

function lutAt(lut: Float32Array, s: number): void {
  const n = LUT_N - 1
  const k = clamp01(s) * n
  let i = Math.floor(k)
  if (i >= n) i = n - 1
  const f = k - i
  const a = i * 4
  const b = a + 4
  P.x = lerp(rd(lut, a), rd(lut, b), f)
  P.y = lerp(rd(lut, a + 1), rd(lut, b + 1), f)
  const c = lerp(rd(lut, a + 2), rd(lut, b + 2), f)
  const sn = lerp(rd(lut, a + 3), rd(lut, b + 3), f)
  const l = Math.sqrt(c * c + sn * sn) || 1
  P.c = c / l
  P.s = sn / l
}

function tracePath(g: CanvasRenderingContext2D, lut: Float32Array, s0: number, s1: number): void {
  const n = LUT_N - 1
  lutAt(lut, s0)
  g.moveTo(P.x, P.y)
  const i0 = Math.floor(s0 * n) + 1
  const i1 = Math.ceil(s1 * n) - 1
  for (let i = i0; i <= i1; i++) g.lineTo(rd(lut, i * 4), rd(lut, i * 4 + 1))
  lutAt(lut, s1)
  g.lineTo(P.x, P.y)
}

function buildRibbons(
  W: number, H: number, cx: number, cy: number, compact: boolean,
  rng: () => number, chipW: number,
): Ribbon[] {
  const lanes = compact ? LANES_COMPACT : LANES_DESKTOP
  const perSide = lanes / 2
  const out: Ribbon[] = []
  for (let i = 0; i < lanes; i++) {
    const side = i % 2 === 0 ? -1 : 1
    const inward = -side
    const j = Math.floor(i / 2)
    // 左右两翼错开半个车道，交错卷入
    const l = clamp(
      ((j + 0.5) / perSide) * 2 - 1 + side * (0.5 / perSide) + (rng() - 0.5) * (0.3 / perSide),
      -1.1, 1.1,
    )
    const depth = rng()
    const ink = i % 3 === 1

    const spread0 = H * (compact ? 0.3 : 0.4)
    const p0x = side < 0 ? -W * (0.04 + rng() * 0.05) : W * (1.04 + rng() * 0.05)
    const p0y = cy + l * spread0 + (rng() - 0.5) * H * 0.05
    const mx = cx + side * W * (compact ? 0.22 + rng() * 0.1 : 0.17 + rng() * 0.09)
    const my = cy + l * H * (compact ? 0.12 : 0.15) + (rng() - 0.5) * H * 0.03
    const curl = l >= 0 ? 1 : -1
    const p3x = cx + side * W * (compact ? 0.07 + rng() * 0.12 : 0.05 + rng() * 0.1)
    const p3y = cy + l * H * 0.05 + curl * H * 0.02
    const dx = Math.abs(mx - p0x)
    const wave = (rng() - 0.5) * H * 0.1 + Math.sin(i * 2.1) * H * 0.035
    const a1x = p0x + inward * dx * 0.42
    const a1y = p0y + wave
    const a2x = mx - inward * dx * 0.3
    const a2y = my + (p0y - my) * 0.32
    // 连续切线。短曲线的手柄同样缩短，避免窄屏上在笔尖形成折角。
    const run = Math.abs(p3x - mx)
    const pull = Math.min(.55, run * .38 / Math.max(1, Math.abs(mx - a2x)))
    const b1x = mx + (mx - a2x) * pull
    const b1y = my + (my - a2y) * pull
    const b2x = p3x + side * Math.min(run * .42, W * (.03 + rng() * .04))
    const b2y = p3y + curl * Math.min(run * .32, H * (.05 + rng() * .05))

    const raw: number[] = []
    pushCubic(raw, p0x, p0y, a1x, a1y, a2x, a2y, mx, my, false)
    pushCubic(raw, mx, my, b1x, b1y, b2x, b2y, p3x, p3y, true)
    const [lut, len] = resample(raw)

    const start = RIB_START + rng() * 260 + Math.abs(l) * 120
    const travel = 820 + rng() * 240
    const tailDelay = 420 + rng() * 120
    const tailTravel = Math.max(300, RIB_END - start - tailDelay - rng() * 40)
    const chipScale = compact ? 0.86 + depth * 0.24 : 0.84 + depth * 0.34
    const gapS = clamp((chipW * chipScale + (compact ? 12 : 18)) / Math.max(1, len), 0.04, 0.5)

    out.push({
      lut,
      len,
      side,
      depth,
      ink,
      start,
      travel,
      tailDelay,
      tailTravel,
      chipTravel: 1000 + rng() * 320,
      chipOffset: rng() * gapS,
      gapS,
      chipScale,
      chipA: ink ? 0.24 + depth * 0.14 : 0.4 + depth * 0.32,
      lineW: ink
        ? 0.7 + depth * 0.5
        : compact ? 0.8 + depth * 0.6 : 0.9 + depth * 0.9,
      lineA: ink ? 0.22 + depth * 0.16 : 0.42 + depth * 0.38,
      stroke: ink ? 'rgb(26, 64, 112)' : '#ffffff',
      seed: Math.floor(rng() * 997),
    })
  }
  out.sort((a, b) => a.depth - b.depth) // 远处先画
  return out
}

/* ------------------------------------------------------------------ */
/* 总装                                                                */
/* ------------------------------------------------------------------ */

function buildGeo(W: number, H: number, dpr: number, compact: boolean): Geo {
  const rng = mulberry32(SEED ^ (compact ? 0x9e37 : 0))
  const cx = W / 2
  const cy = H * 0.49

  const chipLight = bakeChips(W, dpr, compact, rng, false)
  const chipInk = bakeChips(W, dpr, compact, rng, true)
  let chipSum = 0
  for (const c of chipLight) chipSum += c.w
  for (const c of chipInk) chipSum += c.w
  const chipCount = chipLight.length + chipInk.length
  const chipW = chipCount > 0 ? chipSum / chipCount : 48

  const ribbons = buildRibbons(W, H, cx, cy, compact, rng, chipW)
  const built = buildPhrase(W, cx, cy, dpr, compact)

  const inkDots: Dot[] = []
  const lightDots: Dot[] = []

  if (built) {
    const art = built.art
    shufflePairs(built.textPts, rng)
    shufflePairs(built.linePts, rng)
    const cap = compact ? CAP_COMPACT : CAP_DESKTOP
    const lineAvail = built.linePts.length >> 1
    const textAvail = built.textPts.length >> 1
    let nLine = Math.min(lineAvail, Math.round(cap * 0.12))
    const nText = Math.min(textAvail, cap - nLine)
    nLine = Math.min(lineAvail, cap - nText)

    const spanX = Math.max(1, art.maxX - art.minX)
    const leftWing = ribbons.filter((r) => r.side < 0)
    const rightWing = ribbons.filter((r) => r.side > 0)
    const wmY = H * (compact ? 0.395 : 0.41)
    const wmHalfW = W * (compact ? 0.26 : 0.12)
    const wmHalfH = W * (compact ? 0.085 : 0.038)

    const make = (tx: number, ty: number, isLine: boolean): void => {
      const nx = clamp01((tx - art.minX) / spanX)
      const side = tx < cx ? -1 : 1
      const wing = side < 0 ? leftWing : rightWing
      const rb = wing.length > 0 ? wing[Math.floor(rng() * wing.length)] : undefined

      // 起点：字带内段上的一点，沿字带流向继续漂移，保证从词流中“化出”
      let ox: number
      let oy: number
      let tc: number
      let ts: number
      if (rb) {
        lutAt(rb.lut, 0.52 + rng() * 0.43)
        const jit = (rng() - 0.5) * 14
        ox = P.x - P.s * jit
        oy = P.y + P.c * jit
        tc = P.c
        ts = P.s
      } else {
        ox = side < 0 ? -10 : W + 10
        oy = cy + (rng() - 0.5) * H * 0.5
        tc = -side
        ts = 0
      }

      let gStart: number
      let gDur: number
      if (isLine) {
        // 下划线墨点由左到右依次落位，像一笔写出来
        gStart = 1240 + nx * 250 + rng() * 50
        gDur = 400 + rng() * 70
      } else {
        gStart = GATHER_START + rng() * 330 + (rb && rb.depth < 0.5 ? 40 : 0)
        gDur = Math.max(380, 1700 + rng() * 160 - gStart)
      }
      const L = Math.hypot(tx - ox, ty - oy)
      const k1 = L * (0.12 + rng() * 0.14)
      const c1x = ox + tc * k1
      const c1y = oy + ts * k1
      const c2x = tx + side * L * (0.08 + rng() * 0.14)
      const c2y = ty + (oy < ty ? -1 : 1) * L * (0.06 + rng() * 0.16)

      const handoff = rng() < 0.085
      const above = ty < art.textCy ? rng() < 0.74 : rng() < 0.26
      const ra = rng()
      const rb2 = rng()
      const rc = rng()
      const rdd = rng()
      let e1x: number
      let e1y: number
      let e2x: number
      let e2y: number
      let ex: number
      let ey: number
      let dDur: number
      if (handoff) {
        // 少量光点落向真实字标区，交棒后随整体淡出
        ex = cx + (ra - 0.5) * 2 * wmHalfW * 0.95
        ey = wmY + (rb2 - 0.5) * 2 * wmHalfH
        e1x = tx + (rc - 0.5) * W * 0.05
        e1y = ty - H * (0.03 + rdd * 0.04)
        e2x = ex + (ra - 0.5) * W * 0.04
        e2y = ey + H * 0.035
        dDur = 1380 + rng() * 260
      } else {
        // 先让出中轴（上/下），再顺风向右上、右下散去
        const dir = above ? -1 : 1
        const reach = compact ? (above ? 0.2 : 0.18) : above ? 0.24 : 0.2
        e1x = tx + W * (0.025 + ra * 0.05)
        e1y = ty + dir * H * (0.045 + rb2 * 0.07)
        e2x = Math.max(tx + W * 0.08, W * (0.6 + rc * 0.18))
        e2y = cy + dir * H * (reach * 0.62 + rdd * 0.1)
        ex = W * (0.92 + rng() * (compact ? 0.3 : 0.2))
        ey = cy + dir * H * (reach + rng() * 0.18)
        dDur = 620 + rng() * 300
      }
      const vx = ex - tx
      const vy = ey - ty
      const vl = Math.hypot(vx, vy) || 1

      const roll = rng()
      let r = roll < 0.7 ? 0.45 + rng() * 0.45 : roll < 0.94 ? 0.9 + rng() * 0.4 : 1.3 + rng() * 0.3
      if (compact) r *= 0.86
      const ink = rng() < 0.32
      const spark = !ink && rng() < 0.14 ? rng() * Math.PI * 2 : -1

      const dot: Dot = {
        tx, ty, nx, line: isLine, ink, handoff,
        ox, oy, dx0: tc * 0.05, dy0: ts * 0.05,
        c1x, c1y, c2x, c2y,
        gStart, gDur,
        rel: HOLD_END + (1 - nx) * RELEASE_SPAN + rng() * 50,
        dDur,
        e1x, e1y, e2x, e2y, ex, ey,
        perpX: -vy / vl,
        perpY: vx / vl,
        wAmp: handoff ? 2 + rng() * 4 : 4 + rng() * (compact ? 9 : 15),
        wPhase: rng() * Math.PI * 2,
        r,
        spark,
        weight: 0.7 + rng() * 0.3,
      }
      if (ink) inkDots.push(dot)
      else lightDots.push(dot)
    }

    for (let i = 0; i < nText; i++) make(built.textPts[2 * i] ?? 0, built.textPts[2 * i + 1] ?? 0, false)
    for (let i = 0; i < nLine; i++) make(built.linePts[2 * i] ?? 0, built.linePts[2 * i + 1] ?? 0, true)
  }

  return {
    w: W,
    h: H,
    dpr,
    cy,
    ribbons,
    chipLight,
    chipInk,
    inkDots,
    lightDots,
    phrase: built ? built.art : null,
    dotLight: radialSprite(48, [
      [0, 'rgba(255,255,255,1)'],
      [0.18, 'rgba(255,255,255,1)'],
      [0.36, 'rgba(255,255,255,0.55)'],
      [0.65, 'rgba(240,248,255,0.14)'],
      [1, 'rgba(240,248,255,0)'],
    ]),
    dotInk: radialSprite(24, [
      [0, 'rgba(22,58,104,1)'],
      [0.45, 'rgba(22,58,104,0.9)'],
      [0.8, 'rgba(22,58,104,0.25)'],
      [1, 'rgba(22,58,104,0)'],
    ]),
    glow: radialSprite(128, [
      [0, 'rgba(255,255,255,1)'],
      [0.4, 'rgba(255,255,255,0.45)'],
      [1, 'rgba(255,255,255,0)'],
    ]),
    shade: radialSprite(128, [
      [0, 'rgba(16,48,92,1)'],
      [0.5, 'rgba(16,48,92,0.5)'],
      [1, 'rgba(16,48,92,0)'],
    ]),
    shadeAlpha: compact ? 0.14 : 0.12,
  }
}

/* ------------------------------------------------------------------ */
/* 逐帧取样（纯函数：画面只由 t 与几何决定）                            */
/* ------------------------------------------------------------------ */

function dotState(d: Dot, t: number): boolean {
  const g0 = d.gStart
  if (t < g0 - APPEAR) return false

  if (t < g0) {
    const k = t - g0
    S.x = d.ox + d.dx0 * k
    S.y = d.oy + d.dy0 * k
    S.a = smooth((t - g0 + APPEAR) / APPEAR) * 0.85
    S.s = 0.9
    return true
  }

  const arrive = g0 + d.gDur
  if (t < arrive) {
    const u = EASE_FLIP((t - g0) / d.gDur)
    bez(d.ox, d.oy, d.c1x, d.c1y, d.c2x, d.c2y, d.tx, d.ty, u)
    S.a = 0.85 + 0.15 * u
    S.s = 0.9 + 0.35 * Math.sin(Math.PI * u)
    return true
  }

  if (t < d.rel) {
    S.x = d.tx
    S.y = d.ty
    S.s = 1
    // 清晰字形出现后墨点退成稀疏光点，避免笔画被糊粗
    const landed = smooth((t - arrive) / 200)
    const covered = d.line ? smooth((FRAME.lineNx - d.nx) / 0.12) : FRAME.textIn
    const settle = Math.min(landed, covered)
    let rest = d.ink ? 0 : 0.2
    if (d.spark >= 0) {
      const w = Math.sin(t * 0.0105 + d.spark)
      if (w > 0) rest += w * w * w * 0.6
    }
    let a = lerp(1, rest, settle)
    const pre = (t - (d.rel - 90)) / 90
    if (pre > 0) a = lerp(a, 1, smooth(pre))
    S.a = a
    return true
  }

  const v = (t - d.rel) / d.dDur
  if (v >= 1) return false
  const e = d.handoff ? EASE_ENTER(v) : EASE_WIND(v)
  bez(d.tx, d.ty, d.e1x, d.e1y, d.e2x, d.e2y, d.ex, d.ey, e)
  const wob = Math.sin(v * 5.2 + d.wPhase) * d.wAmp * v
  S.x += d.perpX * wob
  S.y += d.perpY * wob
  if (d.handoff) {
    S.a = 1 - 0.6 * smooth((v - 0.5) / 0.5)
    S.s = 1 - 0.35 * v
  } else {
    S.a = 1 - smooth((v - 0.68) / 0.32)
    S.s = d.ink ? 1 - 0.55 * v : (1 + 0.4 * Math.sin(Math.PI * v)) * (1 - 0.5 * v)
  }
  return true
}

function drawDots(
  g: CanvasRenderingContext2D, list: Dot[], sprite: HTMLCanvasElement,
  scale: number, t: number, fade: number,
): void {
  for (const d of list) {
    if (!dotState(d, t)) continue
    const a = S.a * fade * d.weight
    if (a < 0.01) continue
    const dia = d.r * 2 * scale * S.s
    g.globalAlpha = a > 1 ? 1 : a
    g.drawImage(sprite, S.x - dia / 2, S.y - dia / 2, dia, dia)
  }
}

function drawRibbons(g: CanvasRenderingContext2D, geo: Geo, t: number, fade: number): void {
  const dpr = geo.dpr
  const chipFade = 1 - smooth(span(t, 1220, RIB_END))
  const PIECES = 5

  for (const rb of geo.ribbons) {
    const head = EASE_ENTER(span(t, rb.start, rb.start + rb.travel))
    if (head <= 0) continue
    const t0 = rb.start + rb.tailDelay
    const tail = EASE_TAIL(span(t, t0, t0 + rb.tailTravel))
    if (head - tail < 0.004) continue

    // 手写流线：尾细头粗、尾淡头浓，像笔锋行进
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.strokeStyle = rb.stroke
    for (let m = 0; m < PIECES; m++) {
      const k = (m + 1) / PIECES
      g.globalAlpha = rb.lineA * (0.12 + 0.88 * k) * fade
      g.lineWidth = rb.lineW * (0.35 + 0.65 * k)
      g.beginPath()
      tracePath(g, rb.lut, lerp(tail, head, m / PIECES), lerp(tail, head, k))
      g.stroke()
    }

    // 词块沿流线行进，被笔锋头部吞入
    const pool = rb.ink ? geo.chipInk : geo.chipLight
    if (pool.length > 0 && chipFade > 0) {
      const flow = (t - rb.start) / rb.chipTravel - rb.chipOffset
      const kMin = Math.max(0, Math.ceil((flow - head) / rb.gapS))
      const kMax = Math.floor((flow - tail) / rb.gapS)
      for (let k = kMin; k <= kMax; k++) {
        const s = flow - k * rb.gapS
        if (s < tail || s > head || s < 0) continue
        const edge = smooth((s - tail) / 0.07) * smooth((head - s) / 0.09) * smooth(s / 0.04)
        const a = rb.chipA * edge * chipFade * fade
        if (a < 0.015) continue
        const sp = pool[(rb.seed + k * 5) % pool.length]
        if (!sp) continue
        lutAt(rb.lut, s)
        let c = P.c
        let sn = P.s
        if (c < 0) {
          // 右翼向左行进时翻转，保持文字正向可读
          c = -c
          sn = -sn
        }
        const sc = rb.chipScale * (0.88 + 0.22 * s)
        g.globalAlpha = a
        g.setTransform(dpr * c * sc, dpr * sn * sc, -dpr * sn * sc, dpr * c * sc, dpr * P.x, dpr * P.y)
        g.drawImage(sp.c, -sp.w / 2, -sp.h - 1.5, sp.w, sp.h)
      }
    }

    // 笔锋头部一粒高光
    if (geo.dotLight) {
      const ga = 0.75 * smooth((head - tail) / 0.15) * fade * (rb.ink ? 0.5 : 1)
      if (ga > 0.01) {
        lutAt(rb.lut, head)
        const dia = 5 + rb.depth * 6
        g.setTransform(dpr, 0, 0, dpr, 0, 0)
        g.globalAlpha = ga
        g.drawImage(geo.dotLight, P.x - dia / 2, P.y - dia / 2, dia, dia)
      }
    }
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function drawPhrase(g: CanvasRenderingContext2D, geo: Geo, art: PhraseArt, t: number, fade: number): void {
  // sweep：当前正在松开的 nx（由右向左）；与墨点 rel 的计算同源
  const sweep = 1 - (t - HOLD_END) / RELEASE_SPAN
  const visHi = sweep - 0.24
  const visLo = sweep + 0.1
  if (visLo <= 0) return
  const spanX = Math.max(1, art.maxX - art.minX)

  if (visHi >= 1) {
    const tin = FRAME.textIn
    if (tin > 0.003) {
      g.globalAlpha = tin * fade
      g.drawImage(art.text, art.left, art.top + (1 - tin) * art.fs * 0.12, art.w, art.h)
    }
    const lnx = FRAME.lineNx
    if (art.line && lnx > 0) {
      const clipX = art.minX + lnx * spanX
      g.save()
      g.beginPath()
      g.rect(art.left, art.top, Math.max(0, clipX - art.left), art.h)
      g.clip()
      g.globalAlpha = fade
      g.drawImage(art.line, art.left, art.top, art.w, art.h)
      g.restore()
      const u = (clipX - art.lineX0) / Math.max(1, art.lineX1 - art.lineX0)
      if (geo.dotLight && u > 0 && u < 1) {
        const dia = art.fs * 0.5
        const y = brushCenter(art.lineY, art.fs, u)
        g.globalAlpha = 0.75 * fade
        g.drawImage(geo.dotLight, clipX - dia / 2, y - dia / 2, dia, dia)
      }
    }
    return
  }

  // 解构：字形 + 下划线合成到小遮罩画布，用横向渐变由右向左擦除
  const m = art.mask.g
  m.setTransform(1, 0, 0, 1, 0, 0)
  m.globalCompositeOperation = 'source-over'
  m.globalAlpha = 1
  m.clearRect(0, 0, art.mask.c.width, art.mask.c.height)
  m.drawImage(art.text, 0, 0)
  if (art.line) m.drawImage(art.line, 0, 0)
  m.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0)
  m.globalCompositeOperation = 'destination-in'
  const xa = art.minX + visHi * spanX - art.left
  const xb = art.minX + visLo * spanX - art.left
  const grad = m.createLinearGradient(xa, 0, Math.max(xa + 0.5, xb), 0)
  grad.addColorStop(0, 'rgba(0,0,0,1)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  m.fillStyle = grad
  m.fillRect(0, 0, art.w, art.h)
  m.globalCompositeOperation = 'source-over'
  g.globalAlpha = fade
  g.drawImage(art.mask.c, art.left, art.top, art.w, art.h)
}

function render(g: CanvasRenderingContext2D, geo: Geo, t: number): void {
  const W = geo.w
  const H = geo.h
  const dpr = geo.dpr
  const fade = 1 - smooth(span(t, T_FADE, T_CLEAR))
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.globalAlpha = 1
  g.lineCap = 'round'
  g.lineJoin = 'round'

  // 天光：两翼先亮起，预告字流来处
  if (geo.glow && t < 1350) {
    const wa = (0.35 + 0.65 * smooth(t / 420)) * (1 - smooth(span(t, 650, 1350))) * 0.3 * fade
    if (wa > 0.004) {
      const rx = W * 0.22
      const ry = H * 0.42
      g.globalAlpha = wa
      g.drawImage(geo.glow, -rx, geo.cy - ry, rx * 2, ry * 2)
      g.drawImage(geo.glow, W - rx, geo.cy - ry, rx * 2, ry * 2)
    }
  }

  const art = geo.phrase

  // 短句背后一片极淡的云影，替白字托出对比，不用任何滤镜
  if (art && geo.shade) {
    const sa = smooth(span(t, 1300, 1850)) * (1 - smooth(span(t, 2300, 2850))) * geo.shadeAlpha * fade
    if (sa > 0.003) {
      const sw = art.textW * 1.8
      const sh = art.fs * 4.6
      g.globalAlpha = sa
      g.drawImage(geo.shade, art.textCx - sw / 2, art.textCy - sh / 2, sw, sh)
    }
  }

  if (t >= RIB_START && t < RIB_END) drawRibbons(g, geo, t, fade)

  if (t >= GATHER_START - APPEAR) {
    FRAME.textIn = smooth(span(t, 1640, 1900))
    FRAME.lineNx = lerp(-0.05, 1.08, EASE_TAIL(span(t, 1680, 2010)))
    if (geo.dotInk) drawDots(g, geo.inkDots, geo.dotInk, INK_SPRITE_SCALE, t, fade)
    if (art) drawPhrase(g, geo, art, t, fade)
    if (geo.dotLight) drawDots(g, geo.lightDots, geo.dotLight, LIGHT_SPRITE_SCALE, t, fade)
  }

  g.globalAlpha = 1
}

/* ------------------------------------------------------------------ */
/* 公开接口                                                            */
/* ------------------------------------------------------------------ */

export function createInk(canvas: HTMLCanvasElement): {
  resize(width: number, height: number, dpr: number, compact: boolean): void
  draw(t: number): void
  dispose(): void
} | null {
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const g: CanvasRenderingContext2D = ctx

  let geo: Geo | null = null
  let key = ''
  let dirty = false
  let disposed = false

  return {
    resize(width: number, height: number, dpr: number, compact: boolean): void {
      if (disposed) return
      const w = Number.isFinite(width) ? Math.max(0, width) : 0
      const h = Number.isFinite(height) ? Math.max(0, height) : 0
      const d = Number.isFinite(dpr) && dpr > 0 ? clamp(dpr, 0.5, 3) : 1
      const next = `${w}|${h}|${d}|${compact ? 1 : 0}`
      if (next === key) return
      key = next
      const bw = Math.max(1, Math.round(w * d))
      const bh = Math.max(1, Math.round(h * d))
      if (canvas.width !== bw) canvas.width = bw
      if (canvas.height !== bh) canvas.height = bh
      dirty = true
      geo = w >= 8 && h >= 8 ? buildGeo(w, h, d, compact) : null
    },

    draw(t: number): void {
      if (disposed) return
      const time = Number.isFinite(t) ? clamp(t, 0, T_TOTAL) : T_TOTAL
      if (dirty) {
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.globalAlpha = 1
        g.clearRect(0, 0, canvas.width, canvas.height)
        dirty = false
      }
      if (!geo || time >= T_CLEAR) return
      dirty = true
      render(g, geo, time)
    },

    dispose(): void {
      if (disposed) return
      disposed = true
      geo = null
      key = ''
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, canvas.width, canvas.height)
      // 释放位图内存；尺寸由宿主 CSS 决定，不受影响
      canvas.width = 1
      canvas.height = 1
    },
  }
}
