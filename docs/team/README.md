# 习课会团队任务板

首次接手读[逐次交接规则](HANDOFF.md)与[本任务的记录](handoffs/)，同时核对远端开发基线、任务 PR 和当前工作树。表内是阶段快照，实际验收以复核结论为准。

**2026-12-29 进入开发。** 以 [DEV-01 实施单](DEV-01.md) 和下表为准。技术取舍见[第三轮决策单](ROUND-03.md)。此前报告只有复现和设计，没有替代代码验收。

[正式站](https://xikehui.net/) · [本地启动](../../README.md) · [产品范围](../范围.md) · [协作规则](../../CONTRIBUTING.md) · [最近交接](CHANGES.md) · [文档索引](../README.md)

## 本轮要解决的问题

| 任务 | 当前进度 | 接手动作 |
| --- | --- | --- |
| [BE-01 #6](https://github.com/LazyPuppyMu/xikehui/issues/6) | Codex 已完成本地接口及合成联调，待复核 | 使用[契约](BE-01.md)和共享样例，未部署 |
| [AG-02 #7](https://github.com/LazyPuppyMu/xikehui/issues/7) / [AG-03 #13](https://github.com/LazyPuppyMu/xikehui/issues/13) | [#11](https://github.com/LazyPuppyMu/xikehui/pull/11) 已交回，待集成验收 | 核对最新提交及补测，合入后通知 FE-01A 复用访问判断 |
| [FE-01A #8](https://github.com/LazyPuppyMu/xikehui/issues/8) | 允许并行 | 队友先做搜索核心与测试，AG-02 合入联调并同步后改共享页面 |
| [DSH-03 #9](https://github.com/LazyPuppyMu/xikehui/issues/9) / [DSH-04 #14](https://github.com/LazyPuppyMu/xikehui/issues/14) | [#12](https://github.com/LazyPuppyMu/xikehui/pull/12) 待审核，后续按 #14 核对匿名汇总 | 只做本地演练与准备，未核账不调用付费接口 |
| FE-01B / OPS-01 | 暂缓 | 分页等待测量，生产变更等待维护窗口与批准 |

## 已完成的设计与前置审查

首轮的「只出文档」阶段已结束。历史证据保留在 [FE-01 复现](results/FE-01.md)、[DS-01 初筛](results/DS-01.md)、[DS-02 核对](results/DS-02.md)、[第二轮决定](ROUND-02.md) 和 [第三轮决定](ROUND-03.md)。本期按 [DEV-01](DEV-01.md) 和对应 Issue 实施。首次接手请先核对远端和自己的分支，缺少线上资料时使用合成样例。

## PR 交回模板

- 本次新增的 handoffs 文件及受影响的开发文档路径

- 任务编号、执行人、基线提交号、环境和日期
- 实际复现、预期结果、复现依据
- 本次涉及的文件、未涉及的范围
- 已运行的测试与结果、未测项、已知风险
- 人工投入分钟、机器等待分钟、需要负责人决定的事项

## 当前数据约定

沿用 schemaVersion 1，见 [数据模型](../../src/core/model.ts)。课程按 courseId 关联资料，题目通过 materialId 和页码回指来源。year 是学年起始年，date 是收录日期，hasAnswer 仅表示文件附答案。已有题解不保证完整覆盖原卷。新增字段先在 PR 里说明来源、缺值处理、兼容和测试办法，避免两组同时改模型。
