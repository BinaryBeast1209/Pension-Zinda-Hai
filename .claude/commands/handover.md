---
description: End-of-session handover; update STATUS.md and the session log so the next developer can continue
---
Before ending a work session:
1. Summarise what changed this session (`git diff --stat`, `git log` since the session started).
2. Update the affected rows in `.claude/STATUS.md` and bump "Last updated".
3. If a design decision was made, add it to `.claude/docs/DECISIONS.md`. If a new problem was solved, add it to
   `.claude/docs/TROUBLESHOOTING.md`.
4. Add a dated entry at the top of `.claude/HANDOFF.md`: done, in progress, next steps, blockers, and anything the user must do (keys, accounts).
5. Run `/test`. Note any failures in the handoff entry.
