# OpenCode V2 TUI statusline

A portable OpenCode TUI plugin showing the working directory, Git branch, provider/model and selected variant, Ready/Working state, permission mode, and session title. OpenCode continues to render its own context-usage and command hints.

Add this repository directory to the `plugins` list in `cli.json`. The plugin reads the active session and repository from the OpenCode TUI context, reads `session.permissions` from CLI configuration, and resolves the home directory dynamically.
