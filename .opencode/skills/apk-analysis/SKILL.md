# apk-analysis/SKILL.md
apiVersion: 1
name: apk-analysis
description: Decompile Java/Kotlin APK code, trace obfuscated methods, and find exact target for patching. Load before target-hunting.

## Triggers
- Any APK reverse-engineering task requiring smali/jadx analysis.
- Target behavior detection (ads, premium, telemetry, UI changes).
- Detection of `libapp.so`, `libflutter.so` or `flutter_assets` for specialized skill hand-off.

## Numbered Execution Steps
1. Run `jadx` or `apktool` to decompile APK: `jadx -o output.apk input.apk` or `apktool d input.apk -o output/`.
2. Run `rg -n -i '<ui text|sdk name|endpoint|permission>' output/jadx -g '*.java' -g '*.kt'` to find behavior-related classes.
3. Identify the SDK or subsystem from matches (AdMob, UnityAds, IronSource, etc.).
4. Follow the call chain to the deciding method. Prefer the method that returns a boolean, config object, or gate over the large caller.
5. Map Java descriptor to smali: `com.example.ads.AdGate -> smali/com/example/ads/AdGate.smali`.
6. Verify bytecode: `rg -n 'shouldShow|AdGate' output/apktool/smali` and `sed -n '/.method .*shouldShow/,/.end method/p' output/apktool/smali/com/example/ads/AdGate.smali`.
7. Confirm method descriptor, parameters, register count, and deciding instructions.
8. Choose update-surviving anchors: unique string constants, stable library calls, field types, interface loads, opcode neighbours (not exact register numbers).
9. Save method index: `rg --no-filename -o --glob '*.smali' 'L[^;]+;->[^ (]+\([^)]*\)[^ ]+' output/apktool/smali | sort -u > output/method-index.txt`.
10. Record evidence: method descriptor, return type, parameters, key instructions, callers, and candidate fingerprint traits (definingClass, returnType, parameters, filters, location).

## Hard Anti-Patterns
- Never dump the whole smali tree into chat context.
- Never use obfuscated class/method names as fingerprint traits.
- Never pin an obfuscated name; always use strings, library calls, or field types.
- Never skip the method index step for large APKs.
- Do not recommend server-enforced features as patchable unlocks.

## References (on-demand loading)
- `references/smali-tracing.md` - narrow smali tracing patterns and fast indexing.
- `references/flutter-blutter.md` - Dart snapshot analysis and ARM64 byte evidence for Flutter targets.
- `references/native-so.md` - native `.so` target detection, JNI_OnLoad, and build-time/runtime binary patching.
- `references/security-bypass.md` - re-sign auth/header risks, `X-Android-Cert`, Digital Asset Links, PairIP `com.pairip.*` license/VM checks.

## Placeholder Policy
Use `com.example.app` only. Never hardcode third-party app package names or include app-specific patches.