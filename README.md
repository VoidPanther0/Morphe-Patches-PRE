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

<!-- Do not modify this section by hand. The patch list is generated when release.yml creates a new release.
     
     This section shows one row for each app. The details of each patch are in PATCHES.md,
     which is generated at the same time.

     If you wish to manually keep this list updated then remove the PATCHES_START and PATCHES_END 
     comment blocks entirely. -->

#### A list of your patches will automatically be shown here after your first patches release is created.

&nbsp;

## 🚀 Getting development started

To start using this template, follow these steps:

1. [Setup](https://github.com/MorpheApp/morphe-documentation/blob/main/docs/morphe-development/README.md) your development environment.
2. [Create a new repository using this template](https://github.com/new?template_name=morphe-patches-template&template_owner=MorpheApp). Select create a new repository, and **enable 'Include all branches'** 
3. Enable "Allow GitHub Actions to create and approve pull requests" in your repo Settings > Actions > General > Workflow permissions
4. Update the [build.gradle.kts](patches/build.gradle.kts) file (Specifically, the 
   [group of the project](patches/build.gradle.kts#L1), and the [About](patches/build.gradle.kts#L6-L11))
5. Update the [README.md](README.md) file to be specific of your repo, and update the links in the [issue templates](.github/ISSUE_TEMPLATE).
6. Choose a name for your patches project. Keep in mind you must use a name that does not 
   imply authorship by the Morphe open source project. If unsure, then simply name these
   patches after yourself ("UserXYZ Morphe patches"). See the [NOTICE](NOTICE) for details. 
7. (Optional): Add `patches-bundle.png` to the project if you want a custom icon to show in
   Morphe Manager instead of your GitHub profile avatar.
8. (Optional): Set `INCLUDE_APP_ICONS = True` in [generate_patches_readme.py](.github/scripts/generate_patches_readme.py) to show app icons in the generated patches list.
9. (Optional): Sign your releases, so Morphe Manager refuses a release that was changed or swapped after you published it:
   1. Run `./gradlew generateSigningKey`. It creates `morphe-signing.pub` and `morphe-signing.key`.
   2. Commit `morphe-signing.pub`. Never commit `morphe-signing.key`, it is already ignored by git.
   3. Add the content of `morphe-signing.key` as the `MORPHE_SIGNING_KEY` secret in your repo
      Settings > Secrets and variables > Actions, then keep a backup of it somewhere safe and delete the file.

   Every release is signed from then on. If you lose the key or it leaks, create a new one the same way;
   users then have to confirm the new key in Morphe Manager before they get your next release.

10. Set up [AI issue triage](#-ai-issue-triage), or turn it off.

🎉 You are now ready to start creating patches!

## 🧑‍💻 Dev usage

To develop and release your Patches using this template:

- **Make all changes to the `dev` branch.**
- For local development work build your patches using the gradle task `./gradlew buildAndroid` to generate the mpp file found in `patches/build/libs/patches-*.mpp`. Apply your patches locally using Morphe Desktop tool like any other patch bundle.
- Always use [Semantic commit](https://kapeli.com/cheat_sheets/Semantic_Commits.docset/Contents/Resources/Documents/index) messages for commits. To keep it simple use only 3 commit message types: 
  - `feat: Added a new feature`
  - `fix: Some problem now fixed`
  - `chore: Random change you do not want in the user facing changelog`
- Commits of `fix:` and `feat:` will automatically generate new pre-releases and `chore:` will not create a new release.
- Users can apply your dev branch releases by enabling `pre-release` in Morphe Manager patch sources.
- When your dev branch is ready, and you want a stable release, merge dev branch to main (do not squash, and only merge).
- **Always use semantic release (release.yml)**. Do not manually upload or create releases by hand
  because many files must be updated and release.yml handles everything.

## 🤓 Tips
- See the [patcher documentation](https://github.com/MorpheApp/morphe-patcher/blob/main/docs/1_patcher_intro.md) for more examples of creating patches and fingerprints.
- Do not use AI to create new release scripts. The `release.yml` here already handles everything.
  If you need something custom with your releases then modify the existing `release.yml`
  and `.releaserc` instead of writing everything new from scratch.
- Do not manually edit or manually commit any generated files such as: `patches-list.json`,
  `patches-bundle.json`, `PATCHES.md`, `CHANGELOG.md`.  These files will be automatically updated by `release.yml`.
- Do not force push any semantic release commits as that will break all future releases.
  If you need to fix a broken release, it's always easiest to create a new release instead of 
  fixing an existing release.


## 🤖 AI issue triage

The [Issue triage](.github/workflows/issue_triage.yml) GitHub Action uses a free [OpenRouter](https://openrouter.ai)
AI model to help with new issues:

- It rewrites titles that do not match the issue text, as `bug:`, `feat:` or `question:`.
- It closes issues without enough information to act on, and asks the author for the missing details.
  When the author then edits the issue or replies, it is checked again, and reopened if there is enough
  information. This happens at most 2 times (`MAX_RECHECKS` in [triage.js](.github/scripts/issue-triage/triage.js)).
  Issues with logs, screenshots or other attachments are never closed.

### Setup

1. Create an [OpenRouter](https://openrouter.ai) account, then create an [API key](https://openrouter.ai/settings/keys).
2. In your repo, open Settings > Secrets and variables > Actions, and add the key as a **secret** named `OPENROUTER_API_KEY`.
3. Check that issues are enabled in Settings > General > Features.

Without the key, no issue is changed and each run only logs a warning. If you do not want AI triage, turn the
action off in the Actions tab > Issue triage > "..." menu > Disable workflow.

### Options

All are optional repository **variables** (Settings > Secrets and variables > Actions > Variables):

| Variable | Description |
|---|---|
| `OPENROUTER_MODEL` | The [model](https://openrouter.ai/models?q=free) to use. To add fallbacks, separate multiple models with commas. The default models are listed in `DEFAULT_MODELS` of [triage.js](.github/scripts/issue-triage/triage.js). |
| `ISSUE_TRIAGE_MODE` | Set to `dry-run` to only show the planned changes in the summary of each run. The AI is still used. |
| `ISSUE_TRIAGE_INCLUDE_MAINTAINERS` | Set to `true` to also triage issues of the repo owner, members and collaborators, which are skipped by default. Useful for testing. |

To triage an issue again, such as after a failed run, use Actions > Issue triage > Run workflow.

### Limits and privacy

- OpenRouter [limits free models](https://openrouter.ai/docs/api/reference/limits) to 20 requests per minute and
  50 per day, or 1000 per day after buying at least $10 of credits. An issue normally uses one request,
  plus one for each time it is checked again. Failed requests are retried with the fallback models.
- Free models come and go. If runs start to fail, set `OPENROUTER_MODEL` to another model.
- The text of issues is sent to OpenRouter and to the provider of the model, which may log it or use it
  for training. Your OpenRouter [privacy settings](https://openrouter.ai/settings/privacy) must allow the
  providers of the free models.


<!-- The patches end tag is intentionally placed here so the first release will clean up 
     this readme of all developer instructions above. -->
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
