export const CANONICAL_GROUPS = [
  '数学基础',
  '物理基础',
  '公共外语与思政',
  '计算机与软件',
  '信息与控制',
  '材料与化学',
  '土木与建筑',
  '制造与机械',
  '环境与资源',
  '经济与管理',
  '法学与人文',
  '生命与农学',
  '国防与数理',
] as const

export type CanonicalGroup = (typeof CANONICAL_GROUPS)[number]

const GROUP_RANK = new Map<string, number>(CANONICAL_GROUPS.map((g, i) => [g, i]))

export function groupSortRank(group: string): number {
  return GROUP_RANK.get(group) ?? 999
}

export function normalizeCourseGroup(rawGroup: string, courseName = ''): CanonicalGroup {
  const g = rawGroup.trim()
  const c = courseName.trim()

  if ((CANONICAL_GROUPS as readonly string[]).includes(g)) {
    return g as CanonicalGroup
  }
  if (g === '计算机科学与技术学院') return '计算机与软件'
  if (g === '信息与控制工程学院') return '信息与控制'
  if (g === '材料与化学学院' || g === '制药' || g === '普通化学' || g === '物理化学' || g === '晶体学') return '材料与化学'
  if (g === '土木工程与建筑学院' || g === '土建类（含交通）' || g === '力学') return '土木与建筑'
  if (g === '制造科学与工程学院') return '制造与机械'
  if (g === '环境与资源学院' || g === '环境类') return '环境与资源'
  if (g === '经济管理学院') return '经济与管理'
  if (g === '法学院' || g === '文学与艺术学院' || g === '汉语言' || g === '心理学' || g === '逻辑学') return '法学与人文'
  if (g === '生命科学与工程学院' || g === '农学' || g === '生科综合' || g === '生物化学') return '生命与农学'
  if (g === '国防科技学院' || g === '国防类' || g === '数理学院') return '国防与数理'
  if (g === '马克思主义学院' || g === '外国语学院' || g === '公共外语') return '公共外语与思政'

  // Fallback by course name for '公共基础课', '群根目录', '选课与实践', etc.
  if (/高等数学|高数|线性代数|线代|概率论|微积分|复变函数|数学物理|数值|实变|运筹|高等代数/.test(c)) return '数学基础'
  if (/大学物理|大物|普通物理/.test(c)) return '物理基础'
  if (/英语|泛读|外语|马克思|毛概|毛泽东|近现代史|思修|思想道德|习概|习近平|政治|党|军事|国家安全|体育|选课/.test(c)) return '公共外语与思政'
  if (/Python|C\+\+|C语言|Java|数据结构|操作系统|计算机|软件|数据库|编译|离散|算法|人工智能|网络|密码|数据挖掘|Linux|Web|微机|RFID/i.test(c)) return '计算机与软件'
  if (/电路|信号|电工|电子|通信|自动化|控制|PLC|单片机|模拟电子|数字电子|电磁场|储能|电源|电机|高频|检测|传感|物联网|嵌入式/i.test(c)) return '信息与控制'
  if (/化学|化工|材料|高分子|无机|有机|分析|物化|制药|晶体|粉体/.test(c)) return '材料与化学'
  if (/力学|土木|建筑|工程制图|画法几何|结构|混凝土|路基|路面|地质|给水|排水|水文|桥梁|岩土|测量|交通/.test(c)) return '土木与建筑'
  if (/机械|制造|精度|公差|数控|液压|模具|冲压|塑料成型|工业工程|机电|机器人|工程图学/.test(c)) return '制造与机械'
  if (/环境|矿|安全工程|生态|循环经济|清洁生产|地理|地球|GIS|遥感/i.test(c)) return '环境与资源'
  if (/经济|会计|财务|管理|统计|金融|市场|营销|审计|税|投资|贸易|物流|运营|商务|工商/.test(c)) return '经济与管理'
  if (/法|宪法|刑法|民法|逻辑|文学|新闻|传播|写作|艺术|设计|美学|汉语|心理|电视|新媒体|思想史/.test(c)) return '法学与人文'
  if (/作物|育种|植物|花卉|果树|昆虫|土壤|肥料|食品|发酵|软饮料|分子生物|生物|农/.test(c)) return '生命与农学'
  if (/核|辐射|量子|固体物理|热力学与统计|光学|天文/.test(c)) return '国防与数理'
  return '公共外语与思政'
}

export interface TopicCount {
  label: string
  count: number
}

export interface TopicModule {
  module: string
  count: number
  items: TopicCount[]
}

const MODULE_RULES: ReadonlyArray<{ module: string; test: RegExp }> = [
  { module: '极限与一元微积分', test: /极限|连续|导数|微分(?!方程)|中值定理|泰勒|不定积分|定积分|反常积分|单调|凹凸|极值|原函数|洛必达/ },
  { module: '多元微分与重积分', test: /偏导|全微分|梯度|方向导数|多元|二重积分|三重积分|曲面积分|曲线积分|格林|高斯|斯托克斯|极坐标|对称性|重积分/ },
  { module: '微分方程与无穷级数', test: /微分方程|级数|收敛|幂级数|傅里叶|拉普拉斯/ },
  { module: '行列式、矩阵与方程组', test: /行列式|矩阵|伴随|逆阵|初等变换|秩|线性方程|克莱姆|向量组|线性相关|基础解系|解空间/ },
  { module: '特征值与二次型', test: /特征值|特征向量|相似|对角化|二次型|正交|正定|内积|施密特/ },
  { module: '随机事件与概率分布', test: /事件|条件概率|全概率|贝叶斯|独立性|泊松|正态|二项|指数分布|均匀分布|随机变量|分布函数|密度函数|二维|边缘|几何概型/ },
  { module: '数字特征与统计推断', test: /期望|方差|协方差|相关系数|矩估计|最大似然|大数定律|中心极限定理|置信区间|假设检验|卡方|抽样|统计/ },
  { module: '力学与振动波动', test: /质点|牛顿|动量|角动量|功|动能|势能|机械能|刚体|转动|振动|简谐|机械波|多普勒|驻波|干涉(?!光学)|衍射(?!光学)/ },
  { module: '热学与光学', test: /理想气体|热力学|卡诺|熵|麦克斯韦|压强|光程|干涉|衍射|偏振|迈克尔逊|双缝|光栅|折射|光电|康普顿|德布罗意|波动光学|相对论/ },
  { module: '电磁学', test: /电场|电通量|高斯定理|电势|电容|磁场|磁感应|毕奥|安培|洛伦兹|电磁感应|法拉第|感生|动生|位移电流|自感|互感|麦克斯韦方程|电磁波/ },
  { module: '计算机组成与系统', test: /指令|寄存器|流水线|Cache|存储|总线|中断|寻址|补码|浮点|CPU|ALU|微程序|进程|线程|调度|死锁|内存|页表|文件/i },
  { module: '编译与软件工程', test: /词法|语法|文法|自动机|NFA|DFA|LL|LR|中间代码|优化|软件|UML|需求|测试|耦合|内聚|生命周期|维护|设计模式/i },
  { module: '离散数学与算法', test: /命题|谓词|集合|关系|偏序|等价|群|环|域|图论|树|欧拉|哈密顿|递归|动态规划|排序|查找|复杂度/ },
]

export function groupTopicsByModule(topics: ReadonlyArray<TopicCount>): TopicModule[] {
  const buckets = new Map<string, TopicCount[]>()
  for (const item of topics) {
    const matched = MODULE_RULES.find((r) => r.test.test(item.label))
    const mod = matched ? matched.module : '综合与专业考点'
    const list = buckets.get(mod) ?? []
    list.push(item)
    buckets.set(mod, list)
  }

  const order = [...MODULE_RULES.map((r) => r.module), '综合与专业考点']
  const out: TopicModule[] = []
  for (const mod of order) {
    const items = buckets.get(mod)
    if (!items || !items.length) continue
    items.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'zh-CN'))
    const count = items.reduce((sum, x) => sum + x.count, 0)
    out.push({ module: mod, count, items })
  }
  return out
}
