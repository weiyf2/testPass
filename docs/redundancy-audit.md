# 冗余与风险审计

审计在仓库根目录执行。以下结果来自 2026-07-16 的实际本地命令。

| 审计项 | 检查方法 | 发现 | 处理结果 | 证据位置 |
| --- | --- | --- | --- | --- |
| UI 与状态 | `rg -n "loading|streaming|cancelled|failed|retryable" client/src`；阅读切换会话与 SSE reducer | 前端需要短期乐观状态，但会话/消息不能成为第二份持久化真相 | `useChat` 集中 reducer 投影；切换会话调用 GET 并用后端结果 replace；结构化 payload 由专用组件分流 | `client/src/hooks/useChat.ts:15`、`client/src/hooks/useChat.ts:68`、`client/src/components/MessageBubble.tsx:16` |
| API 与数据模型 | `rg -n "createExchange|markStreaming|appendContent|complete|cancel|fail|retry" server/src`；核对路由语义 | 发送、取消、重试若直接 insert 会造成孤立或重复消息 | user/assistant 以事务成对创建；状态更新带 WHERE 条件；重试复用 messageId 并清空原记录 | `server/src/repositories/messageRepo.ts:56`、`server/src/repositories/messageRepo.ts:86`、`server/src/services/messageService.ts:51`、`server/src/services/messageService.ts:67` |
| Prompt | `rg -n "systemTemplate|buildPrompt|HISTORY_MAX_TURNS|inferOutputHint" server/src`；对照七层模板与 schema | 分类正则在 PromptBuilder 与 Mock Provider 各有一份：前者给 outputHint，后者执行确定性 Mock 分类，语义相同但职责不同 | 智能体元数据与模板仍保持 `agents.ts` 唯一来源；system/history/user 结构化分层；未为两处正则引入额外抽象，避免为当前单一场景过度设计 | `server/src/prompt/agents.ts:44`、`server/src/prompt/builder.ts:10`、`server/src/providers/mockProvider.ts:34` |
| 模型适配 | `rg -n "new OpenAiProvider|new MockProvider|OPENAI_API_KEY|fetch\\(" server/src client/src` | Provider 创建仅在工厂；服务端模型 fetch 仅在 OpenAI Provider；普通 API/SSE fetch 分属客户端传输层 | 保持 Provider 工厂唯一装配；Key 从 Env 注入，客户端无模型密钥读取 | `server/src/providers/index.ts:5`、`server/src/providers/openaiProvider.ts:32`、`server/src/config/env.ts:37`、`client/src/api/sse.ts:31` |
| 依赖与构建 | `npm ls --all --depth=0`；对照根、client、server 的 package.json | Vite 版本保持单一；UI 重构新增 `lucide-react`、`motion`、`@radix-ui/react-collapsible`，分别对应图标一致性、状态微交互和移动端可访问折叠，没有引入整套主题或状态管理库 | 每个新增依赖均有明确调用点；视觉仍由项目 CSS tokens 控制，避免通用组件库主题与参考图冲突 | `client/package.json`、`client/src/components/AgentInfo.tsx`、`client/src/components/EmptyState.tsx`、`client/src/styles/app.css` |
| 安全与日志 | `git check-ignore -v .env data/app.db`；`rg -n -i "api[_ -]?key|password|密码|密钥|token|令牌|system ?prompt|systemTemplate" --glob "!node_modules/**" .`；检查公共 agent DTO | 搜索命中契约模板、测试攻击文本、变量名和 Provider Header 组装，未发现仓库内真实密钥值；`.env`、`data/` 均被忽略 | system 模板由 `listPublicAgents` 剔除；Key 仅服务端读取；告警不打印 Key 值。最终提交前仍需对 staged diff 再执行一次同类扫描 | `.gitignore:3`、`.gitignore:4`、`server/src/prompt/agents.ts:59`、`server/src/config/env.ts:37`、`server/src/providers/openaiProvider.ts:24` |

## 测试结果摘要

2026-07-16 在仓库根目录执行 `npm test`：

```text
Test Files  7 passed (7)
Tests       16 passed (16)
Duration    4.84s
```

同轮 `npm run typecheck` 退出码为 0，server/client 均通过；`npm ls --all --depth=0` 退出码为 0。测试过程出现一次预期告警：OpenAI 模式未配置 Key 的契约用例验证自动回退 Mock，告警中不包含任何 Key 值。

核心测试范围：

- 会话创建、列表与持久化重开。
- 风险梳理的 SSE delta/completed 与 schema 合法性。
- 取消后的 cancelled 状态及无后续 delta 入库。
- Provider 异常的 message.error、failed 与 error_code。
- Prompt 注入请求的 refusal 与响应/数据库无敏感信息。
