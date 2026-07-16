# 工作事项对话智能体

基于 React 18、Vite、Express、TypeScript 与 SQLite 的全栈对话智能体。它支持会话持久化、POST SSE 流式回复、取消与原地重试、结构化结果渲染，以及 Mock/OpenAI Provider 切换。

默认使用确定性 Mock Provider，不需要账号、API URL 或模型密钥即可跑通完整流程。

## 架构与数据流

```text
React 客户端
  └─ REST / POST SSE
       └─ Express 路由
            └─ Service 状态机
                 ├─ PromptBuilder：system + role messages[]
                 ├─ ModelProvider：mock / openai
                 ├─ StreamManager：messageId → AbortController
                 └─ Repository：SQLite 事务与条件状态更新
```

- `client/src/api`：普通请求与 POST SSE 分帧。
- `client/src/hooks`：会话加载、乐观消息、流式状态、取消和重试。
- `client/src/components`：三栏布局、消息、结构化回答、输入与错误状态。
- `server/src/routes`：参数校验、HTTP/SSE 输出。
- `server/src/services`：业务用例与消息状态机编排。
- `server/src/prompt`：七层 system 模板、结构化消息、schema 校验与降级。
- `server/src/providers`：统一模型接口、确定性 Mock、OpenAI Chat Completions 兼容实现。
- `server/src/repositories`：SQLite schema、事务、查询和状态更新。

完整说明见 [架构文档](docs/architecture.md) 与 [Prompt 设计](docs/prompt-design.md)。

## 界面与交互

界面依据产品参考图进行高保真重构，桌面端采用三块独立浮起面板，移动端将会话列表切换为抽屉、智能体说明切换为可访问折叠区域。

- `lucide-react`：统一线性图标体系。
- `motion`：快捷卡片与状态变化的克制微交互。
- `@radix-ui/react-collapsible`：移动端智能体说明的键盘与屏幕阅读器友好折叠。
- CSS Design Tokens：统一 OKLCH 色彩、圆角、阴影、间距、层级和缓动曲线。
- 动态环境光仅动画 `transform/opacity`，并通过 `prefers-reduced-motion` 提供无动画降级。
- `Ctrl/Cmd + K` 可快速聚焦会话搜索；所有视觉按钮均有实际功能或明确的禁用说明。

## 环境要求

- Node.js 20 或更高版本。
- npm 10 或兼容版本。

## 零配置启动

```bash
cp .env.example .env
npm install
npm run dev
```

Windows PowerShell 可使用：

```powershell
Copy-Item ".env.example" ".env"
npm install
npm run dev
```

访问地址：

- 前端：http://localhost:5173
- 健康检查：http://localhost:8787/health

默认 `.env.example` 已设置 `MODEL_PROVIDER=mock`。即使不复制 `.env`，服务端也会采用同样的内置默认值；复制文件便于后续修改端口、数据库位置或模型配置。

## 切换到 OpenAI 兼容 API

只在仓库根目录的本地 `.env` 填写配置：

```dotenv
MODEL_PROVIDER=openai
MODEL_NAME=你的模型名称
OPENAI_API_KEY=你的密钥
OPENAI_BASE_URL=https://你的兼容服务地址/v1
```

适配器使用 OpenAI Chat Completions 协议。如果 Base URL 已以 `/chat/completions` 结尾则直接使用；以 `/v1` 结尾时追加 `/chat/completions`；其他地址会追加 `/v1/chat/completions`。

密钥只由服务端读取，浏览器端永远不会接触它。`.env` 已被 `.gitignore` 忽略。若设置 `MODEL_PROVIDER=openai` 但未提供 Key，服务端会输出不含密钥值的告警并自动回退到 Mock，保证应用仍可启动。

## 常用命令

```bash
npm run dev
npm run typecheck
npm test
npm run build
```

根脚本会聚合 server/client 的类型检查和构建；`npm test` 运行服务端 Vitest 契约测试。

## 测试摘要

阶段 C 的自动化测试覆盖以下五项契约：

1. 创建会话、列表查询和数据库重开后的持久化。
2. 风险梳理消息的 SSE delta/completed、结构化 payload 与 completed 落库。
3. 立即取消后的 cancelled 状态，以及取消后不再写入 delta。
4. Provider 异常后的 message.error、failed 状态与 error_code。
5. Prompt 注入请求的 refusal，以及响应/数据库不包含 system 模板或 Key 值。

2026-07-16 本地复现结果：

```text
Test Files  7 passed (7)
Tests       16 passed (16)
Duration    4.84s
```

同轮执行的 `npm run typecheck` 已通过 server/client 严格 TypeScript 检查；`npm ls --all --depth=0` 退出码为 0。最终提交前仍会由主流程复跑全量命令，避免把中途结果当作最终验收。

## 取消与重试策略

- 取消时立即终止客户端 fetch，并调用服务端取消端点。
- 服务端按 messageId 中止对应 AbortController，把 assistant 消息保存为 cancelled。
- 取消前已经生成并落库的部分文本会保留；payload 清空。由于内容追加只允许发生在 streaming 状态，取消后不会继续写库。
- failed/cancelled 消息可重试；重试复用原 assistant messageId，清空旧结果并覆盖生成，避免重复消息。

## 已知限制

- Mock Provider 是确定性规则和固定 payload，用于零配置演示与契约测试，不代表真实模型推理能力。
- Mock 的注入防御使用关键词分类，只是演示防线；真实模型的主要边界是服务端 system/user/history role 分离、模板不公开和结构化输出校验。
- 历史消息只保留最近 `HISTORY_MAX_TURNS` 轮，截断内容不做摘要，避免摘要引入不可验证事实。
- OpenAI 兼容 Provider 依赖上游支持 SSE Chat Completions；结构化 finalize 请求使用 `json_schema` response format，上游兼容程度可能不同。
- 应用当前是单机本地演示，不含登录、租户隔离、限流和生产监控。

## 界面截图

最新桌面端 1440px 与移动端 375px 产品截图：

![工作事项对话智能体桌面端截图](docs/ui-desktop.png)

![工作事项对话智能体移动端截图](docs/ui-mobile.png)

## 验收自评

| 项目 | 自评与验证方式 |
| --- | --- |
| 启动 | `cp .env.example .env && npm install && npm run dev`；前端 5173，服务端 8787 |
| 零配置 Mock | 默认 `MODEL_PROVIDER=mock`，不需要外部账号或 Key |
| 健康检查 | `GET http://localhost:8787/health` 应返回 `status=ok` 与实际 provider |
| 数据持久化 | SQLite 保存会话和消息；持久化测试重开数据库复核 |
| 流式与取消 | POST SSE 按事件名分支；取消落库 cancelled 且状态条件阻止续写 |
| Prompt 安全 | system 与 role messages 分层；公共 agent DTO 不含模板；注入用例验证拒绝且无泄露 |
| 类型与测试 | 2026-07-16 已执行：typecheck、build 通过，7 个测试文件 / 16 个测试通过 |
| 响应式 | 已在 375px、1440px 和 1536px 浏览器视口检查布局、抽屉、折叠、键盘焦点与内容溢出，并保留桌面/移动截图 |

更多证据见 [AI 协作记录](docs/ai-collaboration.md) 与 [冗余审计](docs/redundancy-audit.md)。
