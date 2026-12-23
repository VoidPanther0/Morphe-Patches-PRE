# AI Workspace Install Guide

Adds the APK reverse-engineering and Morphe patch-building AI workspace to a
[Morphe patches template](https://github.com/MorpheApp/morphe-patches-template)
checkout: 2 skills, 6 agents and the shared steering notes.

## What you get

| Part | What it does |
|---|---|
| `apk-reverse-engineer` skill | Decompiles an APK, traces obfuscated code and finds the exact class, method and smali instructions a patch must target. |
| `morphe-patch-builder` skill | Writes Morphe 2.9.0 fingerprints and Kotlin patches, extension hooks and compatibility constants. |
| 6 agents | `orchestrator`, `apk-recon`, `apk-decompiler`, `target-hunter`, `patch-writer`, `patch-deployer` - the recon-to-deploy pipeline. |
| Steering notes | Engineering guides in `.ai/steering/` for Gradle setup, smali, fingerprinting, bypass patterns and Git. |

## Requirements

- Git
- PowerShell 5.1+ (Windows) or `pwsh` (Linux/macOS)
- Node.js 18+ only if you install a tool with npm
- At least one agent tool below, plus an account or API key for it

## Step 1: Install your agent tool

Install one or more. OpenCode is the default for this workspace because it reads
`.opencode/skills` and `.opencode/agents` directly.

Install every CLI at once (PowerShell, Node.js required for the npm lines):

```powershell
npm install -g @opencode/cli; irm https://claude.ai/install.ps1 | iex; powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"; npm install -g @google/gemini-cli; irm https://antigravity.google/cli/install.ps1 | iex
```

Prefer one tool? Use its section below.

### OpenCode

```powershell
npm install -g @opencode/cli
```

macOS/Linux alternative:

```bash
curl -fsSL https://opencode.ai/v2/install | bash
```

What it can do: terminal, desktop and web coding agent. Reads `AGENTS.md`,
loads project skills and agents from `.opencode/`, runs subagents, connects MCP
servers and supports permission controls. On Windows, winget/choco/scoop are not
supported; use npm or the standalone ZIP from <https://opencode.ai/docs>.

### Claude Code

Windows PowerShell:

```powershell
irm https://claude.ai/install.ps1 | iex
```

macOS/Linux/WSL:

```bash
curl -fsSL https://claude.ai/install.sh | bash
```

What it can do: Anthropic's terminal coding agent. Reads `CLAUDE.md`, supports
plugins and skills, and runs natively on Windows or inside WSL. Needs a paid
Claude plan or API access.

### Codex CLI

Windows PowerShell:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"
```

macOS/Linux:

```bash
curl -fsSL https://chatgpt.com/codex/install.sh | sh
```

npm alternative:

```bash
npm install -g @openai/codex
```

What it can do: OpenAI's terminal agent. Reads `AGENTS.md`, edits and runs code
in your repository, supports sandbox/permission modes, `codex exec` for scripts
and CI, code review, image inputs, MCP and subagents.

### Gemini CLI

```powershell
npm install -g @google/gemini-cli
```

Or run without installing:

```bash
npx @google/gemini-cli
```

What it can do: Google's open-source terminal agent. Reads `GEMINI.md`,
supports MCP servers, headless mode and extensions. Current docs focus it on
Gemini Code Assist Standard/Enterprise; for free or Google AI Pro/Ultra access,
Google points users to Antigravity CLI.

### Antigravity (Google)

Antigravity CLI on Windows PowerShell:

```powershell
irm https://antigravity.google/cli/install.ps1 | iex
```

macOS/Linux:

```bash
curl -fsSL https://antigravity.google/cli/install.sh | bash
```

The desktop app and IDE are separate downloads at
<https://antigravity.google/download>.

What it can do: Google's agentic app, IDE and CLI (`agy`). The CLI gives you
subagent workflows, slash commands for skills/MCP/hooks, configurable
permissions and themes, and runs in the terminal next to your codebase.

## Step 2: Install all skills and agents (one command)

This single command installs every skill, every agent, the steering notes and
the instruction files into a template checkout:

```powershell
git clone https://github.com/MorpheApp/morphe-patches-template.git; cd morphe-patches-template; irm https://raw.githubusercontent.com/VoidPanther0/Morphe-Patches-PRE/main/scripts/install-ai-workspace.ps1 | iex
```

Already inside a template checkout? Run only the installer:

```powershell
irm https://raw.githubusercontent.com/VoidPanther0/Morphe-Patches-PRE/main/scripts/install-ai-workspace.ps1 | iex
```

Re-run the same command to update. Existing workspace files are overwritten;
the template's Gradle files are not touched.

The installer is verified by the `Verify installer` GitHub workflow on Windows
and Linux whenever the script changes.

## What gets installed

| Path | Contents |
|---|---|
| `.ai/agents/` | Canonical agent definitions |
| `.ai/steering/` | Engineering guides |
| `.opencode/agents/` | OpenCode agent adapters |
| `.opencode/skills/` | `apk-reverse-engineer`, `morphe-patch-builder` |
| `scripts/` | Morphe CLI setup, remote decompilation, this installer |
| `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` | Agent instructions |

The installer checks for `settings.gradle.kts` before copying, so it refuses to
run outside a Morphe template checkout.

## Included agents

The 6 agents are installed with the workspace; there is nothing separate to
install. In OpenCode they are available from `.opencode/agents/`.

| Agent | Job |
|---|---|
| `orchestrator` | Checks the analysis state and routes to the next stage. |
| `apk-recon` | Identifies the APK and writes package, version, ABI and protection notes. |
| `apk-decompiler` | Decompiles Java with jadx and smali with baksmali. |
| `target-hunter` | Finds target methods with `rg` and verifies them in smali. |
| `patch-writer` | Writes fingerprints and Kotlin patches from the target notes. |
| `patch-deployer` | Builds the patches, patches the APK and verifies with `adb`. |

Pipeline:

```text
recon -> decompile -> hunt targets -> write patch -> build + deploy
```

## Step 3: Load a skill

1. Open the template folder in your agent tool.
2. In OpenCode, load a skill with the `skill` tool:
   - `apk-reverse-engineer` for APK analysis and target hunting.
   - `morphe-patch-builder` for fingerprint and patch code.

Other tools read the shared instructions instead: Claude Code reads
`CLAUDE.md`, Codex and OpenCode read `AGENTS.md`, and Gemini CLI reads
`GEMINI.md`. The `.opencode/skills` format is OpenCode-specific; other tools use
their own skills/plugins setup.

## Optional: helper environment

The decompilation and CLI scripts read `.env`. Create it in the template root
with only the values you use:

```bash
KAGGLE_API_TOKEN=
KAGGLE_KERNEL_ID=
GITHUB_TOKEN=
```

Never commit `.env`, APKs, decompiled output or signing keys.

## Troubleshooting

If PowerShell blocks a script, allow it for the current session only:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
```

If Git is missing, install it from <https://git-scm.com/downloads> and reopen
the terminal.
