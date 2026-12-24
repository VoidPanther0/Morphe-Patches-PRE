# update-and-reanchor.md

## Step-by-step re-anchoring of broken fingerprints during `Update-app`

### When fingerprints break after an app update
1. Decompile the new APK: `jadx -o new.apk new-release.apk` or `apktool d new-release.apk -o new/`.
2. Compare existing `Fingerprints.kt` entries against the new smali.
3. For each broken fingerprint, locate the deciding method in the new decompilation.
4. Check if the method signature changed, if the string constant was renamed, or if the library call pattern shifted.

### Re-anchor using update-surviving anchors
- **Unique string constants**: Search for a distinctive UI text or error message that likely survives updates. Use `rg -l` to find files containing it.
- **Stable library calls**: Identify a method call on a rarely-changed library (e.g., Google Play Services, MMKV). These survive proguard/obfuscation better than app-specific code.
- **Field types**: Prefer `int`, `boolean`, `String` field types over class names. Field descriptors (`I`, `Z`, `Ljava/lang/String;`) are stable.
- **Interface loads**: `invoke-interface` on a stable interface — survives renaming of implementing classes.
- **Opcode neighbours**: Look at the instructions immediately before/after the target; these often survive minor updates.

### Re-anchoring pattern
1. Find a new unique string or stable call in the new smali: `rg -n 'new_unique_text' new/apktool/smali`.
2. Map the Java descriptor to smali: `com.example.new.AdGate -> smali/com/example/new/AdGate.smali`.
3. Verify the method with `rg -n` on the new smali tree.
4. Update `Fingerprints.kt` with the new descriptor, keeping the same `<Behavior>` name if the purpose is identical, or a new name if the behavior changed.
5. Update `minSdk` in `shared/Constants.kt` if the new target requires a higher API level.
6. Run `./gradlew generatePatchesList` and validate metadata.
7. Run `./gradlew test` and `./gradlew buildAndroid` to confirm the patch still works.

### If no update-surviving anchor exists
- The feature may have been restructured in the new version. Flag it as `INCONCLUSIVE` in `targets.md` and stop.
- Do not force a patch that changes app behavior beyond the intended fix — this introduces instability.

## Placeholder Policy
Use `com.example.app` only. Never hardcode third-party app package names.