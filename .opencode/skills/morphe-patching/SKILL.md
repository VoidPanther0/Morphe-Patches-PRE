---
name: morphe-patching
description: Write Morphe 2.9.0+ Kotlin fingerprints, patches, extensions and smoke tests. Load after apk-analysis identifies targets.
---

# Morphe Patching

## When to Use
- `workspace/<app>/targets.md` exists with viable targets and evidence.
- Need compatibility constants, fingerprints, patches or extensions for a
  target behavior.
- Smoke-test failure requires re-anchoring or new patch logic.

## Workflow
1. Read `workspace/<app>/targets.md`. Verify the smali descriptor and
   instruction evidence are present; if missing, request a re-hunt from
   `apk-analyst`.
2. Read the required docs before coding:
   `docs/2_2_1_fingerprinting.md`, `docs/3_structure_and_conventions.md`,
   `docs/4_apis.md`, `docs/5_patcher_changes.md`.
3. Add the compatibility declaration in `shared/Constants.kt` with the exact
   tested version and `minSdk` from recon manifest values.
4. Write `Fingerprints.kt`: one object per target named
   `<Behavior>Fingerprint`, using only stable traits (strings, method calls,
   field types, interfaces, return type, parameters). No obfuscated names.
5. Write `<Behavior>Patch.kt` with the exact metadata shape:
   `patch(name = ..., description = ..., default = ...)`, mandatory
   `compatibleWith(...)`, and the smallest `execute { ... }` hook. Use
   `finalize { ... }` only for reverse-order cleanup.
6. Hook bytecode using `instructionMatches[index].index`; apply index changes
   last-to-first; prefer `returnEarly`/`returnLate` for constant returns; use
   temporary registers `t0`, `t1`, ... in `addInstructions`.
7. Prefer an extension under `extensions/` when behavior needs only a few lines
   of Kotlin or a lifecycle hook instead of copying an app method.
8. Add a deterministic smoke test at
   `patches/src/test/kotlin/<App>SmokeTest.kt`; no network or device access,
   use `@TempDir`.
9. Self-check metadata: unique non-empty `name`, non-empty `description`
   ending with a period, non-empty `compatiblePackages` with exact package and
   version pairs, no duplicate names or malformed versions.
10. Build, test and self-heal (max 3 attempts):
    ```bash
    ./gradlew test
    ./gradlew buildAndroid
    ./gradlew generatePatchesList
    ```
    Validate the generated metadata and report the result.

## Hard Anti-Patterns
- Never ship an app-specific patch without `compatibleWith(...)`.
- Never set `minSdk = null` or omit it on an `AppTarget`; take it from recon
  manifest values.
- Never edit `patches-list.json`, `patches-bundle.json`, `CHANGELOG.md`,
  `gradle.properties` version, or the generated README block.
- Never add a dependency for a few lines of code.
- Never copy an entire app method into a patch when an extension is the right
  place.
- Never weaken a fingerprint by adding obfuscated names.
- Never leave a TODO or stub; a named hole is a `FILL` comment with one line.
- Never rely on memory for a Morphe API; verify it in `docs/` first.
- Never copy real third-party app package names; use `com.example.app` only.

## References (load on demand)
- `references/fingerprints-and-hooks.md` - fingerprint DSL and stable traits.
- `references/extensions-and-options.md` - extension patterns and R8/ProGuard
  keep rules.
- `references/universal-patterns.md` - reusable Morphe 2.9.0+ mechanism shapes
  for generic targets.
- `references/troubleshooting.md` - common build failures and re-anchoring.
