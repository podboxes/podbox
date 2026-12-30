# gluebot

A dead-simple, single-binary **flat-file agent board + workflow roles + stdio MCP server** written in [Blood](https://github.com/anomalyco/blood).

No database. No SaaS. Plain markdown files with YAML frontmatter committed straight to your repo.

https://boxes.podbox.io/install/gluebot/

## Install

```sh
curl -fsSL https://boxes.podbox.io/install/gluebot | sh
```

*(Or directly from GitHub: `curl -fsSL https://raw.githubusercontent.com/podboxes/podbox/refs/heads/main/boxes/tools/gluebot/install.sh | sh`.)*

Installs to `~/.local/bin/gluebot` (or `/usr/local/bin/gluebot` when run as root). Override with `GLUEBOT_INSTALL_DIR` or pin a release with `GLUEBOT_VERSION=1.0.0-beta.1`.

To update an existing installation:

```sh
gluebot upgrade
```

*(Alias: `gluebot update`. Pass `--version <VER>` to pin a specific release.)*

## Core idea: folder location is the permission model

```text
proposals/  ──pm──►  backlog/  ──supervisor──►  in-progress/  ──build──►  done/
   ▲                                                │
 scout (enhancement | defect)                     review (adversarial verify)
```

| Role | What it does |
| --- | --- |
| `scout` | Read-only scan (`enhancement` or `defect` mode). Files evidence-backed `PROP-*` proposals. |
| `pm` | Triages open proposals into prioritized backlog tasks (`promote`), `proposals/rejected/` (`reject`), or defers. |
| `supervisor` | Picks the highest-priority eligible lane, claims up to 8 tasks, spawns parallel `build` workers, reconciles every task out of `in-progress/`, and passes the baton. |
| `build` | Executes **one** locked task (or attached bug) strictly to its Definition of Done with automated tests. |
| `review` | Adversarial verification pass over a diff or completed batch; outputs `PASS` or files defect `PROP-*` proposals. |
| `architect` | Orchestrates one bounded R&D cycle: `scout` → `pm` → `supervisor` → `review`. |

## Initialize a repo

```sh
gluebot init
```

Scaffolds:
- `.gluebot/` (`proposals/`, `proposals/promoted/`, `proposals/rejected/`, `backlog/`, `in-progress/`, `done/`, `archive/`, `lanes.md`, `state.md`, `_TEMPLATE.md`)
- `.gluebot.toml`
- Agent skills/rules (`.agents/skills/`, `.claude/skills/`, `.cursor/rules/gluebot.mdc`)

Use `--agents skills|claude|cursor|none` to pick a subset, or `--board <dir>` to customize the board path.

Without `.gluebot.toml`, `gluebot` auto-discovers `.gluebot/`, `.board/`, `board/`, and `tools/planner/board/`.

## Connect via MCP

Every MCP client gets **all 6 role prompts** (`/scout`, `/pm`, `/supervisor`, `/build`, `/review`, `/architect`), **10 atomic board tools**, and **4 live resources** over stdio.

### Claude Code
```sh
claude mcp add gluebot -- gluebot mcp
```

### Cursor (`.cursor/mcp.json`) / Windsurf / Antigravity / VS Code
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

### Gemini CLI (`.gemini/settings.json`)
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

## CLI reference

| Command | Description |
| --- | --- |
| `gluebot init [--root DIR] [--board DIR] [--agents all\|skills\|claude\|cursor\|none] [--lanes a,b,c]` | Scaffold board, config, and agent skill/rule files |
| `gluebot status [--root DIR] [--json]` | Show counts and supervisor `next_pick` |
| `gluebot list [--root DIR] [--section S] [--lane L] [--priority P] [--eligible] [--json]` | Filter and list proposals/tasks |
| `gluebot next-id <PROP\|TASK> [--root DIR]` | Scan all 7 folders and print the next safe ID |
| `gluebot lint [--root DIR] [--fix]` | Lint (and optionally auto-fix) frontmatter, IDs, statuses, lanes, and stale proposals |
| `gluebot prompt <role> [--root DIR] [--focus TEXT]` | Print a parameterized role prompt to stdout |
| `gluebot mcp [--root DIR]` | Run the stdio MCP server |
| `gluebot upgrade [--version VER]` | Upgrade `gluebot` in place via the official installer (alias: `update`) |

## MCP tools

- `board_status`
- `list_items`
- `get_item`
- `create_proposal`
- `promote_proposal` *(archives source to `proposals/promoted/` and removes original)*
- `reject_proposal` *(moves source to `proposals/rejected/`)*
- `claim_task` *(refuses if blocked)*
- `complete_task` *(refuses unchecked DoD unless `force: true`; clears downstream `blocked_by`)*
- `return_task`
- `lint_board`

## MCP resources

- `gluebot://status` — live JSON board snapshot
- `gluebot://lanes` — live `lanes.md`
- `gluebot://state` — live `state.md`
- `gluebot://pipeline` — folder-permission model & role matrix

## Local Development

Requires [Blood](https://blood-lang.org) 0.0.27+ and Clang 16+:

```sh
curl -fsSL https://blood-lang.org/install.sh | sh
export PATH="$HOME/.blood/bin:$PATH"
```

From `boxes/tools/gluebot`:

```sh
blood test                       # run full test suite (native; required for host-effect tests)
blood build -o target/gluebot    # compile binary
./target/gluebot --version
```

To install your local build globally while iterating:

```sh
sudo ln -sf "$(pwd)/target/gluebot" /usr/local/bin/gluebot
```

Releases are triggered automatically when `version` in `package.blood` is bumped and pushed to `main` (see [release-gluebot.yml](../../../.github/workflows/release-gluebot.yml)), which also regenerates `version.blood` before building.
