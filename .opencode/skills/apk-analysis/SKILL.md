---
name: apk-analysis
description: Decompile Java/Kotlin/Flutter/native APKs, trace obfuscated methods, and find exact patch targets. Load before target hunting.
---

# APK Analysis

## When to Use
- Any APK reverse-engineering task requiring jadx/apktool/smali analysis.
- Target behavior detection (ads, premium, telemetry, UI changes, guards).
- Detection of `libapp.so`, `libflutter.so`, `flutter_assets` or plain native
  `.so` targets for the specialized reference workflows.

## Workflow
1. Record recon facts in `workspace/<app>/recon.json`: package name, version,
   `minSdk`, `targetSdk`, splits and native libraries. Treat manifest package
   and Play listing ID as separate values.
2. Decompile with `jadx` and `apktool` into `workspace/<app>/`:
   ```bash
   jadx --no-debug-info --deobf-min 3 -d workspace/<app>/jadx app.apk
   apktool d -f app.apk -o workspace/<app>/apktool
   ```
3. Search for behavior leads with narrow queries:
   ```bash
   rg -n -i '<ui text|sdk name|endpoint|permission>' workspace/<app>/jadx -g '*.java' -g '*.kt'
   ```
4. Identify the SDK or subsystem from the matches.
5. Follow the call chain to the deciding method. Prefer the method returning a
   boolean, config object, or gate over the large caller.
6. Map the Java descriptor to smali:
   `com.example.ads.AdGate -> smali/com/example/ads/AdGate.smali`.
   Verify with `rg -n` on `workspace/<app>/apktool/smali*`.
7. Confirm the method descriptor, parameters, register count and deciding
   instructions using the narrow patterns in `references/smali-tracing.md`.
8. Choose update-surviving anchors: unique string constants, stable library
   calls, field types, interface loads, resource IDs, opcode neighbors (never
   exact register numbers).
9. Build a method index once for large APKs:
   ```bash
   rg --no-filename -o --glob '*.smali' 'L[^;]+;->[^ (]+\([^)]*\)[^ ]+' \
     workspace/<app>/apktool/smali* | sort -u > workspace/<app>/method-index.txt
   ```
10. Record evidence in `workspace/<app>/targets.md`: feasibility verdict,
    deciding method descriptor, instructions, callers, confidence and candidate
    fingerprint traits.

## Hard Anti-Patterns
- Never dump a whole smali/jadx tree into chat context; keep indexes on disk
  and include only short snippets.
- Never use obfuscated class or method names as fingerprint traits.
- Never pin an obfuscated name; anchor on strings, library calls, field types
  or interfaces instead.
- Never skip the method index step for large or multi-split APKs.
- Never recommend a server-enforced feature as a patchable unlock; classify
  the mechanism first (local check vs server verdict).
- Never copy real third-party app package names; use `com.example.app` only.

## References (load on demand)
- `references/smali-tracing.md` - narrow smali tracing and fast indexing.
- `references/flutter-blutter.md` - Flutter/Blutter staging, Dart snapshot and
  ARM64 byte evidence.
- `references/native-so.md` - native `.so` detection, `JNI_OnLoad`, build-time
  and runtime binary patching.
- `references/security-bypass.md` - re-sign risks, `X-Android-Cert`, Digital
  Asset Links, PairIP license/VM checks.
