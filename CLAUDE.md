# CLAUDE.md

## Rules

- **`main` only.** Never create or switch to a `dev` branch. When deploying/committing/pushing: run gates, commit on `main`, push `origin main` directly.
- **Verify docs before coding.** Read the relevant page in `docs/` never code from memory. Required docs:
  - `docs/4_apis.md` - patch APIs, `hexPatch` verification, ARSCLib manifest/resource edits
  - `docs/5_patcher_changes.md` - never use deprecated ReVanced or old Morphe APIs
  - `docs/3_structure_and_conventions.md` - Gradle setup, naming and folder layout
  - `docs/2_2_1_fingerprinting.md` - fingerprint DSL and `compatiblePackages`
- **Per-checklist before commit:**
  - `./gradlew buildAndroid` passes
  - `./gradlew test` passes or a skipped smoke test is explained
  - Commit message is valid semantic format (`feat(<app>): ...`, `fix(<app>): ...`, `chore: ...`)
  - No generated files staged (`patches-list.json`, `patches-bundle.json`, `CHANGELOG.md`, README block, `gradle.properties` version)
  - No `analysis/`, `workspace/`, `bin/`, `.env` or `*.apk` staged or tracked

## Agent Routing

| Task | Reference |
|---|---|
| Decide next pipeline stage | `MorphePatcher` in `.opencode/agents/` |
| APK analysis and target hunting | `apk-analyst` in `.opencode/agents/` |
| Write Morphe 2.9.0 Kotlin patches | `patch-coder` in `.opencode/agents/` |