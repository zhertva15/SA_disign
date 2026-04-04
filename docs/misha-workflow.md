# Misha Workflow Notes

## Context

- Misha is new to coding and needs explanations in simple language.
- Misha is not expected to know Git, branches, commits, VS Code, npm, or terminal workflows.
- Misha works on Windows, so shell behavior can differ from macOS/Linux examples.
- If PowerShell causes friction, prefer Git Bash for simple project commands.

## Working Rules

- Explain each meaningful action before or after doing it: what it is, why it matters, and what changed.
- Prefer concrete instructions over shorthand. Avoid assuming Git or frontend knowledge.
- When giving commands, include where to run them and what result to expect.
- Call out Windows-specific caveats when they matter.
- Keep the workflow low-stress: default to the safest and simplest path first.

## Console Notes

- Git may be installed but unavailable in the current PowerShell PATH.
- Node.js may also be installed or expected, but unavailable in the current PowerShell PATH.
- Git Bash can be the easier fallback for `git`, `npm`, and basic project commands.
- If a command fails in PowerShell, verify whether the same action is simpler in Git Bash before assuming the project is broken.
- In restricted Codex terminal sessions, Git Bash itself may fail to start. If that happens, treat it as an environment issue first, not a project bug.

## Maintenance Rule

- Update this file whenever we learn a new recurring constraint, workflow preference, or explanation pattern that will help Misha work with the project more comfortably.

## Current Direction

- The next workstream is `Shop`.
- `Shop` is a separate branch for new cards and should not be treated as a continuation of the old price-tag-only task.
- Reuse the current project's visual system as the default source of truth: fonts, color palette, glow treatment, panel styling, spacing rhythm, and the overall atmosphere.
- When building new `Shop` cards, preserve the recognizable Strike Arena style unless Misha explicitly asks for a new visual direction.
- The content format can change for `Shop`, so layout structure should be adapted to the new card type without copying old price screens literally.
- First live `Shop` preview: open `src/index.html?slide=shop-collection`.
- 400 x 400 workspace preview: open `src/index.html?slide=shop-workspace`.
