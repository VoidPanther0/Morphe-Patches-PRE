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

It installs `.opencode/`, `.ai/`, `docs/`, `tools/`, `AGENTS.md`,
`CHANGELOG.md`, `CLAUDE.md` and `GEMINI.md`, then mirrors the workspace where
each tool looks for it:

| Path | Used by |
|---|---|
| `.opencode/skills/`, `.opencode/agents/` | The workspace itself and OpenCode |
| `.ai/agents/`, `.ai/steering/` | Canonical agent definitions and guides |
| `docs/` | Morphe Patcher reference documentation |
| `tools/` | Stdlib-only Python helpers for intake, fingerprints, patching, device A/B and verification |
| `.claude/skills/` | Claude Code |
| `.claude/agents/` | Claude Code subagents |

Omit the target to install into the current directory.

### Update an existing workspace

Refresh the managed skill/agent files without touching patch or extension code:

```powershell
npx github:VoidPanther0/Morphe-Patches-SKILL --update C:\path\to\project
```

`--update` only refreshes entries that already exist. It never adds new files
and never writes to `patches/` or `extensions/`.

### Check prerequisites

```powershell
npx github:VoidPanther0/Morphe-Patches-SKILL --doctor C:\path\to\project
```

`--doctor` checks Node 16.7+, Java/JDK, `bin/morphe-cli.jar`, `jadx`,
`apktool`, `adb` and `python`. It is read-only and exits non-zero when a
required check fails.

The installed `tools/` helpers cover the deeper loop. Run:

```powershell
python tools/pipeline.py doctor
python tools/pipeline.py loop --package <package> --install --ab
```

See `tools/README.md` for intake, blutter staging, fingerprint checks, split
patching, device A/B and the pre-commit gate.

### Run the autonomous pipeline

Drop one or more APKs, APKMs or XAPKs in the project and send this to the
MorphePatcher agent:

```text
Auto-pipeline: analysis/myapp/app.apk
Auto-pipeline: workspace/
Auto-pipeline: app1.apk, app2.apk, app3.apk
```

Or start it from the OpenCode CLI:

```powershell
opencode run "Auto-pipeline: workspace/"
```

MorphePatcher processes each app sequentially through
`apk-recon -> apk-decompiler -> target-hunter -> patch-writer -> smoke-test and build -> cleanup`
and only pauses on a failed gate or a critical ambiguity. A per-app failure is
recorded and the batch moves on unless the failure is global. Add "deploy" to
the request when you also want the APK patched, installed and committed.

### Update an existing app

```text
Update-app: myapp C:\downloads\myapp-2.3.0.apk
```

Update-app first runs the existing fingerprints and smoke tests against the new
APK. If they still resolve, it only appends the new version to compatibility. If
a fingerprint broke, it decompiles the affected classes, re-anchors the
fingerprint, verifies offsets, then runs `./gradlew test` and
`./gradlew buildAndroid`.

After a successful app build and verification, temporary decompiled output and
dry-run APKs are cleaned up automatically. Notes such as `recon.md`,
`targets.md` and `deploy.md` are kept. See
`.ai/steering/14-workspace-cleanup.md`.

## Skills included

| Skill | What it does |
|---|---|
| `apk-reverse-engineer` | Decompiles an APK, traces obfuscated code and finds the exact class, method and smali instructions a patch must target. |
| `morphe-patch-builder` | Writes Morphe 2.9.0 fingerprints and Kotlin patches, extension hooks and compatibility constants. |

Both live in `.opencode/skills/<skill>/SKILL.md` and reference the docs in
`docs/` for Morphe Patcher APIs, fingerprinting and conventions.

## Requirements

- Node.js 16.7 or newer (`npx` ships with it).
- JDK 21 or newer for Morphe builds.
- `bin/morphe-cli.jar`, `jadx` and `apktool` for the full pipeline. Check with
  `--doctor`.
- `adb` (or `jadb`) for optional device install and launch verification.
- Python 3 for the `tools/` helpers.
- One agent tool that reads the structure: OpenCode, Claude Code, Codex CLI or
  Gemini CLI.

## Agents and steering

The repository also contains the agent definitions and shared notes used by this
workspace:

| Path | Contents |
|---|---|
| `.ai/agents/` | Canonical agent definitions: `MorphePatcher`, `apk-recon`, `apk-decompiler`, `target-hunter`, `patch-writer`, `patch-deployer` |
| `.ai/steering/` | Engineering guides for Gradle, smali, bypass patterns, Git, Morphe ecosystem tools, multi-runtime patching and advanced patch patterns |
| `.opencode/agents/` | OpenCode adapters for the same agents |
| `.opencode/skills/` | Skills with their `docs/` references |
| `tools/` | Stdlib-only Python helpers for intake, fingerprints, patching, device A/B and verification |
| `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` | Instructions read by OpenCode/Codex, Claude Code and Gemini CLI |
| `docs/` | Morphe Patcher, development and troubleshooting documentation |

The skills pipeline:

```text
recon -> decompile -> hunt targets -> write patch -> build + deploy
```

## Credits & Attribution

This workspace builds on MorpheApp projects and community Morphe patch
repositories. See [CREDITS.md](CREDITS.md) for the full attribution, ported-code
notes and the educational/research disclaimer.

It distributes only AI agent instructions, documentation and local helper
scripts: no APKs, no copyrighted binaries and no circumvention keys. It is
unaffiliated with MorpheApp or any app developer.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the `main`-only workflow, testing
commands and commit rules.
