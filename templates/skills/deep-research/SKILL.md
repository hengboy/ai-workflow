---
name: deep-research
description: Investigate a broad, multi-angle question through 2-5 fresh researcher sessions and return a cited report in chat.
---

# Deep research

## When to use

Use this skill for one broad, multi-angle question that needs several independent source perspectives: a market or landscape survey, a technology comparison, a policy or product evaluation, or a topic whose answer spans more than one discipline or time frame.

Invoke it as `$deep-research`. The primary orchestrator runs this skill and is the only dispatcher of its research work, and each track runs in a fresh `researcher` session.

A single-fact question does not fan out: it stays a direct answer or one researcher question. A narrow lookup uses one `researcher` session with a small budget instead of a track set. A sixth independent angle becomes a follow-up question, never a sixth track.

## Outcome

A cited report in chat that separates observed facts from inference, names unresolved questions and writes no file.

## Required inputs

- The user's question, its intended decision or use, and any supplied links.
- The project root, the exact contract path `.ai-workflow/AGENTS.md` and the exact `MEMORY.md` path that every dispatched researcher must read.
- The time frame the answer covers.

If the question is missing, ask for it before decomposing. A question that is not broad and multi-angle leaves this skill as one researcher delegation or a direct answer.

## Decomposition

Split the question into 2-5 non-overlapping tracks before any dispatch. 2 tracks are the minimum fan-out and 5 tracks the maximum, and a track set outside that range is invalid.

Each track must carry:

- a distinct sub-question that this track alone answers;
- a distinct angle, for example market, technology, regulation or user adoption;
- a distinct time frame;
- a distinct source scope naming the primary source classes the track covers;
- the exact contract path `.ai-workflow/AGENTS.md` and the exact `MEMORY.md` path;
- a budget of 8-12 searches or tool steps for that track.

A budget below 8 or above 12 steps is invalid, and the budget counts searches and tool steps together.

## Dispatch

Dispatch one fresh `researcher` session per track and give that session only its own track packet: sub-question, angle, time frame, source scope, exact paths and budget.

The primary is the only dispatcher in this workflow. Never assign dispatch to a researcher, and never allow a researcher to dispatch another agent; the researcher role stays a leaf with no nested dispatch.

When the `researcher` role is missing or unavailable on the current host, stop with a bounded support request that names the required role and the install or profile recovery. Never substitute a silent direct search by the primary.

## Evidence

Each researcher must verify claims against primary sources, capture an exact quote for every key number it reports, and state the source URL and access date for each quote.

When a track budget ends before the question is settled, the researcher must return partial verified findings plus the remaining gaps and must never present an unverified conclusion as a finding.

The primary must deduplicate reports across tracks, flag every conflict between sources with both positions and their evidence, and resolve a material or high-stakes gap with at most one targeted follow-up and at most one fresh verification pass. Both limits apply per report, and a conflict that survives verification stays visible as unresolved.

## Synthesis

Return one report in chat with:

- a two-sentence top-line summary that answers the question directly;
- inline clickable citations attached to each claim they support;
- observed facts separated from inference, with inference labeled as inference;
- an `Unresolved` section that lists every remaining gap, conflict and blocked source.

## Delegated researcher report contract

Every delegated researcher result follows the shipped report contract: Markdown with `### Status`, `### Summary`, `### Evidence` and `### Support Requests`, at most 1,200 Unicode code points for an ordinary success and at most 3,000 for a review, failure or blocked result. When a complete finding needs more space than the target allows, the researcher must expose the length exception visibly and retain every known source, number and gap instead of dropping evidence.

## No artifact

The skill writes no file, creates no artifact directory and produces no plan or task output. A durable artifact requires an exact authorized path from the user and a write-capable role; without both, the report stays in chat.

## Host limits

- OpenCode, Claude Code and Codex researchers have `webfetch` and `websearch`.
- Antigravity researchers have `search_web` only, so a page that needs `webfetch` stays an explicit gap in the report.
- No browser automation is used, and an authenticated or script-rendered page is not a supported source.
- A host or session that cannot expose the required tools returns the bounded support request described under `## Dispatch`.

## Attribution

This skill adapts the multi-angle decomposition and primary-source discipline of Google's Gemini CLI DemoLab `deep-research` skill, which is published under the Apache License 2.0. The delivered prompt is a host-neutral rewrite for this workflow: it keeps the idea and restates it for the primary-only dispatch, the read-only researcher role and the chat report contract here, and it is not a verbatim copy. The Apache-2.0 attribution is retained in this section.
