# Update-app checklist

Trigger: `Update-app: <app-name> <new-apk-path>`.

## Compatibility-only update

- [ ] Recon the new APK: packageName, versionName, versionCode,
      minSdkVersion, targetSdkVersion and Play ID.
- [ ] Compare with `Constants.kt` and existing `AppTarget`s.
- [ ] Run `./gradlew test` against the new fixture first; every fingerprint
      resolves to exactly one method and the patch applies.
- [ ] Append one `AppTarget(version = "<new>", minSdk = <new>)` to
      `Constants.kt`. Do not rewrite working patches.
- [ ] Run `./gradlew buildAndroid`, regenerate `patches-list.json` via
      `./gradlew generatePatchesList`, and check every `compatiblePackages`
      entry has the exact package and exact version strings.

## Re-anchored update

- [ ] Decompile only the classes touched by broken fingerprints.
- [ ] Re-anchor from stable evidence; no obfuscated names.
- [ ] For native offsets, re-run `tools/blutter_stage.py` + blutter and
      byte-assert every offset against the new snapshot hash.
- [ ] Keep `*LegacyFingerprint` for older supported versions when needed.
- [ ] Run `./gradlew test` and `./gradlew buildAndroid` (max 3 self-heal
      attempts; no AnimalSniffer disable, no weakened fingerprint).

## Finish

- [ ] Verify `patches-list.json`: unique names, non-empty descriptions,
      non-empty `compatiblePackages`, no empty / `"latest"` / range versions.
- [ ] Clean temporary decompiled output and APKs while keeping notes
      (`.ai/steering/14-workspace-cleanup.md`).
- [ ] Report old vs new versions, changed files and untouched patches.
