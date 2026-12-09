# Agent Note: Deep research through primary-dispatched researcher sessions

Status: implemented
Archived: 2026-12-09

[English](2026-11-30-deep-research-skill.md) | 中文

## Problem

工作流此前没有针对一个宽泛、多角度问题的既有方法。只读 `researcher` 角色每次会话只回答一个目标，单会话要么串行覆盖所有角度，要么不断膨胀同一个上下文，而由主代理临时展开则没有记录轨道数量、单轨预算、证据标准和综合形态。可复用能力必须保留主代理唯一委派、只读 researcher、报告契约与无产物边界，而不是新增可嵌套委派的代理、浏览器路径或报告文件。

## Decision

- 在 `templates/skills/deep-research/SKILL.md` 交付 host-neutral 的 `deep-research` 技能，并在 `agents/openai.yaml` 提供元数据，经共享 `~/.agents/skills` 树安装到全部四个宿主。它不新增角色、权限、契约规则、评审轴、门禁、运行时产物或命令。
- 只有主编排器执行该技能，并保持唯一委派者身份。它在任何委派前把问题拆成 2-5 条互不重叠的轨道，每条轨道携带独立的子问题、角度、时间范围和来源范围、确切的 `.ai-workflow/AGENTS.md` 与 `MEMORY.md` 路径，以及 8-12 步预算；每条轨道在一个全新的 `researcher` 会话中运行，该会话绝不委派其他代理。
- 研究者必须对照一手来源核实主张，为每个关键数字引用确切证据，并在预算结束时返回部分已核实发现与剩余缺口。主代理对报告去重，标注所有仍然存在的冲突，并对重大缺口至多使用一次定向追问和一次全新核实。
- 综合报告只留在对话中：两句摘要、行内引用、将观察事实与推断分离，以及 `Unresolved` 小节。技能不写文件、不创建产物；持久产物需要确切授权路径与具备写入能力的角色。
- OpenCode、Claude Code 与 Codex 的研究者具备 `webfetch` 和 `websearch`，Antigravity 的研究者只有 `search_web`，且不使用浏览器自动化。`researcher` 角色缺失或不可用时，以有界支持请求停止，而不是静默直接搜索。
- 交付提示词是 host-neutral 改写，保留 Google Gemini CLI DemoLab 技能依照 Apache License 2.0 发布的多角度拆解与一手来源纪律，并在技能内记录署名。

## Alternatives considered

- **把方法并入 `templates/agents/researcher.md`。** 不采用，因为 researcher 无法委派，单会话会以更大的上下文串行运行各轨道，而这正是该能力要解决的问题。
- **授予 `researcher` 嵌套委派。** 不采用，因为这会破坏主代理唯一委派的不变量，需要新的叶子角色和四宿主渲染改动，并在没有提升证据质量的情况下增加递归与权限风险。
- **把方法并入 `planning` 或 `coding`。** 不采用，因为研究不是变更，而 coding 的任务模型按任务委派一个角色，并不展开扇出。
- **照原样安装 DemoLab 原始技能。** 不采用，因为它依赖独立的研究与浏览器代理、产物目录以及本工作流不提供的文件写入，并与只读 researcher 和对话报告契约冲突。

## Consequences

- 内容测试是针对已交付提示词的静态证据；它证明所需边界存在，不声称真实模型合规，因此主代理仍是运行时门禁。
- 报告沿用既有的 1,200/3,000 码点目标。某条轨道的完整发现超过目标时，必须显式暴露长度例外，并保留每个来源、数字与缺口，而不是丢弃证据。
- DemoLab 原始技能与本受管技能不能共用同名：共享路径上只有一个 `deep-research`，已存在的非受管副本会被首次受管安装覆盖，因此操作者在安装前必须检查或备份该路径。
- 不存在替代关系。[Fresh sub-agent sessions for completed roles](../process/2026-10-14-fresh-subagent-sessions.md) 仍规定每条轨道使用全新会话，[Orchestrator context boundaries in delegated coding](../process/2026-10-17-orchestrator-context-boundaries.md) 仍规定有界路径化证据，[Workflow semantics, durable state progression and role-scoped context](../process/2026-11-02-workflow-semantics-context.md) 仍拥有 Researcher 契约行与角色化加载，[Review evidence and shared skills](../process/2026-11-05-review-evidence-and-shared-skills.md) 仍拥有单一共享技能树。四条记录都保持活动，并在此互相链接。
