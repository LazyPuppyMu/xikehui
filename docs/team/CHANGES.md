# 近期交接

## 2026-12-29 · MVP-01 免费真题首发

负责人确认本批范围并授权上线。原卷查看、下载和基础组卷已发布，首发分支 feat/mvp-01-paper，源自 5044a20。其他功能暂缓。验证与后续分工见 [MVP-01](MVP-01.md)。原线上首页已备份，独立首发模式不能用旧版构建替代。

## 2026-12-29 · AG-03 补测账号竞态、双视口与共享入口交接（Issue #13）

- **分支与 PR**　沿用 `fix/ag-02-auth` 追加至 [PR #11](https://github.com/LazyPuppyMu/xikehui/pull/11)（基线 `dev/phase-01` @ `1a86720`），详见 [AG-03 补测与交接记录](results/AG-03.md)。
- **补测内容**　在 `tests/auth-flow.mjs` 补齐 `T-16`（慢请求切换用户甲→乙防串号/防混写笔记/防误写云端）与 `T-17`（390px 与 1366px 视口下 `/login`、`/me`、`/library`、`/practice` 账号降级与受限资料页无横向溢出）；未改动搜索与分页，未放宽 `smoke.mjs` 原断言。
- **验证与交接**　实测 `npm run test:auth`（T-01~T-17）与 `npm run verify` 全链通过（EXIT 0）。已向 FE-01A（Issue #8）提供 `resolveCampusAccess` 签名、返回值、调用点与禁止重复实现清单。未测真实生产账号、发码与真机。

## 2026-12-29 · AG-02 账号四态、共享文案与统一权限入口（Issue #7）

- **基线与分支**　起点 `dev/phase-01` @ `1a86720`，任务分支 `fix/ag-02-auth`（独立工作树开发，未修改 `main`）。详见 [AG-02 开发交付记录](results/AG-02-dev.md)。
- **核心改动**　在 `src/core/context.tsx` 接入 `readAuthConfig` 实现 `offline` / `checking` / `available` / `unavailable` 四态集中探测、4 秒超时与 `probeSeq`/`sessionSeq` 防竞态、会话恢复与 `login` 开关解耦、同步读取失败防覆盖保护；新增 `src/core/authCopy.ts` 统一 `SupportAccount.tsx`、`SupportDocs.tsx`、`Chrome.tsx`、`Vault.tsx` 动态文案与动态目录计数，移除硬编码线上数量；新增统一访问判断 `useSite().resolveCampusAccess(rawUrl, materialId?)` 并最小接入 `Library.tsx` 与 `PaperQuestionCard.tsx`（未改动搜索、排序或分页）。
- **测试与验证**　保留 `tests/smoke.mjs` 原断言未放宽，新增 `tests/auth-flow.mjs`（覆盖 T-01 至 T-15）并接入 `npm run test:auth` 与 `npm run verify`。实测 `npm run check`、`npm test`（20/20）、`npm run build:base`、`npm run verify`（含 `smoke`、`test:auth`、`flows`、`edges`、`test:catalog`、`test:motion`）全链通过。
- **未测项与下一步**　未连接真实生产认证、未发真实验证码、未做手机真机实测。合并进 `dev/phase-01` 后，FE-01A 可同步该分支并直接在 `Library.tsx` / `PaperQuestionCard.tsx` 复用 `resolveCampusAccess(rawUrl, materialId)`。

## 2026-12-29 · DEV-01 开工

主线基线 6aaaf81，开发分支 dev/phase-01 汇入文档 #2、#4（已含 #3）、#5 的提交，未修改远端 main。按[当期分工](DEV-01.md)各自建分支，不重复应用旧文档补丁。

BE-01 引入共享读取器与合成样例。本地 Worker 已同既有基础版做隔离联调，详见 [BE-01](BE-01.md)。前端尚未接入读取器，原有三个账号路由仍触发 smoke，所以不能发布。反重力接能力状态和共享入口，队友并行接搜索核心。下一位合并前复验任务用例及依赖方变更。

## 2026-12-28 · 第三轮复核

基线 6aaaf81。已对照 [PR #2](https://github.com/LazyPuppyMu/xikehui/pull/2)、[PR #3](https://github.com/LazyPuppyMu/xikehui/pull/3)、[PR #4](https://github.com/LazyPuppyMu/xikehui/pull/4)。[最新决策](ROUND-03.md)与[资料复核](results/DS-02.md)只涉及文档。后端先核能力接口，反重力优先处理共享访问入口，前端队友再整合搜索，资料组继续补证。测试文件仍是计划，未部署或开始 HSTS 观察。

用于从上次工作恢复。实时进度看同号 Issue / PR，任务定义和状态见[任务板](README.md)。新记录放在上一条之前。格式为日期、任务号、基线、变化、影响、验证、未完成项和接手人。精确合并提交见关联 PR 或本文件的 Git 历史。

## 2026-12-28 晚 · FE-01 文档同步

基于当日 20:20 的 main，在 [FE-01 分支](https://github.com/LazyPuppyMu/xikehui/pull/4) 合入 [QA-01 首轮文档](https://github.com/LazyPuppyMu/xikehui/pull/3)，保留双方交接。QA-01 记录的「前端待交」为当时状态，现已提交首轮报告，等负责人和 QA-01 独立复核。仅核对文档、链接和分支差异，未改业务或重跑功能测试。

## 2026-12-28 晚 · FE-01 搜索与整卷首轮复现

- **基线与交付**　main 当日 20:20:55 协作基线，分支 `docs/fe-01-search-audit`。[Issue #1](https://github.com/LazyPuppyMu/xikehui/issues/1) · [复现与验收用例](results/FE-01.md)。仅文档，未改业务、界面、目录、测试或部署。
- **影响与验证**　正式站「线代B」见 13 份真题、题库 0 道，加空格混入其他课程。建议首页先看卷，旧题库深链保留。390 与 1366 宽已复测。核心 14 项、类型检查、两种构建及独立浏览器子项通过，verify 仍在 QA-02 的三个账号路由中断。
- **待接手**　请负责人和 QA-01 独立复核入口与匹配集合，资料组核实课号和班型依据。纸面用例、真机和内嵌浏览器待验。等待开发安排，分页另评估。

## 2026-12-28 晚 · QA-01 首轮复核

基线 6aaaf81。[第二轮决策](ROUND-02.md)确认 QA-02 采用 A，文案随环境变化，搜索与分页分两批。DS-01 只接受初筛，DS-02 只读推进。原站、资料库和测试断言未改，正式发布仍待验证。FE-01 先交复现，反重力准备环境矩阵，运维负责人检查 HTTPS 和分发范围。

## 2026-12-28 · 协作基线与首次分工

- **起点**　此前 main 为 5b9f956。同步负责人工作区已有的前端、基础目录、自编资料、测试与工具，补齐搜索和解析等依赖。未包含本地校内目录、群材料和构建产物。没有执行生产部署。
- **接手影响**　已经克隆早期版本的开发者先同步 main 并重新安装锁定依赖。资料搜整卷和题库搜摘题的差异仍存在。账号表单和同步调用已有前端实现，后台行为待核。
- **已验证**　在独立副本执行离线依赖安装、类型检查、核心测试 14 项、基础目录校验及构建。独立运行 flows、edges、test:catalog、test:motion 均通过。基础版构建另在交接副本验证通过。
- **未通过**　npm run verify 在 smoke 处中断，三个账号路由触发 unexpected fields。详见 [QA-02](QA-02.md)。独立子项通过不代表整链通过。未进行真实凭据、发信、同步、支付或手机真机验证。
- **下一步**　前端同学接 [FE-01](FE-01.md)，资料负责人接 [DS-01](DS-01.md)，反重力可核 QA-02。负责人按 [QA-01](QA-01.md) 做独立验收。等待各人认领，尚无接手确认。
