# 👋🧩 Morphe Patches

Morphe patch repository for apps I use.

## ❓ About

Patches for apps I like, built on the [Morphe Patches template](https://github.com/MorpheApp/morphe-patches-template).

### How to use these patches

Click the button below, or manually add this repo url to Morphe Manager: https://github.com/VoidPanther0/Morphe-Patches-PRE

<a href="https://morphe.software/add-source?github=VoidPanther0/Morphe-Patches-PRE">
  <img src=".github/assets/add-to-morphe.svg" alt="Add to Morphe" height="48">
</a>

## 📚 Documentation

- [Morphe development](docs/morphe-development/README.md) → environment setup, signing
- [Troubleshooting and FAQ](docs/morphe-resources/troubleshooting_questions.md)
- [Morphe Patcher docs](docs/README.md) → creating patches and fingerprints

## 🤖 AI Patching Workspace

This repository is also a self-contained, multi-agent APK patching workspace.
It runs locally or with any agent that can read files and execute shell
commands.

### Quick start

```bash
cp .env.example .env          # fill in tokens, never commit .env
./scripts/setup-cli.sh        # JDK check + bin/morphe-cli.jar
mkdir -p analysis/<app>       # per-app output
```

Drop an APK in the workspace, then start with the `orchestrator` agent in
`.ai/agents/orchestrator.md`.

### Pipeline

```text
recon -> decompile -> hunt targets -> write patch -> build + deploy
```

| Stage | Agent | Output |
|---|---|---|
| Route | `orchestrator` | Next-stage handoff |
| Recon | `apk-recon` | `analysis/<app>/notes/recon.md` |
| Decompile | `apk-decompiler` | `analysis/<app>/decompiled/`, `analysis/<app>/smali/` |
| Hunt | `target-hunter` | `analysis/<app>/notes/targets.md` |
| Write | `patch-writer` | `patches/src/main/kotlin/app/template/patches/...` |
| Deploy | `patch-deployer` | MPP, patched APK, `analysis/<app>/notes/deploy.md` |

### Where things live

| Path | Purpose |
|---|---|
| `.ai/agents/` | Canonical, tool-agnostic agent definitions |
| `.ai/steering/` | Gradle, smali, bypass-pattern and release guides |
| `.opencode/agents/` | OpenCode adapters for the six agents |
| `.opencode/skills/` | `apk-reverse-engineer` and `morphe-patch-builder` skills |
| `scripts/` | CLI setup and Kaggle remote decompilation |
| `analysis/` | Per-app decompiled code, notes and builds (ignored) |
| `workspace/` | General scratch space (ignored) |
| `_reference/` | Read-only reference clones (ignored) |
| `bin/` | Local Morphe CLI JAR (ignored) |

Claude Code enters through `CLAUDE.md`, Gemini CLI through `GEMINI.md`, and
OpenCode through `AGENTS.md` plus `.opencode/agents/`.

### Scripts

```bash
./scripts/setup-cli.sh
./scripts/remote-decompile.sh <direct-apk-url> [app-name] [--force]
```

Remote decompilation needs a Kaggle account, the `kaggle` CLI, and
`KAGGLE_API_TOKEN` plus `KAGGLE_KERNEL_ID` in `.env`.

### Working rules

- All work happens on `dev`. `main` is for stable releases.
- `analysis/`, `workspace/`, `_reference/`, `bin/`, APKs, JARs, keystores and
  `.env` are never committed.
- Generated release files are never edited by hand.
- Verify every patch with `./gradlew buildAndroid` before deployment.

## 🩹 Patches list

<!-- PATCHES_START -->
> **[v1.0.0](https://github.com/VoidPanther0/Morphe-Patches-PRE/releases/tag/v1.0.0)**&nbsp;&nbsp;&middot;&nbsp;&nbsp;`main`&nbsp;&nbsp;&middot;&nbsp;&nbsp;**1 patch** across **1 app**&nbsp;&nbsp;&middot;&nbsp;&nbsp;[Full details](PATCHES.md)

| # | App | Patches | Version | Package |
|---|---|---|---|---|
| 1 | [**XYZ app**](PATCHES.md#xyz-app-comexampleapp) | 1 | `2.0.0`, `1.0.2` | [`com.example.app`](https://play.google.com/store/apps/details?id=com.example.app) |
<!-- PATCHES_END -->

### 🛠️ Building locally

- Run `./gradlew buildAndroid`
- The built patches .mpp file is found in `patches/build/libs/patches-*.mpp`
- Patch the mpp file using [Morphe-Desktop](https://github.com/MorpheApp/morphe-desktop)
  like any other patch bundle.

See the [Morphe documentation](https://github.com/MorpheApp/morphe-documentation) for more information.

## 🙏 Credits & Inspiration

The multi-agent workspace layout was inspired by these public projects:

- [Paresh-Maheshwari/morphe-ai](https://github.com/Paresh-Maheshwari/morphe-ai)
- [killo431/morphe-ai](https://github.com/killo431/morphe-ai)
- [MorpheApp](https://github.com/MorpheApp) for Morphe Patcher, the patches
  template and the documentation

All agent definitions, steering guides, skills and scripts in this repository
are original text written for this project.

## 📜 License

Morphe Patches are licensed under the [GNU General Public License v3.0](LICENSE)
