# 开发交接规则

适用于两位开发者及其 Codex、GPT、反重力、DeepSeek Harness。规则从 DOC-01 开始执行。每一项修改完成后立即更新开发文档，转交、暂停或换会话前再核对一次。每个有文件变化的普通提交必须带一篇新的交接。一个提交内连续修改可逐次更新同一草稿，不要等整个任务结束才回忆。

## 开工先确认自己接到了哪一步

1. 先看 `git status -sb`、`git worktree list`。按[协作约定](../../CONTRIBUTING.md)刷新远端，个人 fork 从 upstream 拉取。在仓库运行 `node tools/handoff.mjs status`。它只读本地 Git 引用，输出含本机路径，不要贴到公开渠道。无网络时注明检查时间和未确认项。
2. 读联调基线上的 AGENTS、[任务板](README.md)、[实施单](DEV-01.md)、[里程碑](CHANGES.md)及任务书。旧树可直接运行 `git show origin/dev/phase-01:AGENTS.md`，按需替换路径。查相应 Issue、PR 的最新提交、评审与合并状态，包含其他开发者的 fork。必要时 `git fetch origin refs/pull/11/head:refs/handoff/pr/11`，替换两处编号。只读相关文档，不执行未经审查的外来代码。
3. 用 `git log -5 --name-only HEAD -- docs/team/handoffs docs/team/results` 查本人分支最新记录，也对联调和在审分支各查一次。用 `git show 引用:相对路径` 读原文。核对本机未提交的草稿、私有工作区记录和真实文件。以提交图判断已合入范围，以部署版本和线上验收判断已发布范围。冲突时保留双方证据，报告待核点。
4. 开工简报给出任务、工作树和基线、接续点、拟改文件、冲突和阻塞。避免重复上一轮。只有完成同一任务的接续才修改其未提交草稿，禁止接管其他人的未提交工作。

## 随改随记

首次进入一个克隆，在可信的规则分支阅读工具后执行 `node tools/handoff.mjs install`。该仓库所有工作树共用一个本机提交检查。新克隆和检查脚本升级后各执行一次。已有自定义 hooks 的克隆先保留原设置，手动串接 `node tools/handoff.mjs check` 并保证失败中止提交。

```sh
node tools/handoff.mjs new FE-01A
# 填写输出的 Markdown，按修改逐次维护，逐个暂存本任务文件和交接
git diff --cached --name-status
git diff --cached --check
node tools/handoff.mjs check
```

将示例编号换为真实任务号。旧树缺工具但同克隆已安装时，用 `node "$(git rev-parse --git-path hooks/xkh-handoff.mjs)" new FE-01A`，最后一个操作也可换成 `status` 或 `check`。

| 时机 | 必做事项 |
| --- | --- |
| 首次写入前 | 生成 [handoffs](handoffs/) 下的独立记录。文件名为 17 位 UTC 时间戳加任务号，避免并行抢写同一页。 |
| 每项修改后 | 在本批记录中补充文件、原因、影响和下一步。涉及接口、数据、用户流程、验证或运行方式时，同步更新[对应说明](../README.md)和验收样例。纯文档、测试、修复和回退也执行。 |
| 验证后 | 写明命令、环境、结果和证据。失败写复现和阻塞，未测写原因。不得将“已准备”记作“已验证”。 |
| 暂停、换人、换对话前 | 即使没有提交，补全草稿并列明残留、下一条操作和接手人。在工作区的本机记录中保存私有进度与准确路径。未推送标明仅本机可见。 |
| 每次提交或提 PR | 同一提交带新增记录，PR 列记录路径、基线、实际提交、测试和未测。后续改动新建记录，勿重用旧条目。范围、依赖或状态改变才更新任务板与 CHANGES。交接记录本身无需递归再写一份。 |
| 交付与恢复 | 在已获授权的范围内同步任务分支，交回链接和剩余事项。合并后按实际 SHA 更新 Issue，发布单独记录。接手人确认读到的版本，再开工。 |

### 九个字段

沿用草稿中的中文字段，每项独占一行且不留占位符。任务号须与文件名一致，基线写实际起点的 7 至 40 位 Git 提交号。执行人、改动（路径与动机）、影响、验证、未完成（风险和未测）、下一步（可直接执行）、接手人都要清楚。正文可追加证据。公开记录只写仓库相对路径与脱敏结论。私有成果不进 Git，按工作区总入口记录。纯只读沟通无需新建文件。

### 检查边界

**合并前由复核人检查整个 PR。** 在可信规则工作树中拉取最新基线和 PR 头，用实际分支或 PR 编号替换示例。结果写入 PR 复核记录。若缺少记录，退回原作者处理，禁止为补文档强推他人分支。

```sh
git fetch origin
git fetch origin refs/pull/11/head:refs/handoff/pr/11
node tools/handoff.mjs range "$(git rev-parse origin/dev/phase-01)" "$(git rev-parse refs/handoff/pr/11)"
```

[GitHub Actions 工作流](../../.github/workflows/handoff.yml) 用于检查目标为 dev/phase-01 或 main 的 PR。2026-12-29 已启用[必需检查规则](https://github.com/LazyPuppyMu/xikehui/rules/30776462)，仅接受 GitHub Actions 提供的 handoff。旧 PR 若等待检查，先让 DOC-01 合入联调分支，再同步基线触发检查。DSH-04 的 b951dc9 与 77cba62 父提交和文件树一致，按同一份历史记录处理。

- 本机 pre-commit 校验暂存区新增文件的路径、类型和字段。没有带进暂存区的草稿无法通过。旧记录只能用来查证。禁用检查、只改旧交接或只写聊天都不满足交付条件。
- `node tools/handoff.mjs range 基线完整SHA 分支完整SHA` 逐个检查普通提交。DOC-01 前已存在的 DEV-01、AG-03、DSH-03/04 历史按固定提交范围保留，无需重写。新改动即使基于旧分支也要补记录。机械合并、无文件变化的提交不重复记账。手工解冲突和集成结果记录在配套变更中。
- 自动检查无法验证文字真实性、覆盖未提交文件或证明工具读过文档。另一位开发者按差异核对专题文档、行为和测试。缺记录、内容与差异不符或含私有数据，退回修正。仓库管理员单独管理必需检查与分支保护。
- 如需撤销本机安装，用 `git rev-parse --path-format=absolute --git-path hooks` 定位。仅在确认 pre-commit 为本工具的原始启动器、xkh-handoff.mjs 为本工具副本且无人依赖后，备份并移走这两个文件。不要清理整个 hooks 目录。
