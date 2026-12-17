# AgentLens · 方案 v2

> 定位不变：**The Activity Monitor for AI Agents** —— 零侵入发现本机 Agent，读取它们已有的本地日志，统一成事件，回答"这台机器上的 Agent 到底干了什么、花了多少、花在哪"。
>
> 本文档取代 `plan.md`（v1 原始思路，已删除）作为实施依据。
>

---


## 1. 产品边界（第一性原理）

```
Observe what already happened.   ← 我们做这个
Instrument what is about to happen.  ← Langfuse / Phoenix 做这个
```

### 明确不做（MVP 及之后相当一段时间）

| 不做 | 原因 |
|---|---|
| Evaluation / Dataset / Prompt 管理 | 属于 Langfuse 领域，且需要 SDK 埋点，违背零侵入前提 |
| 要求用户安装 SDK / 配置上报 Key | 直接摧毁"一条命令启动"的体验 |
| Replay（录像式回放） | 依赖内容层全量留存 + 时序还原，成本高、验证晚 |
| Team / Cloud / 多机同步 | Schema 未冻结前做分布式是负债 |
| GPU / 电力 / 碳排放成本 | 数据源不可得，属于叙事而非功能 |
| Adapter 作为 npm 插件市场分发 | 等 Adapter 数量 > 5 且 Schema 冻结后再设计边界 |
| PostgreSQL / ClickHouse / Redis / OTel Collector | 单机 SQLite 足够，过早引入运维复杂度 |

### 差异化主张（实测修正后，必须守住）

> ⚠️ **v2 初稿这里写错了。** 原文称"ccusage 是 per-tool、我们是 cross-tool"。实测 `ccusage@20.0.23` 反驳了它：顶层 `ccusage daily` 已跨 **18 个 Agent CLI** 聚合，且 `claude daily -i` 已有 per-project 成本报表。证据见 `docs/research/claude-code.md` §六。

因此主张收缩为三条，且**整个产品的重心压在这三条上**：

1. **Session / Timeline**：一次会话里到底发生了什么。ccusage 完全没有会话粒度，只有日报数字。
2. **Capability 维度**：哪个 skill / MCP / **hook** / 子 Agent 消耗了什么。ccusage 完全没有能力维度（实测本机 10,878 次 hook 触发、981 次 MCP 调用，在它的世界里不存在）。
3. **规范化实体**：跨 Agent 归到同一 canonical project（含 worktree 合并）、**宿主拆分（desktop vs cli）**、subagent 成本归属。ccusage 在这三点上都是错的或空的——实测它把 96.8% 的 Claude Desktop 用量记在 Claude Code 名下，且每个 worktree 单列为一个项目。

> **Token/Cost 日报是 ccusage 的强势区，不是我们的卖点。** 但必须做（否则无法自证采集正确），并且要把"与 ccusage 同窗口对账零偏差"变成 CI 上的正确性证据 —— 我们已经用实测拿到这个结果（`docs/research/claude-code.md` §五）。

---

## 1.5 实测带来的三处结构性变更（优先读）

`docs/research/claude-code.md` 的结论，三条都影响正确性而非体验：

1. **聚合口径必须是"按请求去重"**。一次 API 响应会按 content block 拆成多条记录并重复携带同一份 usage（实测逐条求和使 token **虚高 1.87×**）。`request_id` 因此成为 `events` 的一等列，去重规则下沉到 `event-model`，不允许各 Adapter 自行处理。
2. **`entrypoint` 是身份维度，不是 metadata**。Claude Desktop 的 local agent mode 与 CLI 共用同一套日志格式（实测 94.6% 的记录来自 Desktop）。不拆分的话"我今天用 Claude Code 花了多少"必然给出离谱答案。
3. **能力枚举漏了 hook**。hook 是本机数量最大的能力类别（远超 skill 调用），且自带 `durationMs` / `exitCode` —— 这正是 v1 想要的 "Tool overhead" 的唯一数据源。

另外两条降级/升级：
- v2 §4.4 假设的「Claude Code 剥离 usage」**不成立**（100% 保留至 >30 天），"字符数降级估算"从主设计降为兜底。
- 真正的历史缺口来自**上游文件保留策略**（本机 32 个项目目录中 6 个的 JSONL 已被清空）。所以"扫到了全部历史"这个前提不成立，UI 必须明示覆盖度。

**竞品边界修正（对账时的意外发现）。** `ccusage@20.0.23` 已跨 18 个 Agent CLI 聚合、且有 Agent 内的 per-project 成本报表。所以"跨 Agent 统计"和"Project 视图"都不再是独占卖点 —— §1 的主张已据此收缩，重心转到 Session/Capability/规范化实体三件事上。详见 `docs/research/claude-code.md` §六。

**对账结果（已完成）**：口径 B（按 `requestId` 分组取 max）与 ccusage 在同窗口 **四个字段偏差均为 0.0%**，逐日 15 天全部 1.00x。naive 逐条求和为 **+80.2%**。分组键必须用 `requestId` 而非 `message.id`，且必须取 max 而非首块（`output_tokens` 是累积值）。证据：`docs/research/reconcile-result.txt`。
---

## 2. 核心数据关系

```
Machine
 └── Agent (claude-code / codex / qoder / opencode / workbuddy / ...)
      └── Host (实测必要：claude-code CLI 与 claude-desktop local-agent-mode 共用一套日志)
           └── Source (一个日志文件 / 一个 SQLite 表)
                └── Session
                     ├── Project (由 canonical repo root 归组，跨 Agent/宿主共享)
                     ├── Model / Provider
                     └── Generation (request_id 去重单位) ── Event
                            ├── Metric（指标：token、时长、状态）  ← 统计只扫这层
                            └── Payload（内容：消息体、工具输入输出）← 可选留存
                                  Event.capability → {type, name}   ← tool|skill|mcp|plugin|connector|command|subagent|hook
```

**关键：Project 不属于 Agent，Project 是跨 Agent 的一等公民。** 这是 v1 结构图里被埋没、但产品价值最高的一点。

---

## 3. 事件模型（v2 最重要的一处修正）

v1 把 token、cost 和消息内容暗示放在同一张 `events` 表。这会让统计查询扫过几十 GB 文本，也让"不想存内容"的用户无路可走。v2 强制分层：

### 3.1 指标层 `events`（永远采集）

分析型表，**刻意不做范式化**，允许 JSON metadata。


指标层的列、索引与约束以 `packages/storage/src/migrations/` 与 `packages/event-model/src/types.ts` 为准；本节只记**为什么**是这样，不重复列定义。




> **聚合不变量（实测，最高优先级）**：token 折叠永远在 **request 一层** 完成，**绝不允许对 events 直接 `SUM`**。Claude/Qoder 一次响应拆多 block 并重复携带同一份 usage，必须按 `request_id` 取 `MAX`；而折叠口径是 **Adapter 声明的（§18 row 2）**：`request_max` 只对 Claude/Qoder 是对的，Codex 的正确口径是逐次调用的 `last_call_sum`（对累积字段求和会虚高约 1,971×）。`generation.end` 每请求只应有一条承载 usage 的行（Adapter 去重），但查询层仍必须按声明的口径兜底，防止某个 Adapter 漏做去重时数字静默翻倍。§7 查询器与 `apps/cli/test/reconcile-ccusage.test.ts` 的对账回归都要覆盖这条。

### 3.2 内容层 `payloads`（可关、可 TTL）

内容层的列以 `packages/storage/src/migrations/` 为准。


- 单条上限默认 32 KB；表级默认保留 30 天；`--no-content` 全局关闭。
- **Timeline 与 Replay 属于内容层；usage / cost / capability 全部只依赖指标层。** 因此关闭内容层后，Token、Cost、Agent、Project、Capability 统计完全不受影响。

### 3.3 事件类型（冻结为枚举，扩展走 subtype）

事件类型枚举以 `packages/event-model/src/types.ts` 的 `EventType` 为准（冻结，扩展走 `subtype`）。


两条实测强制的区分：

- **`message.user` ≠ 所有 user 记录。** Claude Code 的 11,861 条 user 记录里 **93.2%（11,058）是 `tool_result`**，真实用户输入只有 559 条（`distinct promptId` = 559）。只有纯文本/带图片的才是 `message.user`，`tool_result` 必须映射为 `tool.result`。否则 Session 页的"用户轮次"和 Timeline 会虚高约 18 倍。
- **`context.compact` 有真实数据源**：`system/compact_boundary`（本机 16 条）。同族的 `system/api_error`(63)、`system/turn_duration`(46)、`system/stop_hook_summary`(425) 分别映射到 `error` / `duration_ms` / `hook.fire`。

`skill.invoke` 的识别尤其关键：实测 skill 激活有 4 条互不重叠的路径（`Skill` 工具仅 15 次，而 `invoked_skills` attachment、`isMeta` 注入、`<command-name>` 各自独立贡献），只数工具调用会低估到几乎为零。详见 `docs/research/claude-code.md` §2.4。

### 3.4 OTel 对齐

字段语义尽量对齐 OTel GenAI 语义约定（`gen_ai.provider.name` / `gen_ai.request.model` / `gen_ai.usage.input_tokens` …），映射表写在 `packages/event-model/src/otel-map.ts`。目的不是"支持 OTel"，而是：
1. 给 Schema 命名一个外部一致性依据；
2. 让 §12 的 Langfuse/Phoenix 导出退化为纯映射，而不是第二套模型。

---

## 4. ID、去重与增量（v1 完全缺失，v2 视为地基）

### 4.1 确定性 ID

确定性 ID 的实现见 `packages/event-model/src/ids.ts`（`event.id` 是 fingerprint，`source_id`/`project_id` 是路径哈希，`session_id` 有两级回退）。两条不可省的维度：`host_id`（同一份日志里 Desktop 与 CLI 混写，不拆分会让"用了多少 Claude Code"完全失真）与 `request_id`（token 去重键，缺失率极低但回退链必须存在）。


**`project_id` 的三步归一化（实测：仅靠 git root 会把一个项目炸成 N 个）**

worktree 与外部工具产生的目录形态会让同一个仓库炸成 N 个项目（实测 25 个高频 cwd 中 8 个是 worktree，另有 Orca 形态），所以归一化必须有三步：

```
1. git common-dir 解析：读 .git 的 gitdir: 指针 → 取 --git-common-dir 的父目录作为主仓库根
   （worktree 的 git root 就是 worktree 自身，绝对不能用它）
2. 路径规则兜底：截断 /.claude/worktrees/<x> 及其后的子目录
3. 可配置归并表 ~/.agentlens/projects.toml：前缀/正则 → 规范名
   （处理 Orca 等无法用固定规则识别的外部工具，以及同一仓库多副本 checkout）
```

`cwd` 只存在于消息/attachment 类记录，缺失者全是宿主元数据记录 → **项目归组必须从消息记录取 cwd，不能假设首条记录带 cwd**。

### 4.2 幂等写入

- 全部走 `INSERT OR IGNORE`（event.id 为主键）。
- 重放安全：任意时刻对同一 source 从 offset 0 重扫，DB 结果不变。**这条必须有测试。**
- `sources.last_offset` 只在整批事务提交后推进。解析中途崩溃 → 下次从原 offset 重来。

### 4.3 `sources` 表与增量器

`sources` 的列以 `packages/storage/src/migrations/` 为准。


JSONL 增量：`stat` → 比对 `(inode, size, mtime)` → `size >= last_offset` 则从 `last_offset` 读增量字节 → 按 `\n` 切分 → **只消费完整行，尾部残行不推进 offset**。

SQLite 源（Qoder/OpenCode 可能是）：不能用 offset。改用 `rowid`/`last_insert_rowid` 高水位 + 表名记录在 `sources` 的扩展列。

文件被轮转/截断（`size < last_offset` 或 inode 变了）→ 标记该 source 为 `rotated`，新路径新建 source 行，历史事件保留。

### 4.4 实测修正：精度风险的真正位置

v2 初稿断言「Claude Code 会在会话结束后数分钟剥离 usage 字段，历史 Token 系统性偏低」。**该断言已被实测推翻**，真实风险在别处（样本与脚本见 `docs/research/claude-code.md`）。

| # | 实测结论 | 严重度 |
|---|---|---|
| 1 | usage **100% 保留**（含 >30 天文件），冷扫描与 watch 等价 | — |
| 2 | 一次 API 响应按 content block 拆多条记录并**重复携带同一 usage** → 逐条求和 **虚高 1.87×** | 🔴 致命 |
| 3 | **`94.6%` 记录来自 Claude Desktop**，与 CLI 共用日志格式 | 🔴 致命 |
| 4 | 真实历史缺口来自**上游文件保留**：本机 6/32 项目目录 JSONL 已被清空 | 🟠 高 |
| 5 | 日志**无任何成本字段**（`costUSD` 出现 0 次） | 🟠 高 |
| 6 | `model = '<synthetic>'` 占位记录（每文件约 1 条、四个 token 字段全 0） | 🟡 中 |
| 7 | 归组陷阱：子目录 cwd、worktree cwd、Orca 外部 worktree | 🟠 高 |
| 8 | subagent 入口工具名是 **`Agent`**（非 `Task`），侧链带独立 requestId/usage，但**无 agentId↔tool_use.id 外键** | 🟡 中 |
| 9 | 跨 2.1.x 记录类型已明显漂移（19 种类型，噪声占 24.6%） | 🟠 高 |

对策都落在代码与测试里：`request_id` 入表 + §3.1 聚合不变量 + `apps/cli/test/reconcile-ccusage.test.ts` 的对账回归；`host_id` 身份维度；覆盖度入 `doctor`；`projects.toml` 归并表；`unknown` 兜底 + fixtures。逐条的原始测量见 `docs/research/claude-code.md`。

> 方法论上得到的最重要教训：**"数字悄悄错"的主要来源不是采不到，而是聚合口径。** 第 2 项若未实测发现，第一版上线即会被用户拿 ccusage 对出 87% 的偏差，且方向是虚高——这是最能直接摧毁信任的一种错误。因此 §15 M1 的硬性验收「同一时间区间与 ccusage 对账」**已于 2026-09-21 通过**（四字段 0.0% 偏差，见 §1.5 与 `docs/research/claude-code.md` §五），并已升格为 M3 的 CI 回归项。

---

## 5. Adapter 契约

### 5.1 接口

接口见 `packages/event-model/src/adapter.ts`（`AgentAdapter`）。


`detect()` 返回 Agent 版本号，供 §5.3 判断"是否遇到了没见过的版本"。

### 5.2 三条硬规则

1. **不静默失败。** `normalize` 要么产出事件，要么产出 `ParseFailure{ reason, raw_line, offset }`；后者写入 `parse_errors` 表并计入 `doctor`。数字悄悄变小是最致命的信任崩塌。
2. **Adapter 不写 DB、不查 DB、不猜价格。** 纯函数式转换，全部可单测。落库、去重、计价只在 core。
3. **Adapter 不修改源文件。** 只读打开；SQLite 源以 `mode=ro` 打开（v1 里"Qoder database locked"就是这个问题的预告）。

### 5.3 格式漂移防护

- `sources.parser_version` 与 Adapter 当前 `parserVersion` 不一致 → 重新全量扫该 source（依赖 §4.2 幂等）。
- 未知 Agent 版本 / 未知 `type` 值 → 不抛异常，落成 `type='unknown'` + 原始 JSON 进 metadata，并在 `doctor` 报告里列出行数。
- **记录类型白名单**：实测 Claude Code 单版本就有 19 种记录类型，其中 13 种是宿主元数据（合计占 24.6%）。Adapter 用显式白名单分派，未列入者进 `unknown` 而非报错。`pr-link`、`custom-title`/`ai-title`、`mode` 有产品价值（会话标题、PR 关联、模式轨迹），应作为 `subtype` 保留而非丢弃。清单见 `docs/research/claude-code.md`。
- 每个 Adapter 维护 `fixtures/` 目录：真实脱敏样本 → 期望事件快照。CI 跑快照回归。这是唯一能低成本对抗上游改格式的手段。**fixtures 必须跨版本采集**（本机日志已横跨 2.1.149→2.1.275，工具名 `Task`→`Agent` 之类的改名就是漂移证据）。

### 5.4 目录结构


目录结构就是仓库本身（`apps/`、`packages/`、`adapters/`、`docs/`），不另抄一份；下面的依赖方向才是它的约束。


依赖方向严格单向：`adapters → event-model`，`core → event-model`，`cli/web → query → storage`。Adapter 之间不得互相引用。**这条现在有测试**：`packages/event-model/test/dependency-arrows.test.ts` 从文件系统枚举包（新增第 8 个 Adapter 自动纳入），只读 `src/`（测试允许直接建库），逐条断言：event-model 不 import 任何内部包、Adapter 之间零引用、Adapter 是叶子（只能用 event-model 与 collector）、core 不得反向 import Adapter、storage/pricing 不依赖其上层、query 不依赖 server/cli/web。故意植入的违规会被抓住（实测报 `adapter-pi → adapter-codex`、`storage → query`）。

---

## 6. 存储与 SQLite

- 单文件：`~/.agentlens/agentlens.db`，WAL 模式，`PRAGMA foreign_keys=ON`。
- 迁移：编号 SQL 文件 + `schema_migrations` 表；启动时自动迁移，且**迁移前自动备份 DB**。
- 不做过度范式化：metadata 用 JSON 列；SQLite 3.38+ 的 `json_extract` 足够查询。
- 保留策略：`payloads` 按 TTL 清理；`events` 默认永久；提供 `agentlens prune --older-than 90d`。
- 容量实测校准见 `docs/research/claude-code.md`：**内容层才是体积来源**（实测日志内含完整文件内容与 system prompt），指标层不需要任何归档设计。
- 结论：指标层不需要任何归档设计；`payloads` 的 TTL + 默认关闭（`--no-content`）+ 单条截断是**唯一必要的**容量控制。10 万事件/天量级下 SQLite 无压力。

---

## 7. 聚合模型：一个立方体，而不是一堆报表

统计层不要为每个页面写一条 SQL，而是实现一个受约束的分组查询器：

查询 API 的形状见 `packages/query/src/spec.ts`（`METRICS` / `DIMS` 是封闭白名单）。


维度集合见 `packages/query/src/spec.ts` 的 `DIMS`（`host` 与 `hook` 为 §1.5 实测后新增）。


`host` 与 `hook` 为 §1.5 实测后新增。所有 token/cost 度量内部一律走 `MAX(...) GROUP BY request_id` 再汇总（§3.1 聚合不变量），调用方不需要也不能自己决定去重方式。

CLI 与 Web 共用这一个查询器——这是"任意切分"能力的全部成本所在，也是 v1 第六节真正的落地形式。**CLI 的每个子命令都必须是它的一层薄壳**，否则两端数字会漂。

---

## 8. Cost Engine

```
usage (tokens, 分层)  →  PricingTable.lookup(model, occurred_at)  →  CostBreakdown
```

- `models` 表存 `(provider, model, tier)` + 分价：input / output / cacheRead / cacheWrite / reasoning，**价格带生效日期区间**（模型会改价，历史成本必须可复现）。
- 价格数据来源：**不手工维护**。上游取 `litellm` 的 `model_prices_and_context_window.json`，构建时生成快照进包，运行时可 `agentlens pricing update` 刷新，用户可用 `pricing override` 覆写。
- **兜底源：OpenRouter `GET /api/v1/models`**（免鉴权，实测 444 个模型）。`agl pricing update --source openrouter` 把它写成同目录的第二个快照文件 `price-snapshot-openrouter.json`，`loadMergedPricing` 只用它补主快照**没有价**的模型（`PricingTable.withGapFill` 按模型名判定，所以它既不会改写 litellm 的数字，也不会让「只按模型名匹配」那条分支变成「多 provider → 无价」）。它**永远排在 litellm 之下**：OR 顶层 `pricing` 是某条转售路由的报价（同一模型 `/endpoints` 里有 3 档价），而本节的"等价 API 价值"要的是厂商列表价——实测两边都有价的 20 个模型里 4 个不一致，最大 2 倍。必须过滤的行：`:batch`(67) 与 `:free`(21，0 价) 会被 `normalizeModelName` 折到基名上，`~*-latest`(18) 是滚动别名；不收进来就会让半价或 $0 赢得查询，正是本节禁止的那种错。**Models 页要说出每一行的钱是谁给的**：`/api/models` 的 `priceSource` 与缺口判定出自同一次解析（`modelPrices` → `gappedModels`/`isGapped`，surface 不得自己重写 `.buckets.length`），UI 把不是厂商列表价的行标成 `via OpenRouter` 或 `pinned` —— 同一列里混着两种权威性的数字而不加标记，就等于让转售路由价冒充列表价。
- **三种计费口径**（v1 完全没讨论，但这是真实场景的主要成本构成）：

| 模式 | 成本计算 | 说明 |
|---|---|---|
| `api` | tokens × price | 默认 |
| `subscription` | 显示 $0，另算"等价 API 价值" | Claude Pro / ChatGPT Plus：真实现金流是固定月费 |
| `local` | tokens 有价、cost 恒为 $0 | Ollama / LM Studio / vLLM |

UI 必须同时呈现"实际花费"和"等价 API 价值"，并让用户在设置里按 Agent 声明计费模式。**否则重度订阅用户看到的数字毫无意义，而这正是我们的主力用户画像。**

- 缺价模型 → `cost = NULL` + `pricing_gap` 记录，`doctor` 报告；**绝不当成 $0**（$0 会被误读为"本地模型"）。
- 实测依据：Claude Code 日志**不含任何成本字段**（带 usage 的记录里 `costUSD` 出现 0 次），所以成本 100% 依赖本地价格表；**模型名会持续新增**，价格表未覆盖是常态而非异常，`doctor` 的 pricing gap 一栏必须显眼。
- 兜底源实测（2026-09-23）：拿本机真实 store 里 token 量最大的模型标识 + 真实 token 量造库、打真实 OpenRouter 接口 —— litellm 无价的模型从 `n/a` 变成有价，litellm 已定价的行数字**一字未变**，两边都无价的仍是无价（兜底不编造）。脚本 `docs/research/probe-opencode.mjs`。
- 兜底源**已知不覆盖**的两件事（不是 OpenRouter 的缺陷，是我们的 `Usage` 表达不了）：Anthropic 的 1 小时缓存写按 1.6 倍单独计价（OR 有 `input_cache_write_1h`，我们只有一个 cacheWrite 桶；`reconcile-ccusage` 里对账残留的 $47.94 正是这一项），以及长上下文档位（OR 的 `overrides[].min_prompt_tokens>=200k`，`PriceEntry.tier` 目前只是字段、`computeCost` 不看它）。

---

## 9. CLI

Unix-like，默认可疑地少：`agentlens` 裸命令 = 扫描 + 起服务 + 开浏览器（开浏览器只在 tty 前，管道与 CI 里不开 —— 见 §19 的 `--port` 一条）。


命令面以 `agl --help` 为准（`apps/cli/src/index.ts` 的 `dispatch`），README 列了常用子命令。


`usage` 的 `--by` 直接映射 §7 的 dims，所以任何维度组合都免费获得，不需要为新维度加子命令。

`projects` 的输出形状（项目名 + 参与 Agent + 会话数 + token + 成本）见 `apps/cli/test/project-labels.test.ts` 与 Web 的 Projects 页。

`harness` 按 agent 汇总性能与可靠性：轮次、会话时长、轮间隔与工具耗时的 p50/p95、token/轮、工具错误率、重试、429/超时、中断、结束状态、模型切换、上下文压缩、hook 失败；`--agent/--since/--until/--db` 与其他命令一致。它只报告窗口内有证据的信号：没有记录时在 Coverage 列点名并显示为 `n/a`；没有记录不等于适配器不支持。实现只有一份（`packages/query/src/harness.ts`），CLI 与 `/api/harness` 共用。

Harness 的指标是日志观测值，不是跨 Agent 性能排行榜：
- 结束分类（同一窗口内）优先级：显式中断标记或 error 状态的 `session.end` → 异常；否则 ok 状态的 `session.end` → 正常；其余 → 未知。三类互斥且有分类证据时合计等于会话数；没有任何结束或中断证据时三项均为 `n/a`。中断数只统计显式中断标记，不把一般结束错误当作中断。Codex 的 `turn_aborted`、Pi assistant 的 `aborted` 标记可能只是曾经中断的一轮，而 OpenCode/ZCode 的 `session.end` 来自归档时间；未知不代表正在运行，已归档不代表任务成功。
- 工具错误率以已完成的 `tool.result`/`tool.end` 工具结果为样本，排除 `tool.start` 与 unknown 状态；耗时仅统计带 duration 的结果。不同适配器的结果、状态、延迟和日志完备程度仍然不同。
- API 中 `turns` 保留为 `message.assistant` 事件计数（界面 Asst），并非可比较的用户轮次：Claude Code/Qoder 的有 usage 回复常映射为 `generation.end`，Pi/WorkBuddy 可单独记录 reasoning，Codex 也可记录 agent_message，OpenCode/ZCode 写 assistant rollup。token 分子按 §18 折叠，无 usage 为 `n/a`。会话跨度是窗口内事件首尾时间差，不是模型服务耗时。重试、429/超时、压缩、hook、模型标记也受记录方式影响。


---

## 10. Web UI

不是"Observability Platform"，是 **Agent Activity Center**。左侧导航：

页面清单见 `apps/web/src/pages/`；定位是 **Agent Activity Center**，不是 Observability Platform。

Harness 页（`/api/harness`）与 `agl harness` 是同一份报告：性能与可靠性两张表，Coverage 列说明哪些信号在该适配器的日志里不可得。


页面优先级（= 实施顺序，按 §1 收缩后的主张重排：Session 与 Capability 才是差异，Agent 页最简）：

1. **Overview**：Tokens / Cost / Sessions / Events 四张卡 + 时间趋势 + Agent 与 Project 双饼图。顶部两条常驻横幅（实测必要）：宿主拆分（`claude-desktop` vs `cli`）与**历史覆盖度**（有目录但无会话文件的项目数）。
2. **Session 详情**：瀑布式 Timeline（消息 / 工具 / skill / mcp / hook / 子 Agent / compact），节点展开 input/output/tokens/duration/raw event。← 差异化第一位，也是"Wow"来源；内容层关闭时降级为指标时间线
3. **Capability 页**：横向对比"哪个 skill / MCP / **hook** / 子 Agent 被谁用得多、耗时多少、失败几次"。ccusage 完全没有这一层。
4. **Project 详情**：跨 Agent 归组（含 worktree 合并）、模型分布、能力分布、近期 sessions。
5. **Agent 详情**：sessions/tokens/cost/tool/skill/mcp 计数 + 下钻。做到能用即可。

技术：Vite + Svelte 5 + Tailwind + Recharts（依赖见 `apps/web/package.json`）。数据走 REST（§7 查询器）+ SSE 推送增量。

---

## 11. doctor（第一版必须有）

信任类工具的成败在于"用户是否相信你的数字"，`doctor` 就是这份信任的出口：

doctor 的几组输出，缺哪组都不许藏：

- **Agents**：每个宿主一行（版本、数据根、文件数/体积）；读不动的源写明原因（占用 / WAL 副作用），不静默跳过。
- **Parsing**：事件数、`parse_errors` 占比、unknown 类型及其行数（§5.3：光有总数看不出是哪种格式漂了）。
- **Usage quality**：reported/missing 比例，以及 `request_id` 去重前后差多少（naive 求和会虚高多少）。
- **Coverage**：有项目目录但没有会话文件的上游保留缺口。
- **Capabilities**：装了几个、用了几（skill/MCP/hook），测不出来的那一态印 `?`/`−` 而不是 0。
- **Pricing**：有价模型数、缺价模型数（缺价显示 n/a，绝不当 $0）。

CLI 与 Web 两端必须给同一份数字（`apps/cli/test/doctor-agreement.test.ts`）。

---

## 12. 与 Langfuse / Phoenix 的关系

```
Adapters → Unified Events → SQLite → CLI/Web
                         └→ Export (OTel / JSONL / Langfuse ingest)
```

我们负责"采集 + 统一"，高级分析与企业可观测交给它们。导出实现为 §3.4 的 OTel 映射之上的一个薄 writer，不另建模型。**这也是 Event Schema 必须尽早冻结的技术原因：导出的对外契约一旦发布就不能再改。**

---

## 13. 技术选型

v1 通篇未写，v2 先定，因为它是 M0 的前提。

| 层 | 实际选择 | 理由 |
|---|---|---|
| 语言 | TypeScript / Node 22+ | Adapter 迭代速度是产品增长瓶颈；前后端同构 |
| 包管理 | pnpm workspace | 对应 §5.4 的 monorepo |
| CLI | 手写参数解析（`apps/cli/src/args.ts`） | 子命令少、无嵌套、无插件机制；再叠一层 commander 的抽象只会盖住 `--by`/`--since` 这类自定义语义 |
| 存储 | `node:sqlite`（Node 22+ 内置） | 零原生依赖；不保留 better-sqlite3 回退路径 —— 回退要求双套 prepared-statement 代码，等于放弃"零原生依赖"这个理由本身 |
| 增量/监听 | `node:fs.watch` + 每轮重新 discover | 只需要"目录里出现新文件"这一件事，而 §4.3 的 `skip/append/rotated` 判定本就幂等，靠轮询也能收敛 |
| Server | Hono + 静态 SPA 托管 | 启动即开 localhost |
| 实时 | SSE | 比 WebSocket 简单，单向够用 |
| Web | Vite + Svelte 5 + Tailwind + Recharts | 第一版图表不需要更重 |
| 测试 | vitest + fixtures 快照 | §5.3 的核心防线 |
| 分发 | 暂未做单文件分发（仍以 pnpm workspace + `node` 直跑 TS） | §15 把单二进制放在 M7 |

**长期演进判断**：Rust 在分发（单二进制）与内存上更优，但会拖慢 Adapter 数量爬坡。路径是：TS 跑通 → Schema 冻结 → 若热路径（大文件扫描）确实成为瓶颈，只重写 `collector` 为原生模块，`event-model` 与 Adapter 契约保持不变。

---

## 14. 目标体验

```bash
$ npx agentlens

AgentLens

Scanning local agents...
✓ claude-code ✓ codex ✓ qoder ✓ opencode

92 sessions · 2.70B tokens · 按去重口径 · $— est. cost（缺价模型 n/a）
12,821 tool calls · 10,878 hook fires · 981 MCP calls · 9 skill invocations

数字量级取自本机实测（§4.4），刻意不用"漂亮的整数"：cache_read 占绝对主导，
skill 计数远比 v1 预期的 1,923 小，而 hook 才是被用最多的能力。


Dashboard → http://localhost:7317
```


---

## 15. 里程碑

每阶段都有**明确的证伪目标**，不是"做完一堆功能"。

**状态：M0–M6 全部完成**（2026-09-21 → 2026-10-11）。每个阶段的产出、验收结论与当时的实测记录见 git 历史与 `docs/research/`，不再在这里抄一遍。

### M7 及以后
Replay · 告警（"agentx 今日成本 +240%"）· 效率分析（按 skill/phase 归因）· 单二进制分发 · Team。

导出（§12，OTel/CSV/jsonl + OTLP push）**已提前交付**，不在 M7 列表里：它是 M4 那轮补 §14 口径时顺手把欺扬的最后一条腿补齐的（导出走 `SELECT * FROM events` 而 `events` 只有 `model_rowid` ⇒ 每行 provider/model 全空，见 §19）。

---

## 16. 风险登记

| 风险 | 影响 | 现在由什么挡住 |
|---|---|---|
| **聚合口径错误（多 block 重复 usage）** | 数字虚高（实测 30 天窗口 +80.2%，全量 +87%），方向是"多算钱" | `request_id` 去重入 Schema + 查询层按 request 折叠 + `apps/cli/test/reconcile-ccusage.test.ts` 的对账回归 |
| **宿主混淆（Desktop 与 CLI 共用日志）** | 最基础的问题都答错 | `host_id` 一等维度（§18 row 6），默认分栏 |
| 上游日志格式漂移 | 数字悄悄变小/变大，信任崩塌 | `schema_version` + 类型白名单 + 跨版本 fixtures + 不静默失败 + `doctor` 报 unknown 行数 |
| 上游文件保留导致历史缺失 | 首扫结果被误认为"全貌" | 覆盖度入 `doctor`；UI 明示不完整；`history.jsonl` 补救会话存在性 |
| 价格表未覆盖新模型 | 成本显示 n/a | 快照 + update + override + `doctor` 显式 gap（禁止当 $0） |
| worktree / 外部工具目录使项目分裂 | Project 视图（差异化卖点）失效 | §4.1 三步归一化 + `projects.toml` 归并表 |
| subagent 父链接无外键 | Timeline 树形结构出错 | 内容通道求证 + 外键优先 + 允许归属未知 + `doctor` 报告未决 |
| 内容层撑爆磁盘 | 上百 GB DB | payloads TTL + 单条截断 + `--no-content`；`prompt_snapshot`/`file` 类默认不存 |
| SQLite 源被占用（WAL 副作用） | 采不到数据 | `mode=ro` + 快照副本通道 + 逐源 `status='error'` 与 `doctor` 打印 |
| **竞品边界误判** | 差异化主张落空，变成"另一个 token 报表" | §1 主张已收缩到 Session/Capability/规范化实体；开工前重跑 `ccusage --help` 与 `ccusage daily` 复核，每季一次 |
| 单靠 Token/Cost 打不过 ccusage | 产品没有存在理由 | 不做卖点；改为对账 CI 锚点，把力气放在它没有的层 |
| Adapter 迭代被分发绑死 | 每次改动都要发版 | npm 分发优先，单二进制推迟到 Schema 冻结后 |
| 隐私顾虑（读全部本地日志） | 无法推广到团队 | 全本地、无遥测、`--no-content`、`prune`；实测确认日志含完整文件内容与 system prompt，**内容层默认关闭是必要而非可选** |

---

## 18. 实测第二轮（2026-09-21，Codex / Qoder / OpenCode / WorkBuddy）

证据：`docs/research/codex.md`、`qoder-opencode.md`、`workbuddy.md`，脚本 `probe-codex{,-2}.mjs`、`probe-qoder.mjs`、`probe-opencode.mjs`、`probe-capabilities.mjs`、`reconcile-codex-ccusage.mjs`。样本量：Codex 379 文件 / 221,416 记录 / 571 MB；Qoder 4,845 文件 / 14,742 记录 / 38 session；OpenCode SQLite 22 表（session 10 / message 531 / part 2,242）；WorkBuddy SQLite 10 表。

这一轮**证伪了 §3/§4/§8 的四条假设**，M2 的"逼 Schema 改第二轮"因此提前。结论按严重度：

| # | 实测结论 | 对方案的影响 |
|---|---|---|
| 1 | 🔴 **§8「日志里没有成本字段」只对 Claude 家族成立**。OpenCode 原生带 `session.cost` 与逐消息/逐 step 成本；WorkBuddy `session_usage` 同样带成本。 | `events` 增列 `cost_reported REAL` + `cost_source TEXT('reported'\|'computed'\|'none')`。查询优先级：reported > computed；两者都无 → NULL，仍不得当 $0。 |
| 2 | 🔴 **`request_id` 去重是 Claude/Qoder 特有形态，不是全局不变量**。Codex 的 usage 有三层粒度（每次调用的 `last`/`usage` + 累积的 `total`/`turn`/`thread`），误用累积字段虚高约 **1,971×**；正确口径是只累加每次调用的 `last_token_usage`，且按 ccusage 对账须**排除 subagent 线程**。 | 去重口径改为**Adapter 声明**：`Adapter.aggregation = { mode: 'request_max' \| 'per_record_sum' \| 'last_call_sum', subagentsIncluded: boolean }`。`'request_max'` 仍是 Claude/Qoder 默认，查询立方体按 agent 分流；MAX-per-request 的兜底保留（漏声明时按最保守口径）。 |
| 3 | 🟠 **§4.1「一个文件一个 session」只对 Claude/Qoder 成立**。Codex 是 file=thread，`session_id` 跨文件（379 个文件里 280 个共享 session，其中 257 个是 subagent 线程）；OpenCode/WorkBuddy 用关系型 session + `parent_id`。 | `events` 增列 `thread_id TEXT`（源内线程/文件粒度）与 `session_id`（产品粒度）双键；`sources.session_id_hint` 保留；subagent 是否计入总量成为显式开关（默认排除，与 ccusage 对齐）。 |
| 4 | 🟠 **cache token 命名有 4 种方言**，且 Codex 的 `input_tokens` **已包含** cached（与 Claude 相反）。 | 方言映射只允许存在于 Adapter 内，`events` 列名冻结；每个 Adapter 必须单测断言"input 是否含 cache"，否则 cost 会双计。 |
| 5 | 🟡 **能力枚举不通用**：`hook.fire` 只有 Claude/Qoder 有（Codex 实测 0 条）；`context.compact`/`subagent`/`mcp.invoke` 概念都在，但源结构各异。 | 枚举保留，但 UI 与 `doctor` 必须按 Agent 声明"该能力是否存在"（`capabilities.supports`），不得默认 hook 列有数。 |
| 6 | 🟡 **`host_id` 推广成功**：Codex 的 `originator` 分布 Desktop 343 / tui / exec / cli_rs，与 Claude 的 `entrypoint` 同构。 | 无需改结构，Adapter 各自提供 `entrypoint→host_id` 归一表。 |
| 7 | 🔴 **只读打开 SQLite 并非绝对安全**：**WorkBuddy 的 `workbuddy.db`（WAL 模式）在 `readOnly:true` 下仍创建了 `-wal`/`-shm`**。 | 规则：Adapter 打开前必须检查 `-wal` 存在性；WAL 模式的第三方库默认**拒绝直开**，改走该 Agent 的快照副本通道，并把"因写入副作用而跳过"记进 `doctor`。这条是硬约束，宁可少采一路也不能碰别人的库。 |



---

## 19. 落地偏差记录（只记仍然生效的东西）

本节只保留**今天仍然生效**的偏差与仍然欠着的账。已经闭环的实施过程在 git 历史里，不再抄一份在这里。

### 13 技术选型的实际落地

见 §13 的表（已按实际实现改写，不再保留"计划 vs 实际"两栏）。

### 18 row 2 的落地比计划更严

计划写的是"`request_max` 是默认，漏声明时按最保守口径兜底"。实际实现里 `AgentAdapter.aggregation` 是**必填字段**，且 `agentlens scan` 在任何一行落库前对已探测到的 Adapter 做契约校验，缺失即报错终止：

- 兜底成 `request_max` 对 Codex 这类累积粒度日志是**放大**而不是保守（误用累积字段虚高约 1,971×），"最保守口径"这个说法在 row 2 自身的数据下不成立；
- 沉默的 Adapter 才是真风险：它照样能跑通、照样出数字，只是全错。让"忘记声明"变成不可编译/不可运行，比写一条兜底规则便宜。

同时 `aggregation_mode` / `subagents_included` 随迁移 `003` 落到 `agents` 表，由 `scan` 在该 Agent 首行写入前持久化，查询立方体读取**入库时**的口径而非运行时 Adapter。这样即使某个 Adapter 后续改了口径或被人删掉，历史行的折叠规则仍然确定。

### 8 Cost Engine 的一处数据修正

`packages/pricing/src/default-snapshot.json` 早期是手写的，实测偏差约 50%（`claude-sonnet-5` 写成 $3/$15，真实 $2/$10），会污染所有成本数字。现在由 `pnpm -F @agentlens/pricing generate:snapshot` 从 litellm 快照生成，并把 `effective_from` 统一置为 epoch：

- 好处是任何历史窗口都有价可查，不会因为日期早于快照首日而整段显示 n/a；
- 代价是**今天的价格被回溯套用**，`--explain` 与 `doctor` 需要把这一点显式说给用户，而不是假装是当期价格。要精确到历史价，用 `agentlens pricing override` 覆盖，不要改生成器。

### 首屏提示的判据（2026-10-11）

**首屏的提示必须对应一个会改变屏上数字的事实。** 曾挂在首屏的"宿主拆分"与"历史覆盖度"两条横幅都已被撤下，因为它们解释的是本来就正确的总数（"全部主机"就是 cli + desktop 之和；库内统计与库内数据一致）。真正会少算的是**入库前**就被上游清掉的会话，它只能由 `agl doctor` 的文件系统扫描（`UPSTREAM_RETENTION`）看到。回归由 `apps/cli/test/first-screen.test.ts` 钉住。

### 仍然欠着的三笔

1. **ZCode 的 per-session 宿主切分**：本机没装独立 `zcode` 命令行（PATH/brew/npm 全局皆无），桌面与终端跑的是同一个 Electron 引擎，缺的是负例样本而不是再多一轮分析。届时唯一诚实的形态是**摄入后的覆盖层**，因为 `host_id` 是逐事件列，跨源依赖事件模型不支持。详见 `docs/research/zcode.md`。
2. **移动端呈现**：截图取证已做完（真像素回归），留下两处呈现层欠账，只记录不修 —— 430 px 下 Projects 表格横向溢出（chip 自身会省略，被硬切的是表格的滚动边缘：第二枚 chip 从中间断开、Sessions/Tokens/Est. cost 三列整个在屏外，页面上没有任何"这张表可以横滚"的线索）；Overview 的 Est. cost 卡底把"起止日期 + peak + no price in 2"三段挤进同一行。
3. **全历史路由剩下的那几秒**：一次全历史 `/api/projects` 的开销大头已不在 stage 1（持久化折叠），而在 stage 2 与路由自身的多次扫描 —— `costView` 那一趟曾为一个没人渲染的字段付掉 22%，要再省得做成引擎里的 scope 级复用，而不是在路由里重切片（那会把 §18 row 1 的 NULL 保序融合从引擎搬进 surface）。测量脚本 `docs/research/probe-stage2-cost.mjs`。
