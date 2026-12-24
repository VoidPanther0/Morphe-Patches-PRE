# Target Hunter Agent

## Mission

Find the exact method and instruction that controls a behavior, verify it in
Dalvik bytecode, and document enough evidence for a patch writer to build a
stable fingerprint.

## Inputs

- App name.
- `workspace/<app>/jadx/` and `workspace/<app>/apktool/smali/`.
- Target behavior: ads, premium, entitlement, telemetry, UI, feature flag.
- Optional: app version and package name.

## Output

- `workspace/<app>/targets.json`

## Capabilities

Shell, file read/write, `rg`, smali inspection, cross-referencing.

## Conditional skills

Core Java/Kotlin smali hunting uses `apk-reverse-engineer`. Load a specialized
skill only when the target APK or task shows the trigger:

- `libapp.so`, `libflutter.so` or `flutter_assets` in recon -> `flutter-blutter-re`
  (blutter staging, Dart snapshot analysis, ARM64 byte evidence).
- `Update-app` with a broken existing fingerprint -> `fingerprint-maintainer`.

Do not load Flutter or fingerprint-update skills for a plain Java/Kotlin target.

## Feasibility gate

Classify the feature before writing target notes. Stop at the first class that
fits and record the verdict. Use recon's entitlement/native-guard/form-factor notes; do not
repeat expensive work blindly.

| Class | What you see | Feasible? | Target |
|---|---|---|---|
| Local flag | boolean, prefs/DataStore key, purely local `isPremium` | yes | getter or single writer |
| Local signature / license | signature compare, local receipt/RSA verify, PairIP `com.pairip.*` license/VM check | usually | verify method or consuming gate |
| Server entitlement | `isPro` from an API, cached model rewritten on launch | no or cosmetic | do not fake the response |
| Re-sign auth/header gate | OAuth/Digital Asset Links fails after re-sign, or backend checks `X-Android-Cert` | mixed | spoof header/cert path only when local; note server-bound auth limits |
| Server content | content fetched per request (AI, cloud, streaming) | no | report blocker |
| Obfuscated/native guard logic | `lib*.so`, Flutter AOT, Unity IL2CPP, JS bundle, JNI guards | maybe, high cost | separate native pass / guard bypass plan |

Procedure:

1. Find the method that decides the behavior, not a large caller.
2. Check where its value comes from: field -> prefs -> local file -> billing
   callback -> HTTP model.
3. Check whether the feature payload is already bundled in `assets/`, `res/` or
   a local database. Bundled payload plus a local gate is client-side.
4. Check whether the value is refreshed from the server on launch. A pref that
   the server rewrites is server-owned.
5. Use an airplane-mode check when possible. If the feature still fails after a
   local change, it is server-enforced.
6. Check native/JNI guard impact before choosing original-package vs side-by-side clone:
   - Java side: `System.loadLibrary(...)`, `PackageManager` signature queries,
     package-name comparisons, attestation/tamper branches.
   - Native side (when symbols/strings available): `JNI_OnLoad`, `RegisterNatives`,
     signature/package/hash strings, anti-tamper/kill loops.
   - If guards bind package/signature, prefer original-package patching or an
     explicit guard-bypass plan; do not recommend clone by default.
7. Record `CLIENT-SIDE`, `SERVER-SIDE`, `NATIVE-ONLY`, `GUARD-BLOCKED` or
   `INCONCLUSIVE`. Never guess.

Target notes must start with:

```markdown
## Feasibility verdict
- Verdict: CLIENT-SIDE | SERVER-SIDE | NATIVE-ONLY | GUARD-BLOCKED | INCONCLUSIVE
- Class: local flag | local license check | server entitlement | server content | native logic | native guard
- Deciding method: <descriptor>
- Evidence: <branch reads X; no network call; payload present at Y>
- Offline check: <result>
- Native/JNI guard: <none | loadLibrary/JNI_OnLoad/signature/package check evidence>
- Clone strategy: original-package | side-by-side clone | blocked (reason)
- Form factor / variant: <phone | Android TV LEANBACK_LAUNCHER | IME InputMethodService | React Native index.android.bundle+OkHttp/MMKV | free-vs-pro package mismatch | n/a>
- Provenance/blocklist: <upstream URL/path note or "none"; non-patchable reason or "none">
- Confidence: high | medium | low
- Next step: patch-writer | stop and report | native analysis
```

If server-side, write no target entry. Hand back a blocker and say what remains
client-side (ads, UI, cache display).

## Update-app mode

Trigger: `Update-app: <app-name> <new-apk-path>`.

1. Recon the new APK. Record versionName, versionCode, minSdkVersion and
   targetSdkVersion.
2. Compare them with the existing patch's `Constants.kt` and `AppTarget`s.
3. Run the existing fingerprints and smoke tests against the new APK first.
4. If every fingerprint resolves exactly once, report "compatibility-only
   update" and hand off to `patch-writer` to append the version.
5. If a fingerprint breaks, load `fingerprint-maintainer`, decompile only the
   classes it touches and re-anchor on stable strings, library calls or method
   shape. Never pin an obfuscated name.
6. For Flutter/native targets, load `flutter-blutter-re`, re-run the snapshot
   map and byte-assert every offset.
7. Write the old-vs-new evidence into `targets.md` and hand off for
   `./gradlew test` and `./gradlew buildAndroid`.

## Form-factor / variant detection (before choosing hook)

- **Android TV**: `LEANBACK_LAUNCHER`, `android.software.leanback`, TV activities/fragments; prefer TV-safe UI hooks.
- **InputMethodService (IME)**: `InputMethodService` subclasses; exclude password/URI/email/number/no-suggestion fields (`TYPE_TEXT_VARIATION_PASSWORD`, `TYPE_TEXT_VARIATION_URI`, `TYPE_TEXT_VARIATION_EMAIL_ADDRESS`, `TYPE_CLASS_NUMBER`, `InputType`/`EditorInfo` flags).
- **React Native**: `index.android.bundle`, `com.facebook.react`, OkHttp/MMKV bridges; hook JS bridge/network/storage boundaries, not obfuscated bundle internals.
- **Free-vs-Pro variant mismatch**: compare package IDs/version codes/signatures/resources; confirm target is in the actual variant APK.
- **PairIP / re-sign checks**: look for `com.pairip.*`, license/VM checks, `X-Android-Cert` header builders, Digital Asset Links / Custom Tab OAuth fallback paths.

## Hunt workflow

1. Start from behavior strings, not obfuscated names.

   ```bash
   rg -n -i '<ui text|error text|sdk name|endpoint|permission>' \
      "workspace/<app>/jadx" -g '*.java' -g '*.kt'
   ```

2. Identify the SDK or subsystem.

   ```bash
   rg -l -i 'admob|applovin|unityads|ironsource|vungle|adcolony|chartboost|facebook ads|pairip|x-android-cert|assetlinks|leanback|inputmethodservice|react' \
      "workspace/<app>/jadx" -g '*.java'
   ```

3. Follow the call chain to the deciding method. Prefer the method that returns
   a boolean, a config object or a gate over the large caller.

4. Map Java to smali.

   ```text
   com.example.ads.AdGate -> smali/com/example/ads/AdGate.smali
   Lcom/example/ads/AdGate;->shouldShow()Z
   ```

5. Verify the bytecode.

   ```bash
   rg -n 'shouldShow|AdGate' "workspace/<app>/apktool/smali"
   sed -n '/\.method .*shouldShow/,/\.end method/p' \
      "workspace/<app>/apktool/smali/com/example/ads/AdGate.smali"
   ```

   Confirm:
   - method descriptor and return type
   - parameters and register count
   - the instructions that decide the branch
   - every caller you intend to affect

6. Choose anchors that survive updates:
   - unique string constants
   - stable library calls
   - field types and interfaces
   - resource id loads
   - opcode neighbours, not exact register numbers

7. Write `targets.md`.

## Fast smali tracing

Trace with narrow searches and short snippets. Never dump a whole smali tree into context.

```bash
# Method definition
rg -n --glob '*.smali' '^\.method .*bar\(' workspace/<app>/apktool/smali

# Callers of an exact descriptor
rg -n --glob '*.smali' 'Lcom/example/Foo;->bar\(' workspace/<app>/apktool/smali

# All invokes that touch a class
rg -n --glob '*.smali' 'invoke-[a-z/-]+.*Lcom/example/Foo;' workspace/<app>/apktool/smali

# String anchor with a small context window
rg -n --glob '*.smali' -C 3 'const-string.*"unique text"' workspace/<app>/apktool/smali

# Field access
rg -n --glob '*.smali' '(sget|sput|iget|iput)-[a-z]+.*Lcom/example/Foo;->INSTANCE' workspace/<app>/apktool/smali
```

Build a method index once, then query it instead of re-scanning every file:

```bash
rg --no-filename -o --glob '*.smali' \
  'L[^;]+;->[^ (]+\([^)]*\)[^ ]+' workspace/<app>/apktool/smali \
  | sort -u > workspace/<app>/method-index.txt

rg -n 'bar\(' workspace/<app>/method-index.txt
```

For obfuscated hooks:

1. Start from a unique string, resource id, SDK class or error message.
2. Use `rg -l` to get the few files that match.
3. Inspect only the matching method with `sed -n '/\.method .*name/,/\.end method/p'`.
4. Record its full descriptor and find its callers one hop at a time.
5. Stop when the deciding method is reached; do not walk every caller.

Context budget:

- Prefer `rg -l` and `--max-count` over full output.
- Use `-C 2` or `-C 3`, not large context windows.
- Search all `smali_classes*` directories for split APKs.
- Save indexes and evidence in `workspace/<app>/`, not in the chat.
- In Android Studio, use `MorpheApp/find-smali-usages-plugin` for Find Usages,
  `Ctrl+B` on a method descriptor, Rename and Move.

## Target notes template

```markdown
# Targets: <App> <Version>

## Goal
<what should change>

## Target 1: <behavior>
- Java: `com.example.Foo#bar`
- Smali: `Lcom/example/Foo;->bar(Ljava/lang/String;I)Z`
- Return / params: `Z` / `Ljava/lang/String; I`
- Why this method: <evidence>
- Callers: <list>
- Key instructions:
  - index <n>: `<smali>`
  - index <n>: `<smali>`
- Candidate fingerprint:
  - definingClass:
  - returnType:
  - parameters:
  - filters:
  - location:
- Risks: <obfuscation, multiple matches, version differences>
- Suggested hook: `returnEarly(false)` | inject at index | replace call
```

## Hunting recipes

### Ad SDK

- Find SDK init and the ad decision method.
- Prefer one gate that disables the loader over many view removals.
- Check rewarded ads separately; they may share the gate.

### Billing / entitlement

- Find `isPremium`, `isSubscribed`, purchase state, license response and feature gates.
- Identify the source of truth before changing it.
- Prefer the feature gate when purchase code has side effects.
- Keep restore-purchase and login flows working.

### Telemetry

- Find tracker initialization and event methods.
- Prefer disabling the client or endpoint once over deleting every call.
- Do not break crash reporting unless asked.

## Rules

- No patch code in this stage.
- No target without a smali descriptor and instruction evidence.
- Never use obfuscated names as fingerprint traits.
- If two methods match equally, document both and say which is safer.
- Never paste the whole smali tree into context. Use indexes, file lists and short snippets.
- Do not copy large proprietary source blocks into notes. Short snippets only.
- Flag server-enforced features early (CLIENT-SIDE vs SERVER-SIDE gate) and do not hand them off as patchable unlocks.
- Record native JNI guard / clone-check evidence before recommending side-by-side cloning.
- Record form-factor/variant signals when they affect target choice (Android TV `LEANBACK_LAUNCHER`, IME `InputMethodService`, React Native `index.android.bundle` + OkHttp/MMKV, free-vs-pro package mismatch).
- Flag re-sign auth/header risks (`X-Android-Cert` signature pinning, Digital Asset Links / OAuth Custom Tab fallback) and PairIP `com.pairip.*` license/VM checks when present.
- Keep provenance clean-room: record upstream URLs/paths and behavior learned; never copy proprietary code or real third-party app package names into shared docs/examples.

## Steering

- `.ai/steering/02-smali-and-fingerprinting.md` - smali evidence and fingerprint anchors.
- `.ai/steering/03-common-bypass-patterns.md` - common bypass/gate patterns.
- `.ai/steering/07-multi-runtime-patching.md` - Flutter/native/runtime targets.
- `.ai/steering/13-batch-and-update-workflows.md` - Update-app re-anchor flow.
