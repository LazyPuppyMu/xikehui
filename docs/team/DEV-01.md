# DEV-01 · 第一阶段开发执行单

2026-12-29 正式开工。此前的首轮文档和纸面测试保留作依据。本轮允许在任务范围内写代码、加测试、提交 PR。生产站配置、付费跑批、正式库和服务器部署单独处理。主站名称、首页、动效、导航、资料卡样式保持现状。

## 先取共同基线

联调分支为 `dev/phase-01`，包含 #2、#4（含 #3）、#5 的审查记录。新同学可直接克隆这个分支，已有目录先保留本地改动。不要依次重新套用文档补丁。

```sh
git clone --branch dev/phase-01 https://github.com/LazyPuppyMu/xikehui.git
cd xikehui
git status -sb
git log -1 --oneline
npm ci
npm test
```

已有原仓库远端用 origin，个人 fork 用 upstream 拉取原仓库。以下为已有仓库创建独立工作树的示例，在仓库根执行且只运行自己的一行。已有同名分支时返回原分支继续，不要重置。

```sh
git fetch origin
git worktree add -b fix/ag-02-auth ../xkh-ag02 origin/dev/phase-01
git worktree add -b feat/fe-01a-search ../xkh-fe01a origin/dev/phase-01
```

个人 fork 对应示例：

```sh
git remote -v
git fetch upstream
git worktree add -b feat/fe-01a-search ../xkh-fe01a upstream/dev/phase-01
```

新工作树单独 npm ci。每人只推自己的任务分支，向 LazyPuppyMu/xikehui 的 **dev/phase-01** 开 PR。写清任务编号、起点 SHA、改动文件、测试和未测项。不要直接推送联调分支。合并前再同步联调分支并复测。

## 第一批任务

### 反重力 · [AG-02](https://github.com/LazyPuppyMu/xikehui/issues/7)

- 复用 [readAuthConfig](../../src/core/authContract.ts)，不要在各页重复解析或重新定义能力。优先改 context.tsx、SupportAccount.tsx、SupportDocs.tsx、Chrome.tsx、Vault.tsx 和共享文案。先让离线三页不再出现可用的凭据输入，保留旧 smoke 原断言和全部页面。
- 先做四态、重试与会话恢复。所有发码、登录、同步和敏感链接在发起前检查状态。除了入口显示，还要处理键盘提交和旧请求迟到。只按实际完成情况提示同步与资料可用状态。
- Library.tsx 与 PaperQuestionCard.tsx 只接入统一访问判断，不改搜索、排序或分页。交回时记录函数签名和调用位置。让 FE-01A 接同一个入口。
- 新增 tests/auth-flow.mjs，在隔离环境实现下方用例，加入独立命令和完整验证链。不得访问真实认证、验证码或用户数据。

| 编号 | 模拟场景和关键断言 |
| --- | --- |
| T-01 / 02 | 离线打开，不发账号请求、不启用密码框；帮助、档案、页脚口径一致 |
| T-03 / 04 / 05 | 静态 404、200 HTML、异常 JSON 或关闭服务，全部保留本机学习 |
| T-06 / 07 | 公网明文和检查中，输入、回车、按钮均不能提交 |
| T-08 | 超时、迟到响应、手动重试，只有最新结果能改变状态 |
| T-09 / 10 | 部分能力、游客和过期会话分开，游客不当故障 |
| T-11 | 合成登录、同步和失败回退，保留本机资料 |
| T-12 至 15 | 按 [ROUND-03](ROUND-03.md) 覆盖配置兼容、用户切换、逐项权限和部分服务失败 |

### 前端队友 GPT · [FE-01A](https://github.com/LazyPuppyMu/xikehui/issues/8)

- [首轮报告](results/FE-01.md)方案一获准。先做 src/core/search.ts 与独立搜索测试，再改 Home.tsx、Practice.tsx、ResourceFilters.tsx。先分离明确卷别，再以最长课程名与合法后缀锁课。保留输入法、原输入、旧题库分享链接和筛选回退。
- 首页真题直达资料库真题分类。整卷文件和拆题分开计数。使用报告中甲至戊的合成样例验证「线代 B」「线代 B A卷」「线代 B卷」、重修、附答案、年份和空结果。脚本不要写死生产站数量。
- 完成第一部分后可先开草稿 PR。**AG-02 交接并合入联调分支前不编辑 Library.tsx 或 PaperQuestionCard.tsx。** 同步后仅接入资料结果与入口。复查两档视口，更新首页旧落点测试，不删原覆盖。分页另开 FE-01B。

### 资料组 DSH · [DSH-03](https://github.com/LazyPuppyMu/xikehui/issues/9)

- 读取[上轮匿名结果](results/DS-02.md)，配合负责人本地执行单。补证、去重关联、盲测准备可并行，沿用只读旁表。不得将原卷、凭据、原始日志或内部清单提交仓库。无核账条件继续离线。
- 只在独立分支向 docs/team/results/DSH-03.md 提交匿名统计，区分实测与计划。不要以流程演练替代独立盲测。

## 集成与验收

[BE-01](BE-01.md) 的读取器可先用合成响应接入。账号与搜索工作并行，合并顺序为 AG-02、FE-01A、按测量决定的 FE-01B。程序测试与文档同步进各自 PR，提交前检查文件清单。禁止发布私有数据。每轮以 npm run check、npm test、npm run build:base 及 npm run verify 的实际结果为准。现有冒烟阻塞由 AG-02 解决，不能标记为已通过。负责人复核后另行安排发布。
