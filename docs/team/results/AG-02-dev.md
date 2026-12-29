# AG-02 开发交付与验证记录（Issue #7）

- **任务编号**：AG-02（GitHub Issue #7）
- **起点基线**：`dev/phase-01` @ `1a86720`
- **开发分支**：`fix/ag-02-auth`（独立工作树开发，未改动 `main`、生产配置或 Cloudflare）
- **日期**：2026-12-29

## 一、实现要点

1. **账号四态集中探测与失败降级（`src/core/context.tsx`）**：
   - 复用 `src/core/authContract.ts` 的 `readAuthConfig(response)`。
   - 通过 `detectTransportMode()` 区分离线（`file:` -> `offline`，零请求）、公网明文 HTTP（`unavailable` + `insecure_transport`，零认证/同步请求）、HTTPS 或隔离回环地址（`checking` -> 探测 `GET /api/auth/config`）。
   - 配置与会话/同步请求均采用 `AbortController` + 4 秒默认超时 + 独立单调代次（`probeSeqRef` / `sessionSeqRef`），在读取响应体后与写状态前二次校验代次，防止超时迟到响应或退出/切换账号后的竞态污染。
   - 会话恢复（`GET /api/auth/me`）与 `capabilities.login` 解耦；游客（`200 { user: null }`）与过期（`401`）均不误判服务故障；`GET /api/sync` 失败不视作云端空白写回，保留本机资料。
2. **修复离线三页冒烟测试失败（`src/pages/SupportAccount.tsx`）**：
   - `offline`、`checking`、`unavailable` 以及对应子能力关闭时，均不渲染 `<form>` 与 `<input type="password">`，并在提交/发码函数入口加状态与能力硬守卫。
   - **未修改 `tests/smoke.mjs` 任何断言**，原离线防意外凭据输入断言恢复全绿。
3. **统一共享动态文案（`src/core/authCopy.ts`、`SupportAccount.tsx`、`SupportDocs.tsx`、`Chrome.tsx`、`Vault.tsx`）**：
   - 新增 `getAuthStateCopy` 与 `getCatalogCounts`，消除跨页文案冲突与硬编码数量（396 / 24 / 207），并诚实反映同步状态与 `offlineStorage` 受限提示。
4. **受限资料统一访问判断（供 FE-01A 复用）**：
   - **函数签名**：
     - 共享纯函数：`resolveCampusAccess(rawUrl: string, ctx: CampusAccessContext, materialId?: string): CampusAccessDecision`（位于 `src/core/authCopy.ts`）
     - 页面消费入口：`useSite().resolveCampusAccess(rawUrl: string, materialId?: string): CampusAccessDecision`（位于 `src/core/context.tsx`）
     - 返回结构：`{ restricted: boolean; allowed: boolean; action: 'open' | 'login' | 'blocked'; href: string; label: string; reason?: string }`
   - **当前调用位置**：
     - `src/pages/Library.tsx`：资料卡右下角访问链接区（仅替换权限分支，未改搜索、筛选、排序或分页）
     - `src/pages/PaperQuestionCard.tsx`：题目底部原卷来源链接区（仅替换来源链接渲染分支）
   - FE-01A 同步后直接调用 `useSite().resolveCampusAccess(url, materialId)` 即可，无需重复判断协议、登录态或权限字段。

## 二、变动文件清单

- 新增：`src/core/authCopy.ts`
- 新增：`tests/auth-flow.mjs`
- 新增：`docs/team/results/AG-02-dev.md`
- 修改：`src/core/context.tsx`
- 修改：`src/pages/SupportAccount.tsx`
- 修改：`src/pages/SupportDocs.tsx`
- 修改：`src/shell/Chrome.tsx`
- 修改：`src/pages/Vault.tsx`
- 修改：`src/pages/Library.tsx`（仅受限链接访问判断）
- 修改：`src/pages/PaperQuestionCard.tsx`（仅原卷来源访问判断）
- 修改：`package.json`（新增 `test:auth` 并纳入 `verify`）
- 修改：`docs/team/CHANGES.md`

## 三、实测验证结果（2026-12-29，Node `v24.20.0`，Windows）

| 命令 | 结果 | 摘要 |
| --- | --- | --- |
| `npm run check` | 通过 | `tsc --noEmit` 0 错误 |
| `npm test` | 通过 | 20/20 单元测试通过（含 `auth-contract.test.mjs` 6 项 + 核心与动效 14 项） |
| `npm run build:base` | 通过 | 基础目录校验通过，生成 `dist-base/`（12 课 / 24 资料 / 36 题 / 16 网课） |
| `npm run smoke` | 通过 | 原断言未放宽，189 次布局检查、27 页面 × 7 视口全过 |
| `npm run test:auth` | 通过 | `tests/auth-flow.mjs` T-01 至 T-15 全项通过（仅合成数据与隔离拦截） |
| `npm run flows` | 通过 | 8 组交互流程全部通过 |
| `npm run edges` | 通过 | 27 独立链接与 12 档宽度防溢出检查通过 |
| `npm run test:catalog` | 通过 | 独立内存构建校验通过 |
| `npm run test:motion` | 通过 | 9 组动效与五步导览检查通过 |
| `npm run verify` | 通过 | 完整验证链 EXIT 0 |

## 四、未测项

- 未连接真实生产账号、未发送真实邮箱验证码、未执行真实云端同步读写。
- 未在手机真机及微信/QQ 内置浏览器实测。
- 正式站后端仍需按 `BE-01.md` 灰度上线 v1 配置接口后，方可发布接入本读取器的前端。
