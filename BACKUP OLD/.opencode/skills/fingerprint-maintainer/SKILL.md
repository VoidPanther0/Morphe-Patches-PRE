---
name: Fingerprint Maintainer
description: Use during the Update-app workflow when existing Morphe fingerprints break against a new APK version and must be fast re-anchored without rewriting working patches.
---

# Fingerprint Maintainer

Load this skill only when `Update-app: <app> <new-apk>` finds a fingerprint that
no longer resolves exactly once. For new targets use `apk-reverse-engineer`;
for general patch authoring use `morphe-patch-builder`.

## Fast path first

1. Recon the new APK: package, `versionName`, `versionCode`, `minSdkVersion`,
   `targetSdkVersion`.
2. Run existing fingerprints and smoke tests against the new APK
   (`./gradlew test`) **before** editing any patch.
3. If every fingerprint resolves exactly once and the patch applies, append one
   `AppTarget(version = "<new>", minSdk = <new>)` to `Constants.kt` and stop.
   Do not rewrite working patches.

## Re-anchor path

4. Decompile only the affected classes; diff old vs new smali around the
   failed match.
5. Replace broken traits with stable behavior anchors: unique strings, stable
   library calls, field types, interfaces, resource ids, opcode neighbours.
   Never pin an obfuscated name or an exact register number.
6. If the target moved between versions, keep the old fingerprint as
   `*LegacyFingerprint` and select by version check.
7. For native targets, re-run blutter staging and byte-assert every offset
   against the new snapshot (load `flutter-blutter-re`).
8. Run `./gradlew test` and `./gradlew buildAndroid`; self-heal at most 3 times.
   Never weaken a fingerprint or disable AnimalSniffer to pass.
9. Validate `patches-list.json`, clean temporary files, and report old vs new
   versions plus what changed and what did not.

## References

- `references/reanchoring-playbook.md` - smali diff, stable trait ranking,
  filter/location selection, `LegacyFingerprint` and `clearMatch()`.
- `references/update-app-checklist.md` - compatibility-only update, smoke
  fixtures and verification gates.

See `.ai/steering/13-batch-and-update-workflows.md` and `docs/2_2_1_fingerprinting.md`.
