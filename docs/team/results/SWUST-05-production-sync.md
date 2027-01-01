# SWUST-05 · 线上版本代码与变更总览（含 AG-05、SWUST-01~05、SEC-01）

本文档面向后续接手的**人类开发者与 AI 协作者**（GPT / Codex / Antigravity / DSH 等），将 2026-12-29 至 2026-12-31 期间已上线正式站 `xikehui.net` 的 **7 个批次** 改动统一归档为仓库内可读的技术说明书，回答四个核心问题：**改了什么、为什么改、怎么改的、达到了什么预期（以及还剩什么没做）。**

> **公开仓库边界说明**：本文档仅包含前端源码说明、脱敏后的架构契约与统计口径。所有校内 PDF 原卷、私有目录索引、802 道校内题面、R2 存储密钥、`.env` 配置与后端私有部署脚本均不进入本仓库，仅留存在本机私有环境与 Cloudflare 生产存储中。公开仓库的 `src/data/catalog.json` 仅更新了 `videos` 字段（56 项公开网课与工具），`courses(12)` / `materials(24)` / `questions(36)` 保持公开基础样例不变。

- **分支与基线**：`feat/ag-courses-alterjoy`，基于 `fix/mvp-02-classic@b958dd9`（`origin/dev/phase-01` 基线 `1a86720`）
- **覆盖批次**：`AG-05`（12-29）+ `SWUST-01` ~ `SWUST-05`（12-31）+ `SEC-01`（12-31）
- **线上状态**：以上改动均已分批原子发布至 `https://xikehui.net` 并完成双端实测

---

## 一、一页式总览表

| 日期 | 批次 | 核心目标 | 关键指标前后变化 | 落点边界 |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-29 | **AG-05** | 精选网课页对齐目标参考结构与视觉规范 | 网课与工具 **16 → 56 项**（37 精选 + 19 同学推荐，含 3 效率工具 / 3 AI 实战） | 前端源码 + 公开 `catalog.json`（仅 `videos`） |
| 2026-12-31 | **SWUST-01** | 本科期末真题全量整理、审计去重与增量上线 | 本科期末真题 **207 → 332 份**；全站资料 **231 → 356 份**；课程 **80 → 127 门** | 私有 R2 与本机发布快照（不进 Git） |
| 2026-12-31 | **SWUST-02** | 非期末学习资料（答案/笔记/练习/期中补考/PPT 转 PDF）增量上线 | 新增 **518 份**资料；全站资料 **356 → 874 份**（真题 374 / 复习 403 / 练习 59 / 课件 38）；课程 **127 → 269 门** | 私有 R2 与本机发布快照（不进 Git） |
| 2026-12-31 | **SWUST-03** | 精细化分类、细分子类、知识点标签、简称词库与双向联动 | 旧碎片分类归并至 **13 个规范学科大类**；细类 **100% 覆盖**；知识点标签 **95.3% 覆盖**（198 个）；课程简称 **16 → 88 组** | 前端源码 + 线上目录丰富化 |
| 2026-12-31 | **SWUST-04** | 大规模活题库、真题答案配对、站内对照阅读器与首屏瘦身 | 题库 **100 → 850 道**（+750 道）；真题配对独立答案 **121 / 374 份**；首页 `index.html` **`1.11 MB → 752 KB`**（-32.3%） | 前端源码 + 线上不可变目录 JSON |
| 2026-12-31 | **SEC-01** | 全站网络安全三步加固（边缘核查 + Worker/D1 加固 + 前端清理） | 收敛至 `HttpOnly Cookie-only` 鉴权、HTTPS 301 / HSTS / CSP / CSRF / 登录防爆破生效、线上 **0 CSP 报错** | 前端安全清理（本 PR）+ 私有后端部署（脱敏契约见下文） |
| 2026-12-31 | **SWUST-05** | 题库清洗、分页、PDF.js 阅读器、移动端抽屉、互动速刷与错题本 | 题库精洗 **850 → 802 道**（剔除 48 缺图题、修 98 题乱码/串页眉）；首页 `781 KB`（含阅读器与互动速刷，PDF.js 按需加载）；双端实测全通过 | 前端源码 + 私有 R2 静态资源（PDF.js + 168 中文 CMap） |

---

## 二、逐项变更详解（改了什么 → 怎么改的 → 达到了什么预期）

### 1. AG-05 · 精选网课页升级（56 项网课与工具）

- **改了什么**
  - 将原 16 门 MOOC 列表替换为清洗后的 56 项网课与工具（37 项精选 + 19 项同学推荐，其中含 3 项效率工具、3 项 AI 实战），清理了 B 站追踪参数与他校表述。
  - 新增热搜词（高等数学 / 宋浩老师 / 公式编辑器）、顶部类型 Tab（全部网课 / 效率工具 / AI 实战）、左侧学科分组侧栏（思政 / 理工 / 经管，21 门课程）、详情弹窗、分享复制弹窗及移动端课程选择抽屉。
- **怎么改的**
  - `src/core/model.ts`：`Video` 类型增加可选字段 `subject`、`group`、`platform`、`stage`、`description`、`kind`（`'course' | 'tool' | 'ai'`），`validateCatalog()` 支持无 `courseId` 时凭 `subject + group` 通过强校验，避免向 `catalog.courses` 注入空课程污染资料库与题库侧栏。
  - `src/core/search.ts`：补充思政/经管/高代等常用简称。
  - `src/data/catalog.json`：仅替换公开 `videos` 数组为 56 项清洗数据。
  - `src/pages/Courses.tsx`、`src/pages/courses.css`：沿用习课会浅色纸墨视觉体系实现上述交互，封面采用纯本地 SVG 主题卡片，无外链盗图。
  - `tests/courses.mjs`：新增 1366 / 390 / 320 三档视口端到端验证脚本。
- **达到了什么预期**
  - `npm test` 21/21 通过，三档视口零横向溢出、零外链盗图、不污染资料库与题库侧栏。

### 2. SWUST-01 & SWUST-02 · 资料库数据扩容（仅私有 R2 与本机发布流程）

> 这两批未改动前端业务代码，全部通过独立本机流水线整理脱敏并增量上传私有 Cloudflare R2，在此记录脱敏后的口径与结果，方便后续协作者理解当前线上数据规模。

- **改了什么**
  - **SWUST-01**：新增 **125 份**西南科技大学本科期末真题（74 门课程，其中 5 份自带答案），排除占位符学年、页脚学年冲突、缺页、手写未核、遮挡等 17 份问题卷，候选池去重 12 份。
  - **SWUST-02**：新增 **518 份**非期末学习资料（203 门课程）：`复习资料 391`（含参考答案 277、补考答案 2、笔记重点 112）、`练习题 47`、`期中/半期/补考/竞赛真题 42`、`PPT/PPTX 转 PDF 课件 38`。
- **怎么改的**
  - 所有 Word（`.doc/.docx`）与 PPT（`.ppt/.pptx`）均通过禁用宏的只读 COM（`AutomationSecurity=3` + 超时保护）转换为 PDF；全量执行 PyMuPDF 打开/未加密/首末页渲染/SHA-256 去重与隐私扫雷（排除含个人手机/QQ、非学习模板、超 35 MB 或损坏文件 32 份）。
  - 严格隔离非本科期末范围与商业成品，未写入本仓库。
- **达到了什么预期**
  - 全站线上资料规模从 231 份增至 **874 份**（真题 374、复习资料 403、练习题 59、课件 38），覆盖 **269 门课程**；双端抽样 PDF 均返回 `200 application/pdf` 且字节一致。

### 3. SWUST-03 · 精细化分类、知识点标签、简称词库与双向联动

- **改了什么**
  - 将 269 门课程的旧碎片分类（如 `群根目录`、`生科综合` 等）归并至 **13 个规范学科大类**。
  - 为线上全部资料补齐 **13 个细分子类**（100% 覆盖）和 **198 个知识点/主题标签**（95.3% 覆盖）。
  - 扩充课程简称搜索词库至 **88 组**（补齐模电、数电、材力、理力、物化、普化、自控、计网、复变、微机、化原、机原、机设、电路、信号、通原、财管、生化等）。
  - 资料库新增热门专题胶囊、细类筛选、卡片 `#知识点` 可点击标签与迷你搜索；题库新增按知识模块（章节）折叠与**题库 ↔ 资料库双向联动**。
- **怎么改的**
  - `src/core/model.ts`：`Material` 增加可选字段 `subCategory?: string` 与 `topics?: string[]`，并加入 `validateCatalog()` 类型校验。
  - `src/core/taxonomy.ts`（新增）：维护 `CANONICAL_GROUPS`（13 个规范大类）、`normalizeCourseGroup()` 归并规则以及 `groupTopicsByModule()` 章节模块分组规则。
  - `src/core/search.ts`：扩充 `aliases` 至 88 组，并在 `courseTerms()` 中保留班型后缀（例如 `高等数学A1 → 高数A1`）。
  - `src/pages/ResourceFilters.tsx`、`src/pages/Library.tsx`、`src/pages/resources.css`、`src/pages/Practice.tsx`、`src/pages/practice.css`：接入规范大类、细分子类、热门专题、折叠知识模块与互跳链接。
  - `tests/core.test.mjs`：新增分类、简称与章节分组单测。
- **达到了什么预期**
  - 消除旧碎片标签，搜「模电 / 物化」等简称可直接命中；题库与资料库可互相跳转；`npm test` 增至 23/23 通过，`tsc --noEmit` 零错。

### 4. SWUST-04 · 题库扩容、答案配对、站内阅读器与首屏瘦身

- **改了什么**
  - 线上题库从 100 道扩容至 **850 道**（从 104 份数字原卷、64 门课新抽 750 道：单选 299 / 填空 198 / 简答 76 / 判断 74 / 解答 58 / 计算 45），并按 `(课程, 学年, 学期, 卷别)` 精准配对 **121 / 374 份**真题与独立参考答案。
  - 新增站内 PDF 阅读器 `#/reader`，支持原卷/答案**同屏对照**、页码跳转、护眼模式、标为刷完与练题入口。
  - 新增免登录本地学习记忆（「最近看过」与「隐藏已刷完」）。
  - 首页将完整目录 JSON 外置为不可变缓存文件，大幅瘦身首屏 HTML。
- **怎么改的**
  - `src/core/model.ts`：`Material` 增加 `answerMaterialId?: string`，并在 `validateCatalog()` 中增加悬空引用强校验。
  - `src/core/studyMemory.ts`（新增）：维护 `localStorage['xikehui.study.memory.v1']` 的无登录学习状态（`recentIds` 去重置顶上限 12、`doneIds` 上限 1000）。
  - `src/core/context.tsx`：支持通过 `window.__XKH_CATALOG_URL__` 在 HTTP/HTTPS 环境下异步拉取外部不可变目录 JSON，同时保持 `file://` 离线与单测使用内置目录零报错。
  - `src/core/routes.ts`、`src/App.tsx`、`src/pages/Reader.tsx`、`src/pages/reader.css`：注册 `#/reader` 路由并实现「仅原卷 / 同屏对照 / 看答案」三模式（桌面 50/50 分屏、手机单列切换）。
  - `src/pages/PaperQuestionCard.tsx`：题库出处链接改为 `#/reader?id=...&page=...` 直达对应页码。
  - `src/pages/Library.tsx`、`src/pages/resources.css`：新增「最近看过」快捷条、「隐藏已刷完」开关、`已刷完` 徽标与「对照看答案」直达按钮。
- **达到了什么预期**
  - 首页 `index.html` 从 `1,111,630 B` 瘦身至 **`752,358 B`**（减少 32.3%）；`npm test` 增至 25/25 通过；双端实测同屏对照、最近看过与已刷完状态全部正常。

### 5. SEC-01 · 全站网络安全三步加固

- **改了什么（前端源码，本分支已包含）**
  - 彻底移除前端 `localStorage` 明文 `sessionToken` 读写、`Authorization: Bearer` 回退注入与 `pdfPass` URL 拼接，并在应用启动时自动清除历史遗留的 `localStorage['xikehui.auth.token.v1']`。
  - 站内阅读器对 PDF 路径增加同源安全白名单校验，防止外部恶意链接被嵌入 `<iframe>`。
- **怎么改的（前端源码）**
  - `src/core/context.tsx`：加入 `clearLegacyAuthToken()` 启动清理；认证请求统一依赖 `HttpOnly; Secure; SameSite=Lax` Cookie。
  - `src/pages/SupportAccount.tsx`：移除登录/注册/重置响应中的 `sessionToken` / `pdfPass` 传参。
  - `src/pages/Reader.tsx`：新增 `isSameOriginPdf(url)`，仅允许 `./files/` 开头、不含 `..` 且以 `.pdf` 结尾的相对路径进入同源预览，否则降级为安全外链卡片。
- **后端脱敏契约说明（私有 Worker + D1 部署，代码不入本仓库）**
  - **协议与安全头**：非 HTTPS 的 `/api/` 与 `/files/campus/` 显式返回 `403`，其余 HTTP 与 `www.` 请求 `301` 跳转至主域 HTTPS；统一附加 HSTS（`max-age=31536000; includeSubDomains`）、`X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy`；HTML 与 PDF 额外附加 `X-Frame-Options: SAMEORIGIN` 与对应 `Content-Security-Policy`（PDF CSP 为 `default-src 'none'; object-src 'self'; frame-ancestors 'self'`）。
  - **鉴权与 CSRF**：`/api/auth/me`、`/login`、`/register`、`/reset` 响应体不再返回 `sessionToken`（保留 `pdfPass: ''` 兼容占位），后端拒绝 `Bearer` 回退；写请求校验 `Origin` / `Referer` 与 `Sec-Fetch-Site`，且 `readJsonBody` 强制要求 `Content-Type: application/json`。
  - **防爆破与防枚举**：D1 新增 `login_attempts` 表及联合索引，`/api/auth/login` 按 15 分钟窗口限流（单邮箱失败 5 次或单 IP 失败 20 次返回 `429` + `retry-after: 900`），用户不存在时执行虚拟 PBKDF2 消除时间差枚举；验证码核销改为原子条件更新修复 TOCTOU 竞态；`reset` 发信对未注册邮箱统一返回 `200`；上游发信错误对外脱敏。
  - **静态资源白名单与清理**：R2 路由仅放行 `index.html`、`robots.txt`、`favicon.ico`、`files/`、`licenses/`、`assets/`；Worker 实现 `scheduled()` 定时清理过期会话及 7 天前验证码/失败记录（Cron 触发器需用户在 Cloudflare 控制台开通 `workers.dev` 子域后重跑部署激活）。
- **达到了什么预期**
  - 线上实测：HTTP 301、跨站 POST 403、错误 `Content-Type` 400、非白名单路径 404、历史明文 token 自动清除、双端浏览器 **0 CSP 报错**；后端单测 14/14、前端单测 25/25 全部通过。

### 6. SWUST-05 · 用户体验升级（第一批 + 第二批）

- **改了什么**
  - **题库清洗**：线上题库 `850 → 802` 道，剔除缺图题 48 道、清洗 98 道题的页眉串入（19 处）与 Symbol 字体私有区乱码（78 题）。
  - **分页与筛选增强**：资料库每页 `24` 份、题库每页 `20` 道并同步 URL `page` 参数；题库新增「仅看有标准答案」开关（`hasAns=1`）；筛选器有搜索词时隐藏计数为 0 的无关课程。
  - **搜索/角标/组卷/导航修复**：修复搜「高数真题答案」误锁死 `真题` 分类；封面右上角「已刷完」与「含答案」改为并排显示不再互相覆盖；出处链接自动带 `split=1`；修复 `QuickPaper` 异步目录就绪前初始化导致直链草稿丢失；修正过时的「登录/出卷/答题未开放」文案；`学习资料` 导航在 `#/reader` 下高亮；移动端菜单底部显示登录态用户名。
  - **站内阅读器接入 PDF.js**：按需动态加载 `./files/vendor/pdfjs/pdf.min.js`、`pdf.worker.min.js` 与 `168` 个中文 `.bcmap` CMap（不影响首页包体积），支持原卷/答案**各自独立**翻页、页码输入与缩放（`-` / `+` / 适应宽度），离线或加载失败自动降级回原生 `<iframe>`；护眼模式持久化；返回资料库恢复上次筛选与页码；移动端（`<= 768px`）工具栏压至单行 **48px**，同屏对照模式底部提供悬浮「看原卷 / 看答案」一键切换胶囊。
  - **移动端筛选抽屉**：`<= 860px` 展开筛选改为底部限高抽屉（`max-height: 76vh` + 遮罩 + 内部独立滚动 + 吸底「重置 / 查看 N 条」）。
  - **「考前速刷」互动答题 + 「错题本」闭环**：客观题点击选项即时判对错、答错自动记入错题本；主观题支持「我已掌握 / 记入错题本」自评；顶部显示答题进度与错题本直达入口；学习库「错题本」Tab 接入真实 `mistakeIds`，支持按课程筛选、展开解析、核对原卷、移出与清空。
  - **异步目录与云同步防竞态**：修复异步目录加载完成前触发云同步导致新题 ID 被误过滤的问题。
- **怎么改的**
  - `src/pages/Library.tsx`、`src/pages/Practice.tsx`、`src/pages/ResourceFilters.tsx`、`src/pages/resources.css`、`src/pages/practice.css`：分页、仅看有答案、零计数隐藏、角标并排与移动端 76vh 抽屉。
  - `src/pages/PaperQuestionCard.tsx`、`src/pages/QuickPaper.tsx`、`src/shell/Chrome.tsx`、`src/pages/SupportDocs.tsx`：出处 `split=1`、等待 `catalogLoading === false` 后恢复 `sessionStorage` 草稿、导航高亮与文案更新。
  - `src/pages/Reader.tsx`、`src/pages/reader.css`：动态 `import(/* @vite-ignore */ './files/vendor/pdfjs/pdf.min.js')` + `PdfCanvasPane` 独立状态 + `isSameOriginPdf()` 安全校验（保留 SEC-01 加固）+ 降级 `<iframe>` + `sessionStorage['xkh.last.library.hash']` 返回恢复 + 移动端 48px 顶栏与悬浮切换。
  - `src/core/studyMemory.ts`、`src/core/context.tsx`、`src/pages/Review.tsx`、`src/pages/Vault.tsx`、`src/pages/study.css`：扩展 `mistakeIds` 与 `sepia` 字段（向后兼容旧缓存）、提供 `hasRealAnswer()` 过滤占位答案、打通速刷 → 错题本闭环并保护云同步不丢新题 ID。
  - `tests/core.test.mjs`：新增 SWUST-05 `studyMemory` 与 `hasRealAnswer` 单测。
- **达到了什么预期**
  - `npm test` **26/26 通过**，`npx tsc --noEmit` **零报错**，Vite 构建通过；线上首页 `781,650 B`（gzip `219.03 kB`）；双端无头浏览器实测：资料库分页 24 卡、搜「高数真题答案」命中 24 条、PDF.js `canvas` `2/2` 渲染正常、移动端顶栏 `48px` 与悬浮切换正常、返回保留筛选、题库 802 题分页 20 卡、互动速刷记错题后学习库 `mistakeCount=1`、`QuickPaper` 课程就绪、双端零横向溢出与零站点报错。

---

## 三、关键架构与契约速查（供后续开发者与 AI 快速定位）

| 模块 | 文件路径 | 核心约定 / 注意事项 |
| :--- | :--- | :--- |
| 数据模型与校验 | `src/core/model.ts` | `validateCatalog()` 会拒绝未约定字段、悬空 `answerMaterialId` 与非法 URL；新增字段必须同步更新允许字段白名单。 |
| 分类与模块分组 | `src/core/taxonomy.ts` | 13 个规范学科大类为唯一展示标准；修改课程归并规则需同步校验资料库与题库筛选。 |
| 课程简称搜索 | `src/core/search.ts` | 88 组简称映射，自动保留班型后缀（如 A1 / B2）。 |
| 异步目录与认证 | `src/core/context.tsx` | 线上通过 `window.__XKH_CATALOG_URL__` 加载不可变 JSON，离线/测试回退内置 `catalog.json`；认证严格走 Cookie-only，禁止恢复 `localStorage` 明文 token 或 `Bearer`。 |
| 本地学习记忆 | `src/core/studyMemory.ts` | 键名 `xikehui.study.memory.v1`，含 `recentIds`、`doneIds`、`mistakeIds`、`sepia`；解析器必须向后兼容缺失字段的旧缓存。 |
| 站内阅读器 | `src/pages/Reader.tsx` | **保留 `isSameOriginPdf()` 校验**，仅允许 `./files/*.pdf` 同源路径渲染预览；PDF.js 仅在 HTTP/HTTPS 下按需加载，失败自动降级原生 `<iframe>`。 |
| 后端安全契约 | （私有 Worker） | 所有 `/api/auth/*` 写接口必须携带 `Content-Type: application/json` 与同源请求头；不要依赖响应体中的 `sessionToken`。 |

---

## 四、给后续开发者与 AI 协作者的接手清单

### 本地验证命令

```sh
npm test            # 核心单测（预期 26/26 通过）
npx tsc --noEmit    # 类型检查（预期 0 报错）
npm run build       # 目录校验 + 类型检查 + Vite 构建
node tests/courses.mjs  # 精选网课页 1366/390/320 三档视口验收（可选）
```

### 已验证 vs 未测项

- **已验证**：`npm test` 26/26、`npx tsc --noEmit` 0 错、`npm run build` 通过；线上 `xikehui.net` 桌面 `1366×900` 与移动 `390×844` 无头浏览器实测通过（含 PDF.js 双 canvas 渲染、分页、抽屉、速刷错题本、安全头与 0 CSP 报错）。
- **未测 / 环境受限**：
  - 真机微信 / iOS 内置浏览器 PDF.js 触控与渲染表现尚未实机验收。
  - 未在线上发送真实邮箱验证码（避免消耗发信配额与污染真实库）；登录/重置/同步全流程已在本地 Miniflare 真实 D1/R2 单测覆盖。
  - 本分支未包含私有部署目录的 `dist-base/`，未执行旧版 `tests/compat.mjs` 联调；`npm run smoke` 仍可能受基线既有账号路由字段断言影响。

### 后续待办

1. **Cloudflare 控制台手动补齐 4 项（SEC-01 遗留）**：由于当前部署令牌仅有 `zone (read)` 权限，需管理员在控制台手动开启 `Always Use HTTPS`、`HSTS`、`WAF Rate limiting rules`（针对 `/api/auth/` 与 `/files/`），并在首次打开 Workers 页面自动生成 `workers.dev` 子域后重新执行后端部署以激活每日清理 Cron。
2. **SWUST-05 第 3 批体验优化（规划中）**：知识点白名单防串味、同义课程归并、首页热门胶囊、题目报错自动携带题号。
3. **代码合入**：由第二位开发者独立复核本 PR 与 `docs/team/handoffs/` 记录后，再决定是否合入 `dev/phase-01`。
