# Antigravity Workflow & Native Review Guidelines

These rules govern how the agent handles code changes, file modifications, and approvals in this project.

## 1. Native Antigravity File Editing & Review Protocol
•⁠  ⁠*Use Standard File Tools Directly*: Always apply file changes using ⁠ edit_file ⁠ and ⁠ write_file ⁠ directly.
•⁠  ⁠*Never Bypass the IDE*: Never use background terminal scripts (e.g., ⁠ node script.js ⁠, PowerShell scripts) to modify workspace files, as this bypasses Antigravity's interactive ⁠ [Review] ⁠ diff engine.
•⁠  ⁠*Native Review Pill*: Calling ⁠ edit_file ⁠ / ⁠ write_file ⁠ allows Antigravity to automatically display the native diff review pill (⁠ X files changed > [Review] ⁠) in the chat UI.
•⁠  ⁠*User Decides (Accept or Reject): The user will review the differences across each modified file and click **Accept* or *Reject* in the Antigravity UI.
•⁠  ⁠*No Blocking Plan Artifacts*: Do not block normal code requests with custom markdown plan artifacts (⁠ RequestFeedback: true ⁠) unless the user explicitly asks for a ⁠ /plan ⁠.

## 2. No Automatic Commits
•⁠  ⁠The agent must *never* run ⁠ git commit ⁠ or mark changes as permanently approved on its own.
•⁠  ⁠All modified files must remain uncommitted in the working Detailsso the user can review git diffs.
•⁠  ⁠Only run ⁠ git commit ⁠ when the user explicitly provides a command or message asking to commit.

## 3. Post-Edit Summary
•⁠  ⁠Summarize which files were touched with clickable ⁠ file:/// ⁠ links.
•⁠  ⁠Prompt the user to review the changes using the Antigravity ⁠ [Review] ⁠ button.