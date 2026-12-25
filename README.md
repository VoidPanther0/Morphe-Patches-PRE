# Morphe Patches AI Skills

AI agent workspace for Android APK reverse engineering and Morphe 2.9.0+
patch development. Ships 3 focused agents, 3 modular skills with on-demand
references, the Morphe Patcher reference docs, and stdlib-only Python helpers.

Built for the [Morphe](https://morphe.software) ecosystem and the community
bundle catalog at [morphe-patches.software](https://morphe-patches.software).

## Install and maintain

Run inside the project that should receive the workspace:

```powershell
npx github:VoidPanther0/Morphe-Patches-SKILL
```

Pass a target folder to install elsewhere:

```powershell
npx github:VoidPanther0/Morphe-Patches-SKILL C:\path\to\project
```

Update an existing install (refreshes managed files, adds new skills,
prunes deleted managed files you did not edit, and leaves `patches/`,
`extensions/` and user workspaces untouched):

```powershell
npx github:VoidPanther0/Morphe-Patches-SKILL --update C:\path\to\project
```

Check the environment:

```powershell
npx github:VoidPanther0/Morphe-Patches-SKILL --doctor C:\path\to\project
```

`--doctor` requires Node 16.7+ and JDK 21+ and exits non-zero if either is
missing. It also reports `bin/morphe-cli.jar`, `jadx`, `apktool`, `adb` and
`python` for the full patching pipeline and marks missing optional tools as
warnings. Run it read-only; it never modifies the target.

### What installs where

`.opencode/` is the single canonical source. The CLI mirrors it and tracks
every managed file in `.morphe-skill-manifest.json`:

| Path | Used by |
|---|---|
| `.opencode/agents/` | OpenCode: `MorphePatcher`, `apk-analyst`, `patch-coder` |
| `.opencode/skills/` | Skills + `references/` |
| `.claude/skills/`, `.claude/agents/` | Claude Code mirrors |
| `.agents/skills/` | Codex and Gemini CLI mirror |
| `docs/` | Vendored Morphe Patcher documentation |
| `tools/` | Stdlib-only Python pipeline helpers |
| `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` | Root instructions (< 50 lines each) |

Update safety: managed files you edited are kept, intentional deletions stay
deleted, and files that stop shipping are removed only when unmodified.
Earlier manifests without hashes back up changed files to `.bak` before
refresh. An invalid manifest stops the run.

## Three-agent pipeline

```text
MorphePatcher (primary)
  -> apk-analyst (subagent, one per APK in parallel)
       recon + jadx/apktool/Blutter/native .so + target hunting
       -> workspace/<app>/targets.md
  -> patch-coder (subagent)
       reads targets.md + docs/ -> Kotlin fingerprints/patches/extensions/tests
       -> runs ./gradlew test and ./gradlew buildAndroid
  -> MorphePatcher verifies and commits on main
```

Drop APKs in the project and ask:

```text
Auto-pipeline: workspace/
Auto-pipeline: app1.apk, app2.apk, app3.apk
```

`MorphePatcher` dispatches up to 6 independent per-APK chains in parallel in
separate `workspace/<app>/` folders, serializing only Gradle builds, `adb
install` and `git commit`. A per-app failure is recorded without blocking the
others. `Update-app: <app> <new.apk>` re-anchors broken fingerprints through
`patch-coder` and `patch-maintenance`.

## Three ultra-lean skills

`SKILL.md` files stay short (frontmatter + numbered workflow + hard
anti-patterns); heavy recipes live in `references/` and load on demand.

| Skill | Scope | References |
|---|---|---|
| `apk-analysis` | Recon, decompilation, target hunting | `smali-tracing`, `flutter-blutter`, `native-so`, `security-bypass` |
| `morphe-patching` | Morphe 2.9.0+ fingerprints, hooks, extensions, tests | `fingerprints-and-hooks`, `extensions-and-options`, `universal-patterns`, `troubleshooting` |
| `patch-maintenance` | Update-app re-anchoring, releases, signing | `update-and-reanchor`, `release-and-signing` |

All shared examples use `com.example.app`; no third-party app packages or
app-specific patches ship here.

## Python helpers

```powershell
python tools/pipeline.py doctor
python tools/pipeline.py loop --package com.example.app --install --ab
python tools/verify.py --all
```

`pipeline.py` checks environment readiness and the workspace layout (3 agents,
3 skills, `docs/`), then runs build -> static gate -> apply -> install -> A/B.
See `tools/README.md` for intake, Blutter staging, fingerprint checks, split
patching, device A/B and the pre-commit gate.

## Token Efficiency (Tool-First)

- Always run `python tools/*.py` helpers instead of raw `jadx`, `apktool`, or
  verbose `./gradlew` commands when a helper exists (`pipeline.py`,
  `auto_extract.py`, `dexcheck.py`, `fingerprints.py`, `verify.py`).
- Never read entire decompiled files or full build logs into context; read
  only targeted line ranges or compact script summaries.
- Never dump raw bulk stdout/files when a `tools/` script can filter,
  summarize, or verify the result.

## Requirements

- Node.js 16.7+ (`npx` ships with it).
- JDK 21+ for Morphe builds.
- `bin/morphe-cli.jar`, `jadx` and `apktool` for the full pipeline.
- `adb` (or `jadb`) for optional device install and launch verification.
- Python 3.10+ for the `tools/` helpers.
- One agent tool that reads the layout: OpenCode, Claude Code, Codex CLI or
  Gemini CLI.

## Credits and contributing

See [CREDITS.md](CREDITS.md) for attribution and the educational/research
disclaimer, and [CONTRIBUTING.md](CONTRIBUTING.md) for the `main`-only
workflow and test commands.
