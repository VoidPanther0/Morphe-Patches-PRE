# morphe-patching/SKILL.md

apiVersion: 1
name: morphe-patching
description: Write Morphe 2.9.0+ Kotlin patches, extensions, and smoke tests. Load after apk-analysis targets are identified.

## Triggers
- APK analysis has produced `workspace/<app>/targets.md` with viable fingerprints.
- Need to add compatibility constants, patches, or extensions for a target behavior.
- Smoke test failure requires re-anchoring or new patch logic.

## Numbered Execution Steps
1. Read `workspace/<app>/targets.md` from `apk-analyst` and verify smali descriptor and instruction evidence are present. If missing, request re-hunt from `apk-analyst`.
2. Read required docs: `docs/2_2_1_fingerprinting.md`, `docs/3_structure_and_conventions.md`, `docs/4_apis.md`.
3. Add compatibility declaration in `shared/Constants.kt` with exact tested version and `minSdk` from recon.
4. Write `Fingerprints.kt`: one object per target, named `<Behavior>Fingerprint`, stable traits only (strings, method calls, field types, interfaces, return type, parameters). No obfuscated class/method names.
5. Write `<Behavior>Patch.kt`: `patch(name = ..., description = ..., default = ...)`, mandatory `compatibleWith(...)`, smallest `execute { ... }` hook, `finalize { ... }` only for reverse-order cleanup.
6. Hook bytecode: use `instructionMatches[index].index`, change indexes last-to-first, prefer `returnEarly`/`returnLate` for constant returns, use temporary registers `t0`, `t1`, ... in `addInstructions`.
7. Add smoke test: `patches/src/test/kotlin/<App>SmokeTest.kt`, deterministic, no network/device, use `@TempDir`.
8. Self-check metadata: `name` unique/non-empty, `description` non-empty ending with period, `compatiblePackages` non-empty with exact package/version, no duplicate names/malformed versions.
9. Build, test, self-heal (max 3 attempts). Run `./gradlew buildAndroid`, `./gradlew test`, then `./gradlew generatePatchesList`. Validate metadata.

## Hard Anti-Patterns
- Never ship an app-specific patch without `compatibleWith(...)`.
- Never set `minSdk = null` or omit it on each `AppTarget` from recon manifest values.
- Never edit `patches-list.json`, `patches-bundle.json`, `CHANGELOG.md`, `gradle.properties` version, or generated README block.
- Never add a dependency for a few lines.
- Never copy an entire app method into a patch when an extension is the right place.
- Never weaken a fingerprint by adding obfuscated names.
- Never leave a TODO or stub. A named hole is a `FILL` comment with one line.
- Keep diff small and code compiling.

## References (on-demand loading)
- `references/fingerprints-and-hooks.md` - fingerprint DSL and stable trait definitions.
- `references/extensions-and-options.md` - extension patterns and R8/ProGuard keep rules.
- `references/universal-patterns.md` - reusable Morphe 2.9.0 shapes for generic targets.
- `references/troubleshooting.md` - common build failures and re-anchoring guidance.

## Placeholder Policy
Use `com.example.app` only. Never hardcode third-party app package names or include app-specific patches.