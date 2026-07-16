# AI 协作记录

## 分工与事实来源

- Claude Code：产出仓库根目录 `IMPLEMENTATION_PLAN.md`，负责架构决策、Prompt 分层、API/SSE/Mock/状态机契约、验收标准和三阶段提交规划。
- Codex：依据蓝图实现 React/Vite 客户端、Express/SQLite 服务端、Prompt 与 Provider、流式与取消流程；补充测试、文档、自审和本地验证。
- 用户：确认界面以提供的参考图作为布局参考；授权初始化 Git；要求默认 Mock 零配置运行，并提供兼容 OpenAI Chat Completions 的 API 配置方式。真实 URL 与 Key 仅由用户在本地 `.env` 填写。
- 用户后续提供新的高保真 UI 参考图与 `logo.png`，要求复刻浮起面板、阴影、动态环境光、排版、圆角和响应式细节，并要求审计所有按钮是否具有真实功能。

截至本记录生成时，Git 历史中已有两个阶段提交：

1. `b309788 feat: scaffold monorepo, persistence and conversation CRUD`
2. `67930eb feat: streaming chat with prompt builder, mock provider and cancel`

阶段 C 的测试、文档和自检在第三次本地提交前完成。本记录不声称已 push；远程仓库发布由主任务在获得相应授权并完成最终验证后处理。

## 关键指令、产出与验证

用户给 Codex 的关键指令原文：

> 依据仓库根目录 IMPLEMENTATION_PLAN.md 落地全栈应用，严格实现文中所有【契约】标注部分，按第 14节分三阶段实施、每阶段跑 typecheck 与测试后按第 13 节本地提交（不要 push），完成后按第 15 节自检并把测试摘要写入README。默认 MODEL_PROVIDER=mock 必须零配置跑通。

对应产出：

- 阶段 A：工作区、严格 TypeScript、环境配置、SQLite schema/repository、统一错误、健康检查、会话 CRUD 和前端基础布局。
- 阶段 B：七层 Prompt、输出 schema 与 AJV 校验、Mock/OpenAI Provider、SSE 消息流、取消与原地重试、结构化前端渲染和响应式交互。
- 阶段 C：五项核心测试、架构/Prompt/协作文档、冗余审计、README 和验收自检。

验证方式：

- 使用 `git diff` 和 `rg` 核对契约实现位置、密钥读取点、system 模板公开边界与重复实现。
- 每阶段运行根脚本 `npm run typecheck` 和 `npm test`。阶段 C 文档编写期间实际复跑结果为：typecheck 通过，7 个测试文件 / 16 个测试通过，耗时 4.69 秒；结果已同步到 README 和审计文档。
- 用 supertest 读取 SSE，验证 delta/completed/cancelled/error 事件及 SQLite 最终状态。
- 用注入测试复核响应与数据库不含 system 模板片段和测试密钥值。
- 最终由主任务执行本地接口联调与 375/1440 视觉检查，并补入实际截图证据。
- UI 重构阶段使用真实浏览器在 375、1200、1440、1536 视口检查；修复了 Logo 透明画布导致主体过小、搜索快捷键视觉异常、历史入口弱功能、用户信息假按钮和 favicon 404。

## 采纳的建议

采纳“Provider 工厂唯一装配 + 环境变量集中读取”的建议。`config/env.ts` 负责环境解析，`providers/index.ts` 负责根据配置创建 Mock 或 OpenAI Provider。这样密钥不会散落在路由、service 或客户端中，也让测试可以用 Env 和 Provider 依赖替换验证回退与异常路径。

## 拒绝或修改的建议

拒绝“把 system、历史和当前用户文本拼成一个大 prompt 以减少代码”的实现方式。原因是它破坏信任边界，扩大 Prompt 注入面，也使历史截断、日志脱敏和公共 DTO 隔离难以独立验证。实现改为 `system` 与带 role 的 `messages[]` 分层传递。

同时对“取消后清空内容”和“取消后保留已生成内容”两个允许方案做了产品取舍：选择保留取消前已落库的部分文本，便于用户理解生成进度；取消会清空结构化 payload，并通过状态条件禁止后续 delta 写库。

## 人工判断边界

以下决策没有交给模型自由发挥：

- 安全信任边界、system 模板不可公开和真实 Key 不入库/不进前端。
- assistant 状态机不变量、取消后禁止续写和重试复用 messageId。
- schema 多次失败后的降级策略，以及哪些错误应映射为可重试状态。
- 参考图只用于功能布局，不复制其中未在需求中的业务能力。

这些决策错误代价较高，需由工程实现者结合蓝图契约、数据一致性和产品风险负责。
