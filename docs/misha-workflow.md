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
- If Node.js is installed or updated on Windows, VS Code or the terminal may need a restart before `node` and `npm` appear in `PATH`.
- On this machine, Node.js LTS was installed through `winget` to support slide and video exports.
- Git Bash can be the easier fallback for `git`, `npm`, and basic project commands.
- If a command fails in PowerShell, verify whether the same action is simpler in Git Bash before assuming the project is broken.
- In restricted Codex terminal sessions, Git Bash itself may fail to start. If that happens, treat it as an environment issue first, not a project bug.
- `ffmpeg` may exist on the machine outside `PATH`, so video export can fail until its executable path is passed explicitly.
- Video export for animation can take several minutes on Windows even when the project itself is healthy.

## Maintenance Rule

- Update this file whenever we learn a new recurring constraint, workflow preference, or explanation pattern that will help Misha work with the project more comfortably.
