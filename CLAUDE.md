# CLAUDE.md

Read AGENTS.md first. It is the source of truth for this repository.

## Rules

- **`main` only.** Never create or switch to a `dev` branch. When deploying/committing/pushing: run gates, commit on `main`, push `origin main` directly.
- **Verify docs before coding.** Read the relevant page in `docs/` never code from memory. Required docs:
  - `docs/1_patcher_intro.md`, `docs/2_patches_intro.md` - core architecture
  - `docs/2_1_setup.md`, `docs/3_structure_and_conventions.md` - Gradle setup, naming and folder layout
  - `docs/2_2_patch_anatomy.md`, `docs/2_2_1_fingerprinting.md` - patch structure, `compatiblePackages` and fingerprint DSL
  - `docs/4_apis.md` - `patch { }`, `hexPatch` verification, ARSCLib manifest/resource edits
  - `docs/5_patcher_changes.md` - never use deprecated ReVanced or old Morphe APIs
- **Per-checklist before commit:**
  - `./gradlew buildAndroid` passes
  - `./gradlew test` passes or a skipped smoke test is explained
  - `./gradlew check` passes
  - No `analysis/`, `workspace/`, `bin/`, `.env` or `*.apk` staged or tracked
  - Commit message is valid semantic format (`feat(<app>): ...`, `fix(<app>): ...`, `chore: ...`)
  - No generated files staged (`patches-list.json`, `patches-bundle.json`, `CHANGELOG.md`, README block, `gradle.properties` version)

## Agent Routing

| Task | Reference |
|---|---|
| Decide next pipeline stage | `MorphePatcher` in `.opencode/agents/` |
| APK analysis and target hunting | `apk-analyst` in `.opencode/agents/` |
| Write Morphe 2.9.0 Kotlin patches | `patch-coder` in `.opencode/agents/` |