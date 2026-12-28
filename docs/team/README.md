# 习课会团队任务板

[正式站](https://xikehui.net/) · [本地启动](../../README.md) · [产品范围](../范围.md) · [协作规则](../../CONTRIBUTING.md) · [最近交接](CHANGES.md) · [文档索引](../README.md)

## 本轮要解决的问题

**先读[第二轮决策单](ROUND-02.md)**。以下任务书保留首轮输入与复现依据。遇到阶段顺序差异，按第二轮决策执行。

学生搜「线代B」能找到整卷，点「真题」却可能得到零道题。先把课程、整卷、摘题这三个概念分清，再扩充资料。保留现有前端，不开展重命名、账号新功能、咨询、闲置或付费开发。下表是随 main 合并的基线，实时认领和待合并改动查同号 Issue 和 PR。角色分配是建议，实际认领以 GitHub 为准。

| 任务 | 执行人 | 首轮状态 | 可交付的最小结果 |
| --- | --- | --- | --- |
| [FE-01 搜索与整卷](FE-01.md) | 前端 Victoria-learn + Codex | QA-01 首轮复核后已交 [PR #4](https://github.com/LazyPuppyMu/xikehui/pull/4)，[待复核](https://github.com/LazyPuppyMu/xikehui/issues/1)，未开发 | [复现、两种方案与验收用例](results/FE-01.md)，请 QA-01 核对入口与课程匹配 |
| [DS-01 资料初审](DS-01.md) | 资料负责人 + DeepSeek Harness | 初筛通过，[摘要 PR](https://github.com/LazyPuppyMu/xikehui/pull/2) | 不重复跑首轮，保留人工复核项 |
| [QA-01 核对与验收](QA-01.md) | 项目负责人 + 独立复核人 | 资料初筛已复核，前端待交 | 核对分层盲测及搜索回归 |
| [QA-02 账号与冒烟测试](QA-02.md) | 反重力 | 方案 A 获准，完整验收仍阻塞 | 四态与动态文案，保留原断言 |
| [DS-02 资料复核](ROUND-02.md) | DSH + 独立复核人 | 只读试点 | 14 件复核，90 份旁表，不迁库 |
| [OPS-01 线上检查](ROUND-02.md) | 运维与资料负责人 | 待维护窗口与核权 | HTTPS 优先，HSTS 后评估 |

## 第一次接手

1. 有仓库写权限的同学克隆后从最新 main 建任务分支。没有写权限可以从自己的 fork 提交 PR。已有本地修改时先保留，不要强制重置。以下为首次克隆示例。

   ```sh
   git clone https://github.com/LazyPuppyMu/xikehui.git
   cd xikehui
   git switch -c docs/fe-01-search-audit
   npm ci
   npm run dev
   ```

2. 前端同学可直接给 Codex 发送「读 AGENTS.md、团队任务板和 FE-01，以当前仓库复现问题，按 FE-01 交付文档，先不要改业务代码」。资料负责人只给执行模型发送 DS-01 的独立输入段。
3. 先按编号查重并用 Issue 认领，同一任务只开一个主 PR。前端工作交到 `docs/team/results/FE-01.md`，资料工作只提交匿名统计到 `docs/team/results/DS-01.md`。内部证据留在负责人本机。任务作者随 PR 更新本表和交接记录，复核人合并前确认。后续代码任务另开分支。
4. 遇到基础版没有线上材料时使用合成案例或公开页面只读观察，无需生产登录。暂时没有数据不要记作通过。

## PR 交回模板

- 任务编号、执行人、基线提交号、环境和日期
- 实际复现、预期结果、复现依据
- 本次涉及的文件、未涉及的范围
- 已运行的测试与结果、未测项、已知风险
- 人工投入分钟、机器等待分钟、需要负责人决定的事项

## 当前数据约定

沿用 schemaVersion 1，见 [数据模型](../../src/core/model.ts)。课程按 courseId 关联资料，题目通过 materialId 和页码回指来源。year 是学年起始年，date 是收录日期，hasAnswer 仅表示文件附答案。已有题解不保证完整覆盖原卷。新增字段先在 PR 里说明来源、缺值处理、兼容和测试办法，避免两组同时改模型。
