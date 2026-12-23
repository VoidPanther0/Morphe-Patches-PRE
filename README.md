# Morphe Patches AI Skills

Two skills for Android APK reverse engineering and Morphe patch development,
installed with the [Skills CLI](https://skills.sh/).

## Install all skills

```bash
npx skills add VoidPanther0/Morphe-Patches-SKILL --all
```

`--all` installs every skill to every detected agent without prompts. To pick
skills or agents interactively, drop `--all`:

```bash
npx skills add VoidPanther0/Morphe-Patches-SKILL
```

Install globally instead of into the current project:

```bash
npx skills add VoidPanther0/Morphe-Patches-SKILL --all -g
```

## Skills included

| Skill | What it does |
|---|---|
| `apk-reverse-engineer` | Decompiles an APK, traces obfuscated code and finds the exact class, method and smali instructions a patch must target. |
| `morphe-patch-builder` | Writes Morphe 2.9.0 fingerprints and Kotlin patches, extension hooks and compatibility constants. |

Both live in `.opencode/skills/<skill>/SKILL.md`.

## Requirements

- Node.js 18+ (for `npx`)
- One agent tool that supports skills: OpenCode, Claude Code, Codex CLI, Gemini CLI or Antigravity

## Use a skill without installing

```bash
npx skills use VoidPanther0/Morphe-Patches-SKILL@apk-reverse-engineer
```

## Update installed skills

```bash
npx skills update
```

## Agents and steering

The repository also contains the agent definitions and shared notes used by this
workspace:

| Path | Contents |
|---|---|
| `.ai/agents/` | Canonical agent definitions: `orchestrator`, `apk-recon`, `apk-decompiler`, `target-hunter`, `patch-writer`, `patch-deployer` |
| `.ai/steering/` | Engineering guides for Gradle setup, smali and fingerprinting, bypass patterns and Git |
| `.opencode/agents/` | OpenCode adapters for the same agents |
| `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` | Instructions read by OpenCode/Codex, Claude Code and Gemini CLI |

The skills pipeline:

```text
recon -> decompile -> hunt targets -> write patch -> build + deploy
```
