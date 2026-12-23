# Morphe Patches AI Skills

Two skills for Android APK reverse engineering and Morphe patch development,
plus the agent definitions and steering notes that use them.

## Install into a project

From a clone of this repository, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1 -Target C:\path\to\project
```

From anywhere, clone once and run the script with its full path:

```powershell
git clone https://github.com/VoidPanther0/Morphe-Patches-SKILL.git "$env:TEMP\Morphe-Patches-SKILL"
powershell -ExecutionPolicy Bypass -File "$env:TEMP\Morphe-Patches-SKILL\install.ps1" -Target C:\path\to\project
```

The script copies `.ai/`, `.agents/`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` and
`install.ps1` (not `README.md` or `.git/`), then mirrors the workspace where each
tool looks for it:

| Path | Used by |
|---|---|
| `.agents/skills/`, `.agents/agents/` | The workspace itself |
| `.opencode/skills/`, `.opencode/agents/` | OpenCode |
| `.claude/skills/` | Claude Code |
| `.claude/agents/` | Claude Code subagents |

Omit `-Target` to install into the current directory.

## Skills included

| Skill | What it does |
|---|---|
| `apk-reverse-engineer` | Decompiles an APK, traces obfuscated code and finds the exact class, method and smali instructions a patch must target. |
| `morphe-patch-builder` | Writes Morphe 2.9.0 fingerprints and Kotlin patches, extension hooks and compatibility constants. |

Both live in `.agents/skills/<skill>/SKILL.md`.

## Requirements

- PowerShell 5.1+ on Windows, or PowerShell 7+ elsewhere.
- One agent tool that reads the structure: OpenCode, Claude Code, Codex CLI or
  Gemini CLI.

## Agents and steering

The repository also contains the agent definitions and shared notes used by this
workspace:

| Path | Contents |
|---|---|
| `.ai/agents/` | Canonical agent definitions: `orchestrator`, `apk-recon`, `apk-decompiler`, `target-hunter`, `patch-writer`, `patch-deployer` |
| `.ai/steering/` | Engineering guides for Gradle setup, smali and fingerprinting, bypass patterns and Git |
| `.agents/agents/` | OpenCode adapters for the same agents |
| `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` | Instructions read by OpenCode/Codex, Claude Code and Gemini CLI |

The skills pipeline:

```text
recon -> decompile -> hunt targets -> write patch -> build + deploy
```
