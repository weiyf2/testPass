# 架构说明

## 目标与边界

本项目是一个工作事项对话智能体，提供会话持久化、SSE 流式回复、取消与原地重试、结构化结果渲染，以及可切换的 Mock/OpenAI Provider。默认 `MODEL_PROVIDER=mock`，不依赖外部服务或模型密钥。

系统只帮助用户梳理、澄清工作事项，不执行发送消息、修改系统或调用业务工具等真实操作。

## 运行时架构

```text
React/Vite 客户端
  │  REST + POST SSE
  ▼
Express 路由层
  │  参数解析、统一错误、SSE 写出
  ▼
Service 层
  │  状态机与流程编排
  ├── PromptBuilder ──▶ 七层 system 模板 + 结构化 messages[]
  ├── ModelProvider ──▶ MockProvider / OpenAiProvider
  ├── StreamManager ──▶ messageId 对应独立 AbortController
  └── Repository ─────▶ SQLite 事务与消息状态持久化
```

一次发送的数据流为：

1. 客户端乐观插入用户消息与 assistant 占位消息，以 `fetch` 发起 POST SSE。
2. 路由校验 `content`、`agentId`，准备 SSE 响应并监听连接关闭。
3. `MessageService` 在同一事务创建已完成的用户消息和 pending assistant 消息，随后切换为 streaming。
4. `PromptBuilder` 从智能体模板、已完成历史消息和当前用户输入构造分层 Prompt；历史只保留最近配置的轮数。
5. Provider 逐块生成文本。每个 delta 先以 `status='streaming'` 为条件追加到 SQLite，再发送 `message.delta`。
6. Provider 完成后生成结构化 payload；AJV 校验通过后落库为 completed，并发送 `message.completed`。
7. 客户端按 SSE 事件名更新 reducer 投影；刷新或切换会话时重新读取后端消息覆盖本地状态。

## 模块职责

| 模块 | 职责 | 主要位置 |
| --- | --- | --- |
| 客户端 API | 普通 JSON 请求、POST SSE 分帧与统一错误转换 | `client/src/api/` |
| 客户端状态与交互 | 会话选择、乐观消息、流式状态、取消、重试 | `client/src/hooks/` |
| 客户端组件 | 三栏布局、消息与结构化卡片、输入框、状态与错误提示 | `client/src/components/` |
| Express 装配 | 路由、中间件、运行时依赖组装 | `server/src/app.ts` |

## 前端视觉架构

- `client/src/components/LogoMark.tsx` 是品牌图形的唯一组件入口，统一侧栏、Header、空状态、消息头像和智能体说明中的尺寸语义。
- `client/src/styles/app.css` 提供 OKLCH 颜色、三栏浮层、圆角、阴影、间距、响应式断点与 reduced-motion 规则。
- `lucide-react` 提供一致的线性图标；`motion` 仅处理需要状态反馈的卡片微交互；Radix Collapsible 负责移动端智能体信息的可访问展开/收起。
- 桌面端三栏在 1180px 以上完整展示；860–1179px 隐藏右栏并使用折叠说明；860px 以下会话栏切换为抽屉；767px 以下取消外层浮层留白以适配移动视口。
| 路由层 | 解析请求、调用 service、输出 JSON/SSE | `server/src/routes/` |
| Service 层 | 会话与消息用例、状态机、Provider/Prompt/Repository 编排 | `server/src/services/` |
| Prompt | 智能体注册表、信任分层、输出 schema 与校验降级 | `server/src/prompt/` |
| Provider | 统一模型接口、确定性 Mock、OpenAI 兼容实现与工厂 | `server/src/providers/` |
| Repository | SQLite 初始化、事务、查询与条件状态更新 | `server/src/repositories/` |

## 状态与一致性

- 后端 SQLite 是会话与消息的唯一真相来源；前端 reducer 只是运行时投影。
- 用户消息创建即为 completed；assistant 按 `pending → streaming → completed/cancelled/failed` 转移。
- 用户消息和 assistant 占位消息在一个 SQLite 事务中创建，避免出现无归属 assistant 消息。
- 每个生成任务拥有独立 `messageId` 和 `AbortController`，并发任务互不共享取消信号。
- 内容追加、完成、取消和失败均带状态条件。取消后状态不再是 streaming，因此后续 delta 无法写入。
- 当前取消策略是保留取消前已经落库的部分文本，清空 payload，并将状态保存为 cancelled。
- 重试复用原 assistant `messageId`，先清空旧 content/payload/error，再原地重新生成，避免重复落库。

## 错误与安全边界

- HTTP 错误统一为 `{ error: { code, message, requestId } }`；流内错误使用 `message.error` 并携带相同 requestId。
- system 模板仅存在服务端智能体注册表，`GET /api/agents` 会剔除模板与内部版本信息。
- `.env` 和 `data/` 被 Git 忽略；密钥仅经服务端环境配置进入 Provider，不发送到浏览器。
- Mock 的注入关键词拒绝是确定性演示防线；真实 Provider 仍依赖 system/user/history 的 role 隔离和服务端输出校验。

## Provider 切换

Provider 工厂是唯一装配点：`MODEL_PROVIDER=openai` 且存在 `OPENAI_API_KEY` 时启用 `OpenAiProvider`，否则回退到 `MockProvider`。OpenAI 适配器调用兼容 Chat Completions 的 `/chat/completions` 端点，支持自定义 `OPENAI_BASE_URL` 与 `MODEL_NAME`。
