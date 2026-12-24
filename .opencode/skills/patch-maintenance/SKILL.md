# patch-maintenance/SKILL.md

apiVersion: 1
name: patch-maintenance
description: Re-anchor broken fingerprints, update compatibility, and release/signing workflow. Load after morphe-patching to maintain patch continuity.

## Triggers
- Existing fingerprints break after an app update (new APK decompilation).
- Need to update compatibility constants for a new app version.
- Preparing a release build with signed patches and updated CHANGELOG.
- Re-anchoring fingerprints during `Update-app` workflow.

## Numbered Execution Steps
1. Decompile the new APK with `jadx` or `apktool` and compare existing `Fingerprints.kt` entries against the new smali.
2. If a fingerprint broke: re-anchor using update-surviving anchors (unique strings, stable library calls, field types, interface loads, opcode neighbours). Record the old and new deciding method.
3. If a fingerprint is new: add a new `<Behavior>Fingerprint` entry in `Fingerprints.kt` with `compatibleWith(...)` and tested `minSdk`.
4. Update `shared/Constants.kt` compatibility version and `minSdk` values to match the new recon manifest.
5. Run `./gradlew generatePatchesList` and validate that all metadata passes self-check (name non-empty, description ends with period, compatiblePackages valid).
6. For `Update-app`: decompile the new APK, run existing smoke tests. If they resolve, append the new version to compatibility. If a fingerprint broke, re-anchor before proceeding.
7. Generate release notes: summarize changed fingerprints, updated compatibility, and any new targets. Follow semantic commit format (`feat(<app>): ...`, `fix(<app>): ...`, `chore: ...`).
8. Sign the patched APK and verify with `./gradlew buildAndroid`. Ensure `X-Android-Cert`, Digital Asset Links, and PairIP checks are either preserved or patched.

## Hard Anti-Patterns
- Never ship an app-specific patch without `compatibleWith(...)`.
- Never set `minSdk = null` or omit it on each `AppTarget` from recon manifest values.
- Never edit `patches-list.json`, `patches-bundle.json`, `CHANGELOG.md`, `gradle.properties` version, or generated README block.
- Never add a dependency for a few lines.
- Never leave a TODO or stub. A named hole is a `FILL` comment with one line.
- Never weaken a fingerprint by adding obfuscated names.

## References (on-demand loading)
- `references/update-and-reanchor.md` - step-by-step re-anchoring of broken fingerprints.
- `references/release-and-signing.md` - release build signing and provenance workflow.

## Placeholder Policy
Use `com.example.app` only. Never hardcode third-party app package names.