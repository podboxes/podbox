# podbox

Boxes full of useful things. A monorepo of standalone tools, editor extensions, and apps by [Posey Labs](https://github.com/podboxes/podbox).

## Repository Layout

```text
podbox/
├── apps/                  # Applications (coming soon)
└── boxes/
    ├── tools/
    │   └── gluebot/       # Single-binary flat-file agent board, workflow roles & stdio MCP server (Blood)
    └── extensions/
        └── gluebot/       # Gluebot extension for VS Code, Cursor, and Antigravity IDE
```

## Boxes

| Box | Path | Description |
| --- | --- | --- |
| **gluebot** | [`boxes/tools/gluebot`](boxes/tools/gluebot) | Flat-file markdown agent board, 6 workflow roles, and stdio MCP server written in Blood. |
| **gluebot-vscode** | [`boxes/extensions/gluebot`](boxes/extensions/gluebot) | VS Code / Cursor / Antigravity extension for browsing and managing `.board/`, `board/`, or `tools/planner/board/`. |

## Development

Prerequisites:
- [Bun](https://bun.sh) (`1.4.5+`) for JS/TS workspaces and Turbo orchestration
- [Blood](https://blood-lang.org) (`0.0.27+`) and Clang `16+` for Blood tools under `boxes/tools/`

```sh
bun install
```

Formatting and linting are handled with [Biome](https://biomejs.dev) (configured in `biome.json`).

For box-specific setup, testing, and release instructions, see each box's own `README.md`.

## Releases

- **gluebot CLI:** Bumping `version` in [`boxes/tools/gluebot/package.blood`](boxes/tools/gluebot/package.blood) and pushing to `main` automatically tags `gluebot-v<version>`, runs tests, builds release binaries for Linux and macOS, and publishes a GitHub Release via [`.github/workflows/release-gluebot.yml`](.github/workflows/release-gluebot.yml).

## License

[AGPL-3.0](LICENSE) © Posey Labs (`code@posey.ai`)
