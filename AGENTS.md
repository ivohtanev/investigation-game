# Git Workflow

- Always inspect git status before starting work.
- Never overwrite or discard uncommitted user changes.
- Every independent task must use its own feature branch.
- Before creating a branch, check whether a branch
  already exists for the requested task.
- If the task is already associated with an existing
  branch or PR, continue using that branch.
- Otherwise, create a new branch from the current HEAD.
- Use descriptive branch names:
  feature/<name>, fix/<name>, refactor/<name>.
- Commit changes in logical, meaningful commits.
- Push commits to the remote branch.
- Create a GitHub Pull Request when the task
  is ready for review.
- If the PR is still open, continue adding commits
  to the same branch and PR when further changes
  are requested.
- Never merge a PR.
- Never close a PR unless explicitly requested.
- The user is responsible for manually merging PRs.

## Language and Localization

- The first release of the game will be in Bulgarian.
- All in-game narrative content must be written in Bulgarian.
- This includes case files, emails, chat messages, phone transcripts, witness statements, evidence descriptions and character dialogue.
- Historical source material provided in Bulgarian must remain in Bulgarian unless explicitly requested otherwise.
- Code, code comments, identifiers and technical documentation must remain in English, following the global language policy.
- Keep the narrative and technical layers strictly separated.

## Progress Tracking

- Maintain PROGRESS.md as the persistent project checkpoint.
- Update it after completing meaningful milestones.
- Update it before ending a development session.
- Record incomplete work, known issues and failed tests.
- Always inspect PROGRESS.md before resuming an interrupted task.
- Never assume the previous session completed successfully.
- Keep PROGRESS.md concise and focused on the
  currently active task.
- Remove completed task details after successful
  completion and PR creation.
- Never accumulate historical task logs in PROGRESS.md.
- Keep PROGRESS.md concise (ideally under 100 lines).
- If it exceeds 100 lines or becomes unnecessarily large,
  notify the user in chat and request manual review.
- Never truncate or delete potentially important progress information without approval.