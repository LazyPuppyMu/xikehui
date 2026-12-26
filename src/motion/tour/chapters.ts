// 学习路径导览 · 五章文案、真实入口与每章的演示脚本
// 文案与链接沿用 Home.tsx 旧 TOUR_STEPS 的语义；演示只用抽象资料和站内已有的控件语义。

import {motion} from '../timeline.ts'

export type ChapterId = 'courses' | 'library' | 'compose' | 'review' | 'knowledge'

/** 演示的一拍。场景内时间到达 at 后生效，之后的状态都从“已到达的拍”推导。 */
export interface Cue {
  /** 场景内时间（ms） */
  at: number
  /** 指针瞄准的 data-aim 名；null 收起指针；省略则沿用上一拍 */
  aim?: string | null
  /** 本拍是一次点按：指针按下、落点涟漪、目标回响 */
  press?: boolean
  /** 本拍完成的动作名，场景据此切换界面状态 */
  key?: string
  /** 底部字幕 */
  cap?: string
}

export interface Chapter {
  id: ChapterId
  index: string
  title: string
  summary: string
  actionLabel: string
  path: string
  secondaryLabel?: string
  secondaryPath?: string
  secondaryParams?: Record<string, string | undefined>
  routeTitle: string
  cues: readonly Cue[]
}

/** 每章演示时长，取自 docs/motion/motion-spec.json 的 tour.scene */
export const SCENE_MS = motion.tour.scene

// 节拍约定：场景入场 450ms 后指针才出发；指针移动 630ms 后才点按；点按后至少留 600ms 给涟漪。
export const CHAPTERS: readonly [Chapter, ...Chapter[]] = [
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
    cues: [
      { at: 0, cap: '先选一个学科分类' },
      { at: 520, aim: 'chip' },
      { at: 1250, press: true, key: 'chip', cap: '从同类课程中挑一门' },
      { at: 2050, aim: 'entry' },
      { at: 2780, press: true, key: 'entry', cap: '打开课程预览' },
      { at: 3800, aim: null, cap: '按学科找到课程，再进网课' },
    ],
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
    cues: [
      { at: 0, cap: '左侧先选资料类别' },
      { at: 520, aim: 'kind' },
      { at: 1200, press: true, key: 'kind' },
      { at: 1820, aim: 'year', cap: '再按年份收窄' },
      { at: 2480, press: true, key: 'year' },
      { at: 3080, aim: 'answer', cap: '只看附答案的资料' },
      { at: 3720, press: true, key: 'answer' },
      { at: 4300, aim: null, cap: '筛选后，只看附答案的真题' },
    ],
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
    cues: [
      { at: 0, cap: '单选题再加一道' },
      { at: 520, aim: 'plus' },
      { at: 1250, press: true, key: 'plus', cap: '题量一变，小计和总分同步更新' },
      { at: 2250, aim: 'save', cap: '结构确认后保存' },
      { at: 2980, press: true, key: 'save', cap: '试卷结构存在本机，随时接着改' },
      { at: 3900, aim: null },
    ],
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
    cues: [
      { at: 0, cap: '每组题数改成 5' },
      { at: 520, aim: 'count' },
      { at: 1200, press: true, key: 'count' },
      { at: 1820, aim: 'order', cap: '顺序换成随机' },
      { at: 2480, press: true, key: 'order' },
      { at: 3080, aim: 'save', cap: '确认速刷设置' },
      { at: 3720, press: true, key: 'save', cap: '下次打开时保留这份设置' },
      { at: 4300, aim: null },
    ],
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
    cues: [
      { at: 0, cap: '从考点列表选一个' },
      { at: 520, aim: 'point' },
      { at: 1250, press: true, key: 'point', cap: '考点连向相关题目和笔记' },
      { at: 2250, aim: 'note', cap: '顺手记下要点' },
      { at: 2980, press: true, key: 'note', cap: '笔记只保存在本机' },
      { at: 3900, aim: null, cap: '从考点出发，题目和笔记都接上了' },
    ],
  },
]
