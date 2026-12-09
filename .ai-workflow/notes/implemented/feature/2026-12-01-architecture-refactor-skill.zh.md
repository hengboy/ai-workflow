# Agent Note: Architecture refactor program skill

Status: implemented

[English](2026-12-01-architecture-refactor-skill.md) | 中文

## Problem

既有代码库中累积的熵没有既有的交付路径。工作流各技能各自拥有一个变更单元——`planning` 冻结一份计划，`coding` 在一个变更类别下实现一个单元——因此重复实现、归属不清和未受约束边界的清理只能临时进行，既无排序也无记录。多增量程序因此缺少共享说明：目标状态如何推导、调研必须产出哪些证据、哪个候选先落地、增量何时算闭合，以及进度与决策如何留在既有记录中而不是平行账本。

## Decision

- 在 `templates/skills/architecture-refactor/SKILL.md` 交付 host-neutral 技能，并在 `templates/skills/architecture-refactor/agents/openai.yaml` 提供元数据，经共享 `~/.agents/skills` 树安装到全部四个宿主。只有主编排器执行该技能并保持唯一委派者身份，因此本程序不委派嵌套代理。
- 在任何调研之前，从当前真实需求推导理想目标状态：每个核心概念一个权威实现、模块职责与公开接口、状态归属、允许的依赖方向，以及维持结果的守卫。取自想象中未来需求、框架潮流或通用最佳实践清单的目标状态无效，并须明确说明其无效。
- 通过只读 `file-explorer` 角色在授权目标范围内调研，产出六份证据清单——architecture map、dependency graph、state ownership map、duplicate implementation inventory、technology inventory 与 standards deviation list——覆盖十二个治理域。每条清单条目都携带确切路径，任何条目都不得基于目录级印象或推断边界。
- 要求每个候选携带其证据、真实调用方、删除测试结果、总复杂度变化、影响范围、变更类别与依赖，字段不全的候选不参与排序。删除测试追问概念被彻底删除而非重构后还剩余多少总复杂度，因此只迁移同样复杂度的候选不通过。按总复杂度下降幅度排序并以影响范围与变更类别打破平局，并拒绝无正当理由的抽象、无语义收益的目录移动、以行数为目标、合并语义不同的概念、对缺失场景的推测以及未采纳的风格偏好。
- 让每个增量在一个 worktree 与一个变更类别内闭合：先用 characterization 测试或回归测试固定当前行为，把所有真实调用方迁移到一个规范实现，在同一增量内删除被取代的实现，绝不让新旧系统在交付状态下并存，仅在存在真实调用方或有记录的契约时保留兼容面并记录该理由，并用增量声明的检查完成验证。
- 通过既有门禁交付且不新增门禁：强制的项目内 coding worktree；通过 `git-operator` 子代理按每个提交一个逻辑增量提交，并携带确切改动路径、相关检查与该增量的理由；按增量变更类别执行独立评审，并以运行时检查而非静态结论作为门禁；当既有类型系统、lint、测试或 CI 能表达被消除的熵类别时，在同一增量内加入可执行的守卫。新工具、新依赖、新检查命令或新 CI 作业都是记录下来的决策，绝不是静默新增。
- 在既有产物中保留三份记录，且不创建相互竞争的权威文件：进度记录映射到冻结计划、每份计划唯一的 `implementation.yaml` 与既有执行遥测；架构决策记录映射到 `.ai-workflow/notes/` 下的 Agent Notes 以及 `MEMORY.md` 与 navigation；优化任务池映射为记录在这些既有记录中的已排序候选。待决事项必须可见且绝不阻塞独立候选，而改变公开接口、存储格式或兼容面的候选在任何增量处理它之前需要已记录的用户决策。
- 只在已通过 `.ai-workflow/AGENTS.md` 采纳的项目中运行，绝不初始化或升级项目，并按适用契约用一行说明每个增量的类别：保持行为的结构性增量属于 Direct 并在当前会话执行；新增能力、公开接口、持久格式、迁移、跨模块或兼容性变化属于 Planned，经 `planning` 确认门禁进入契约的规划交接；拼写、文案、注释、格式或仅测试的调整属于 Mechanical。
- 绝不在增量之间询问是否继续，默认预算为三个已交付增量，允许提供的正整数替换该默认值，并在预算为零、负数或非整数时以说明的无效值停止、在范围缺失时以确切路径或范围停止，两者都发生在调研之前。在预算允许时继续下一个独立 Direct 增量，并针对预算、收敛、仅剩待决项、未解决阻塞或规划交接报告确切的停止原因；缺少必需角色或来源不可读、相互矛盾时在任何编辑之前以有界支持请求停止。
- 仅当每个核心概念只有一个权威实现、每个核心模块有清晰职责与公开接口、不存在未解释的平行实现或未批准的循环依赖、业务逻辑与 UI、存储、框架及外部服务解耦、新功能可在清晰模块边界内完成、关键架构规则有自动化回归检查、且所有既有行为、数据兼容性与外部契约都得到保留时，才接受程序完成；绝不追求过度抽象、无价值的目录移动、以可读性换取更少行数，或对语义不同概念的形式合并。
- 不新增角色、权限、契约规则、评审轴、门禁、命令或运行时产物。

## Alternatives considered

- **照抄提供的提示词，允许自主执行 Planned 变更并使用独立进度账本。** 不采用，因为这会绕过规划确认，在 `implementation.yaml` 旁放置相互竞争的运行记录，并使该技能与其他技能不一致。
- **把方法并入 `coding` 或 `planning`。** 不采用，因为该方法横跨许多独立增量，而这两个技能各自只拥有一个变更单元；合并会使其门禁过载并重复程序循环。
- **新增一个强制执行该循环的角色、命令或程序状态存储。** 不采用，因为它在请求范围之外新增角色、命令与产物，需要契约变更，且无法由所要求的提示词技能验证。
- **只交付一份 proposed Agent Note。** 不采用，因为要求是可执行并能在全部四个宿主安装的技能。
- **保留 `architecture-governance` 这个名称。** 不采用，因为选定的 `architecture-refactor` 更清晰地表达优化与重构意图。

## Consequences

- `tests/behavior/architecture-refactor-content.test.ts` 的内容测试是针对已交付提示词的静态证据；它证明所需边界存在，不声称真实模型合规，因此主编排器仍是运行时门禁。
- 默认三增量预算让位于任何提供的正整数，且停止原因必须指明实际终止运行的那个预算。
- 已存在的非受管 `~/.agents/skills/architecture-refactor` 会被首次受管安装覆盖，因此操作者在安装前必须检查或备份该路径。
- 不存在替代关系。[Change routing](../../archived/process/2026-09-22-change-routing.md) 仍拥有三个变更类别，[Fresh sub-agent sessions for completed roles](../../archived/process/2026-10-14-fresh-subagent-sessions.md) 仍拥有已完成会话边界，[Workflow semantics, durable state progression and role-scoped context](../process/2026-11-02-workflow-semantics-context.md) 仍拥有契约权威与角色化上下文，[Review evidence and shared skills](../../archived/process/2026-11-05-review-evidence-and-shared-skills.md) 仍拥有单一共享技能树与评审包，[Plan write-scope completeness](../process/2026-11-16-plan-write-scope-completeness.md) 仍拥有确切写入清单。五条记录都保持活动，并在此互相链接。
