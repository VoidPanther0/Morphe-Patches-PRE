# Morphe Patches AI Skills

Two core skills and four specialized skills for Android APK reverse
engineering and Morphe patch development, plus the agent definitions and
steering notes that use them.

Built for the [Morphe](https://morphe.software) ecosystem and the community
bundle catalog at [morphe-patches.software](https://morphe-patches.software)
(900+ bundles indexed).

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
`CLAUDE.md` and `GEMINI.md`, writes `.morphe-skill-manifest.json`, then
mirrors the workspace where each tool looks for it:

| Path | Used by |
|---|---|
| `.opencode/skills/`, `.opencode/agents/` | The workspace itself and OpenCode |
| `.ai/agents/`, `.ai/steering/` | Canonical agent definitions and guides |
| `docs/` | Morphe Patcher reference documentation |
| `tools/` | Stdlib-only Python helpers for intake, fingerprints, patching, device A/B and verification |
| `.claude/skills/`, `.claude/agents/` | Claude Code |
| `.agents/skills/` | Codex and Gemini CLI |
| `.morphe-skill-manifest.json` | Tracks managed files for safe updates |

Omit the target to install into the current directory.

### Update an existing workspace

Refresh the managed skill/agent files without touching patch or extension code:

```powershell
npx github:VoidPanther0/Morphe-Patches-SKILL --update C:\path\to\project
```

`--update` uses `.morphe-skill-manifest.json` to refresh managed files and add
new managed skills and references under `.opencode/`, `.ai/`, `docs/` and
`tools/`. It skips files it did not install and never writes to `patches/`,
`extensions/` or user workspaces.

- Managed files that you edited are kept, not overwritten.
- For installs made before version 1.1.0, a changed file is copied to `.bak`
  before it is refreshed.
- Files that no longer ship are removed only if you have not edited them.
- An invalid manifest stops the run.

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
Auto-pipeline: workspace/myapp/app.apk
Auto-pipeline: workspace/
Auto-pipeline: app1.apk, app2.apk, app3.apk
```

Or start it from the OpenCode CLI:

```powershell
opencode run "Auto-pipeline: workspace/"
```

MorphePatcher dispatches **N parallel subagent workers in a single turn** (one
dedicated worker per APK/XAPK, up to 6 concurrent apps), each running
`Stage 1 (parallel apk-recon + apk-decompiler) -> target-hunter -> patch-writer -> smoke-test and build -> cleanup`
independently in `workspace/<app_slug>/` (serializing only `./gradlew`,
`adb install`, and `git commit` via lightweight file locks). It only pauses on a
failed gate or a critical ambiguity. A per-app failure is recorded without
blocking other parallel workers unless the failure is global. Add "deploy" to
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

| Skill | Scope | What it does |
|---|---|---|
| `apk-reverse-engineer` | Core | Decompiles Java/Kotlin APK code, traces obfuscated code and finds the exact class, method and smali instructions a patch must target. |
| `morphe-patch-builder` | Core | Writes Morphe 2.9.0 fingerprints, Kotlin patches, bytecode hooks and compatibility constants. |
| `flutter-blutter-re` | Specialized | Blutter staging, Dart snapshot analysis and byte-asserted ARM64 native patching when `libapp.so` / `libflutter.so` / `flutter_assets` are detected. |
| `morphe-extension-dev` | Specialized | Kotlin/Java extensions, settings and resource hooks, and R8/ProGuard keep rules. |
| `fingerprint-maintainer` | Specialized | Fast re-anchoring of broken fingerprints during `Update-app`. |
| `native-so-patching` | Specialized | Build-time and runtime (app-private-storage) binary patching of plain native `.so` libraries, preserving TLS pinning. |

Each lives in `.opencode/skills/<skill>/SKILL.md` (specialized skills also have
`references/`) and is mirrored to `.claude/skills/` and `.agents/skills/`.
Core skills load for every app; specialized skills load only when the target
APK or task triggers them.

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
| `.ai/steering/` | Engineering guides (01-18): Gradle/setup, smali/fingerprints, bypass patterns, Git/releases, app indexing, Morphe ecosystem tools, multi-runtime/native patching, advanced patterns, recipes, smoke testing/provenance, declutter, regional/split apps, batch/update workflows, workspace cleanup, release bundle/verification, community bundle index, common patch catalog |
| `.opencode/agents/` | OpenCode adapters for the same agents |
| `.opencode/skills/` | Skills and their `references/` files |
| `tools/` | Stdlib-only Python helpers for intake, fingerprints, patching, device A/B and verification |
| `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` | Instructions read by OpenCode/Codex, Claude Code and Gemini CLI |
| `docs/` | Morphe Patcher, development and troubleshooting documentation |

The skills pipeline:

```text
recon -> decompile -> hunt targets -> write patch -> build + deploy
```

## Community ecosystem

- Browse community bundles: [morphe-patches.software](https://morphe-patches.software/#bundles:updated)
- Add a bundle to Morphe Manager: `https://morphe.software/add-source?github=<owner>/<repo>`
- Official Morphe projects: [MorpheApp](https://github.com/MorpheApp)
- Official patch template: [MorpheApp/morphe-patches-template](https://github.com/MorpheApp/morphe-patches-template)

## Credits & Attribution

This workspace builds on MorpheApp projects and community Morphe patch
repositories indexed across the Morphe ecosystem. See [CREDITS.md](CREDITS.md)
for full attribution, ported-code notes and the educational/research disclaimer.

It distributes only AI agent instructions, documentation and local helper
scripts: no APKs, no copyrighted binaries and no circumvention keys. It is
unaffiliated with MorpheApp or any app developer.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the `main`-only workflow, testing
commands and commit rules.
