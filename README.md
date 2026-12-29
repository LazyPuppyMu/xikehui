# 习课会

新会话从[开发交接规则](docs/team/HANDOFF.md)和[逐次记录](docs/team/handoffs/)接手。首次在可信工作树运行 `node tools/handoff.mjs install`，以后每次修改同步更新开发文档，每个普通变更提交附一篇新记录。

正式站 [xikehui.net](https://xikehui.net/) · [团队分工与进度](docs/team/README.md) · [协作规则](CONTRIBUTING.md) · [最近交接](docs/team/CHANGES.md) · [AI 入口](AGENTS.md)

**接手前先同步。** 看任务板及对应的 [Issues](https://github.com/LazyPuppyMu/xikehui/issues) 和 [PR](https://github.com/LazyPuppyMu/xikehui/pulls)。当前已知的账号页面与冒烟测试冲突见 [QA-02](docs/team/QA-02.md)。未通过完整验证的版本不要直接部署。

**正式开发已启动。** 从 [DEV-01 开工与联调](docs/team/DEV-01.md) 进入。共同基线和任务 PR 的目标分支是 `dev/phase-01`。沿用习课会界面，本期先交付账号能力与整卷检索。

| 谁来做 | 从哪里开始 | 交付物 |
| --- | --- | --- |
| Codex 与负责人 | [BE-01](https://github.com/LazyPuppyMu/xikehui/issues/6) | 后端契约、合成样例和兼容性验收 |
| 反重力 | [AG-02](https://github.com/LazyPuppyMu/xikehui/issues/7) | 账号四态、共享文案与离线回归 |
| 前端同学与 GPT | [FE-01A](https://github.com/LazyPuppyMu/xikehui/issues/8) | 课程和卷别匹配、整卷直达 |
| 资料组和 DeepSeek Harness | [DSH-03](https://github.com/LazyPuppyMu/xikehui/issues/9) | 资料复核、补证和盲测准备 |

仓库提供可独立运行的基础版。线上资料更多，克隆后看不到校内原卷是预期行为。无需索取生产库或 API 密钥。

## 当前产品

面向大学生的校园复习资料站。可以从首页搜索资料或真题，进入课程、题库、练习、组卷和个人学习库页面。

基础目录覆盖 12 门课，包含 12 份速查表、12 份三题自测、36 道带解析的练习题和 16 个网课入口。可搜“高数 A1”“线代”或“计组”，点击资料卡上的“练 3 题”查看配套题，展开解析后可按页码核对原文。详见[资料来源与使用说明](docs/资料来源.md)。

基础版 PDF 和题库可离线浏览，外部网课需要联网。组卷设置、选题、收藏、速刷偏好和笔记可保存在当前浏览器。前端已有账号表单和同步请求，基础版不提供对应服务端，注册、邮件与云同步尚未端到端验收。不要在测试页输入真实凭据。上传、AI 助手和在线出卷仍未开放。

## 本地运行

安装 Node.js 22.18 或更高版本，在项目目录执行以下命令，打开终端显示的本地地址。

```sh
npm ci
npm run dev
```

执行 `npm run build` 后双击 `dist/index.html`。移动站点时请保留同级的 `files` 文件夹，否则 PDF 无法打开。

## 两种构建

- `npm run build:base` 生成 `dist-base/`，仅读取[基础目录](src/data/catalog.json)及其引用的本地文件。需要对外提供基础版时使用此目录。
- `npm run build` 生成 `dist/`。本机若存在 `src/data/campus.local.json`，将合并校内资料和题目。补充目录包含 `schemaVersion`（取值 1）、`materials` 和 `questions`，也可用 `courses` 增补本地课程。补充课程的编号须与基础目录及其他新增课程区分。资料可引用合并后的课程编号。非真题资料缺少年份依据时用 `year: 0`，真题需填写学年起始年份。
- 校内 PDF 放在 `public/files/campus/`，补充目录中的路径以 `./files/campus/` 开头。补充文件与两个构建目录已排除在 Git 跟踪之外。
- 修改数据后运行 `npm run catalog` 校验合并目录和文件。运行 `npm run catalog -- src/data/catalog.json` 可单独核对基础目录。使用本机资料时请勿对外发布整份 `dist/` 或 `public/`。

## 在主站查看动画

首次进入时，字流聚成“今天复习哪一课？”，再散成墨点，接上手写字标和搜索框。桌面开场约 4.8 秒，窄屏约 3 秒，回访约 0.46 秒。按 Esc、点击“跳过入场”、聚焦搜索框或滚动都能立即操作。

- 首屏右下角可以重播开场、暂停或继续背景动画。暂停状态保存在当前浏览器。
- 点击向下箭头查看五步导览。宽屏可滚动换章，也可点选章节或用方向键切换。演示获得焦点后，空格键可以暂停或继续。示意操作只在演示窗口内生效。
- 在“账号设置 → 本机显示偏好”可关闭自动开场或启用“减少动画”。系统开启减少动画时，页面也会直接显示静态结果。

## 设计参考样板

以下独立 HTML 文件用于比对分镜和交互，下载仓库后可直接打开。实际界面请以构建后的主站为准。

- [开场分镜](docs/motion/动效分镜.html) 支持逐段查看、半速播放、跳过和手机构图。
- [日常交互](docs/motion/日常交互样板.html) 可体验搜索、筛选、收藏、展开解析和组卷调整。
- [滚动导览](docs/motion/滚动导览样板.html) 可滚动换章，暂停或重播当前章节。

## 验证

执行 `npm run verify` 运行核心测试、构建、浏览器交互与动效检查。已有最新构建时，可单独执行 `npm run test:motion`。浏览器测试可用本机 Chrome 或 Edge，也可通过 `XKH_BROWSER` 指定 Chromium 可执行文件路径。

调整[动效参数](docs/motion/motion-spec.json)或分镜模板后，执行 `node tools/render-motion.mjs` 重新生成开场分镜，再执行 `node tools/check-motion-board.mjs` 验证。详见[动效验收操作手册](docs/motion/动效验收操作手册.md)。

字标使用 Ma Shan Zheng 字形，见[字体许可证](licenses/MaShanZheng-OFL.txt)。
