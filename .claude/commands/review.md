---
description: Review the current changes (security, invariants, tests, docs) before committing
---
1. Use the `security-reviewer` agent on the current diff.
2. Check the never-auto-reject invariant and that keyless startup still works.
3. Run `/test`.
4. Check that `.claude/STATUS.md`, `.claude/docs/API.md` and `.claude/docs/ENV.md` reflect the change.
Report a short go / no-go with reasons.
