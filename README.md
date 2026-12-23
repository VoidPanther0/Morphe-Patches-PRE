# Morphe Patches AI Skills

Two skills for Android APK reverse engineering and Morphe patch development,
plus the agent definitions and steering notes that use them.

## Install into a project

Run inside the project that should receive the workspace:

```powershell
npx github:VoidPanther0/Morphe-Patches-SKILL
```

Or pass the target folder:

```powershell
npx github:VoidPanther0/Morphe-Patches-SKILL C:\path\to\project
```

It installs `.agents/`, `.ai/`, `AGENTS.md`, `CLAUDE.md` and `GEMINI.md`, then
mirrors the workspace where each tool looks for it:

| Path | Used by |
|---|---|
| `.agents/skills/`, `.agents/agents/` | The workspace itself |
| `.opencode/skills/`, `.opencode/agents/` | OpenCode |
| `.claude/skills/` | Claude Code |
| `.claude/agents/` | Claude Code subagents |

Omit the target to install into the current directory.

## Skills included

| Skill | What it does |
|---|---|
| `apk-reverse-engineer` | Decompiles an APK, traces obfuscated code and finds the exact class, method and smali instructions a patch must target. |
| `morphe-patch-builder` | Writes Morphe 2.9.0 fingerprints and Kotlin patches, extension hooks and compatibility constants. |

Both live in `.agents/skills/<skill>/SKILL.md`.

## Requirements

- Node.js 16.7 or newer (`npx` ships with it).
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
