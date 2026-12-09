# Agent Note: 支持 profile 指定模型与推理强度的三档精简 Subagent

Status: implemented

[English](2026-12-09-tiered-subagent-model-routing.md) | 中文

## Problem

v1.0 退役旧版九角色模板时一并移除了所有静态宿主 agent 定义，导致 `/worker` 与 `$deep-research` 动态派发的 subagent 缺乏显式的模型与推理强度绑定，只能默认继承主会话模型，使简单的只读调研与代码检索任务消耗昂贵的主模型 token。同时，仅依赖动态调用参数无法在四大宿主上稳定生效：Codex 的动态覆盖受未开启的 `multi_agent_v2` 门控限制，Claude Code 的动态 `Agent` 调用只接受模型别名而不支持完整的自定义/网关模型 ID，Antigravity 则只支持模型档位而不支持单 subagent 推理强度。

## Decision

- 以 `templates/agents/` 下三个按工作性质分层的精简 subagent 模板替代已退役的九角色集合：`scout`（`tools: [read, search, web]`，用于只读调研与代码库检索）、`implementer`（`tools: [read, search, edit, shell]`，用于受限范围的独立实现单元）与 `reviewer`（`tools: [read, search]`，用于独立对抗审查与评估裁判）。
- 直接将 `schemas/profile.schema.json` 中 `agents` 的允许键收紧为 `["scout", "implementer", "reviewer"]`，不再兼容旧版九角色 profile；同时扩展 `src/profile/index.ts` 中 `loadProfile` 的退役角色守卫，对所有旧角色给出明确的迁移报错。
- 在 `ai-workflow install` 与 `ai-workflow profile activate <name>` 中通过 `src/install/render.ts` 的 `renderHost` 将三个模板渲染至各受管宿主的 `agents/` 目录：Codex 输出 TOML（`model` 与 `model_reasoning_effort`），Claude Code 输出 Markdown（`model`、`effort`、`allowed-tools`），OpenCode v1/v2 输出 Markdown（`model`、`variant`、`mode: subagent` 以及禁止嵌套派发的 `permissions`），Antigravity 输出 Markdown（未配置或 `inherit` 时省略 `model` tier、`subagent: true`、`mainAgent: false`，并在配置 `reasoning_effort` 时输出非阻塞告警）。
- 当未激活 profile（或省略某个宿主/subagent 配置）时，渲染三个不含模型与推理强度字段的模板，使 subagent 平滑继承宿主默认配置。
- 将按需加载的 skills（`templates/skills/deep-research/SKILL.md`、`templates/skills/worker/references/feature.md`、`templates/skills/worker/references/review.md`、`templates/skills/architecture-refactor/SKILL.md`、`templates/skills/agent-text-audit/SKILL.md` 与 `templates/skills/switch-profile/SKILL.md`）接线到上述三个 subagent 名称，不修改 `.ai-workflow/AGENTS.md` 且保持在 L1 与 primary 上下文预算之内。

## Alternatives considered

- **仅使用动态调用参数覆盖而不生成宿主 agent 文件。** 未采用：Codex 在未开启 `multi_agent_v2` 时无法可靠暴露动态覆盖，Claude Code 的动态 `Agent` 工具拒绝完整的自定义模型 ID。
- **恢复旧版九角色模板。** 未采用：按职能拆分的九个角色会重新引入 v1.0 刻意消除的冗余提示词开销、职责重叠与维护负担。
- **通过新增 `subagents` 字段保留对旧版九角色 profile 的向后兼容。** 未采用：为不再渲染的退役角色维护双命名空间会增加 schema 与用户配置复杂度。

## Consequences

- 只读调研与代码检索任务可固定路由至低成本快速模型，实现与深度评审则可在 Codex、Claude Code、OpenCode 与 Antigravity 上分别使用更强模型或更高推理强度。
- 旧版九角色 profile 会在 `loadProfile` 阶段快速失败，并明确提示迁移到 `scout`、`implementer` 或 `reviewer`。
- Antigravity 受宿主能力限制仅支持 `model` 档位（`inherit`、`flash_lite`、`flash`、`pro`），无法设置单 subagent 推理强度；配置 `antigravity.reasoning_effort` 时会发出非阻塞告警。
- 若未来四大宿主均原生支持无需静态 agent 文件的完整自定义模型 ID 与按次推理强度覆盖，可重新评估本设计。
