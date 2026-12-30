# Gluebot VS Code Extension

A standalone, zero-monorepo-dependency **VS Code / Cursor / Antigravity IDE** extension for flat-file markdown boards managed by [Gluebot](../../tools/gluebot/README.md).

## Features

- **Activity Bar → Gluebot → Board** (`gluebot.board`): Proposals, Approvals, Blocked, Active Blockers, Backlog, In Progress, Done, Archive, Rejected.
- **Auto-discovery**: Finds `.gluebot/`, `.board/`, `board/`, or `tools/planner/board/` automatically (override with `gluebot.boardDir`).
- **Context-menu & toolbar actions**: New proposal modal, promote/reject/delete proposal, move/archive/restore/delete task, set priority, toggle approval, filter board, and **Start role session…** (`scout`, `pm`, `supervisor`, `build`, `review`, `architect`).
- **Live refresh**: Watches markdown files under the board directory via `vscode.workspace.fs` (works locally and in WSL remote workspaces).

## MCP setup

Point your IDE's MCP config at the `gluebot` CLI binary (`boxes/tools/gluebot`):

```json
{
  "mcpServers": {
    "gluebot": {
      "command": "gluebot",
      "args": ["mcp"]
    }
  }
}
```

## Build & Package

```bash
cd boxes/extensions/gluebot
bun install
bun run typecheck
bun run compile
bun run package
```

Install the generated `gluebot-vscode-*.vsix` via **Install from VSIX…** in VS Code, Cursor, or Antigravity IDE.
