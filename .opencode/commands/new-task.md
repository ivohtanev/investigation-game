---
description: Start a new task in a dedicated Git branch
---

Start a new development task: $ARGUMENTS

Follow these steps:

1. Inspect git status and current branch.
2. Preserve all existing uncommitted changes.
3. Identify the current HEAD. The new task must branch
   from the current HEAD, not automatically from main.
4. Check local and remote branches and GitHub PRs
   for an existing branch associated with this task.
5. If an existing task branch or PR is found, ask
   before reusing it if the match is ambiguous.
6. Otherwise create a new branch:
   feature/<descriptive-kebab-case-name>
7. Switch to that branch.
8. Implement the requested task following AGENTS.md.
9. Run relevant tests and checks.
10. Commit and push the changes.
11. Create a GitHub PR targeting the original base branch.
12. Report the branch name and PR URL.

Never merge the PR.