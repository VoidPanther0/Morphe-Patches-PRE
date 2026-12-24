---
name: APK Reverse Engineer
description: Use when analyzing Java/Kotlin Android APK code with apktool or jadx, tracing obfuscated code, or locating the exact class, method and smali instructions a Morphe patch must target.
---

# APK Reverse Engineer

Turn an APK into a target report: app identity, target class, target method,
matched smali instructions and candidate fingerprint evidence. This skill stops
at evidence. Load `morphe-patch-builder` to write the patch.

## Inputs

- APK, XAPK or APKM path and app version.
- Desired behavior or bug to change.
- Optional: an existing patch or fingerprint that fails to match.
- Optional: upstream provenance notes/URLs (clean-room only; no copied code).

## Workspace rules

- Decompile only inside the single shared `workspace/<app>/` directory (`jadx/`, `apktool/`, `native/`, `recon.json`, `targets.json`). `workspace/` is gitignored.
- Never unpack a second copy into `analysis/`.
- Enforce compact `recon.json` and `targets.json` handoffs instead of verbose prose reports.
- Exclude noisy SDK namespaces (`androidx.*`, `com.google.*`, `kotlin.*`, `okhttp3.*`) during target searches (e.g., `rg -g '!androidx/**' -g '!com/google/**' -g '!kotlin/**' -g '!okhttp3/**'`).
- Never commit an APK or decompiled output. `*.apk` is gitignored too.
- Treat `_reference/morphe-patches` as read-only examples.
- Keep the original APK untouched.

## Tools

| Tool | Use |
|---|---|
| `aapt` / `aapt2` | Manifest, package, version, permissions, resources |
| `apktool` | Resources, manifest, smali |
| `jadx` | Readable Java/Kotlin and cross references |
| `baksmali` / `smali` | Disassemble and reassemble DEX |
| `rg` | Fast search across Java, smali and strings |
| `adb` | Only for device testing |

Check availability first:

```bash
aapt version; jadx --version; apktool --version; baksmali --version; rg --version
```

### aapt workflow

```bash
aapt dump badging "<apk>" > workspace/<app>/badging.txt
aapt dump permissions "<apk>" > workspace/<app>/permissions.txt
aapt dump xmltree "<apk>" AndroidManifest.xml > workspace/<app>/manifest.txt
```

Use it to get package, version, SDK levels, launcher activity, native ABIs and
permissions before decoding anything.

### jadx workflow

```bash
jadx -d workspace/<app>/jadx --show-bad-code "<apk>"
rg -n '<search term>' workspace/<app>/jadx/sources -g '*.java' -g '*.kt'
```

Search strings, endpoints, SDK classes and error messages. Use the class name
and method descriptor to locate the same code in smali.

### baksmali workflow

```bash
baksmali d "<apk>" -o workspace/<app>/smali
rg -n 'Lcom/example/Foo;->bar' workspace/<app>/smali
sed -n '/\.method .*bar/,/\.end method/p' workspace/<app>/smali/com/example/Foo.smali
```

For split APKs, disassemble every `classes*.dex` into the same tree, or the class
may appear missing.

To reassemble one modified method for a quick experiment:

```bash
smali a workspace/<app>/smali -o workspace/<app>/patched.dex
```

### ripgrep workflow

```bash
# Files that mention an SDK
rg -l -i 'applovin|admob|ironsource' workspace/<app>/jadx/sources -g '*.java'

# Exact method descriptor in smali
rg -n 'Lcom/example/Ads;->shouldShow' workspace/<app>/smali

# String constants
rg -n 'const-string.*showBannerAds' workspace/<app>/smali
```

Search behavior strings first, obfuscated names last. Use `-g` to keep searches
inside Java, Kotlin or smali files.

### Fast smali tracing

Keep context small. Search, then inspect only the matching method.

```bash
# Method definition
rg -n -g '*.smali' '^\.method .*shouldShow\(' workspace/<app>/smali

# Callers of one exact overload
rg -n -g '*.smali' 'Lcom/example/Ads;->shouldShow\(\)Z' workspace/<app>/smali

# Every invoke touching a class
rg -n -g '*.smali' 'invoke-[a-z/-]+.*Lcom/example/Ads;' workspace/<app>/smali

# String anchor with small context
rg -n -g '*.smali' -C 3 'const-string.*showBannerAds' workspace/<app>/smali
```

Build a reusable method index once:

```bash
rg --no-filename -o -g '*.smali' \
  'L[^;]+;->[^ (]+\([^)]*\)[^ ]+' workspace/<app>/smali \
  | sort -u > workspace/<app>/method-index.txt

rg -n 'shouldShow\(' workspace/<app>/method-index.txt
```

For obfuscated hooks: anchor on a unique string/resource/SDK call, use `rg -l`
to narrow to files, inspect one method, then follow its descriptor to callers one
hop at a time. Use `MorpheApp/find-smali-usages-plugin` in Android Studio for
Find Usages, `Ctrl+B` on a descriptor, Rename and Move. Prefer `rg -l`,
`--max-count` and `-C 2`/`-C 3`; never paste a whole smali tree into context.

### Non-Java runtime signals

Check archive entries before spending time in smali. Do not load specialized
skills unless the target APK shows the matching signal:

| Signal | Runtime | Next step |
|---|---|---|
| `libapp.so`, `libflutter.so`, `flutter_assets` | Flutter / Dart AOT | Load `flutter-blutter-re` |
| `assets/index.android.bundle`, `libhermes.so` (+ OkHttp/MMKV/ReactAndroid strings) | React Native / Hermes | `.ai/steering/07-multi-runtime-patching.md` |
| `libunity.so`, `libil2cpp.so`, `assets/bin/Data`, `libmono.so` | Unity | `.ai/steering/07-multi-runtime-patching.md` |
| `capacitor.config.json`, `assets/public/`, `com.getcapacitor.*` | Capacitor / Ionic | JS bundle, then native plugin entry points |
| `lib*.so` with `#version 300 es` | Native / GLSL | `.ai/steering/07-multi-runtime-patching.md` |
| `lib/<abi>/*.so` with embedded hosts/endpoints, `System.loadLibrary` site, no Dart/Unity signals | Plain native library | Load `native-so-patching` |

Native offsets must be byte-asserted and pinned to the app version and
snapshot/build hash.

### Form-factor & variant detection

Record form factor and variant before choosing targets:

```bash
rg -n 'LEANBACK_LAUNCHER|android\.software\.leanback|android\.hardware\.type\.television' workspace/<app>/apktool/AndroidManifest.xml
rg -n 'android\.permission\.BIND_INPUT_METHOD|InputMethodService' workspace/<app>/apktool/AndroidManifest.xml
unzip -l "<apk>" | rg -i 'index\.android\.bundle|libhermes\.so|libreactnativejni\.so'
aapt dump badging "<apk>" | rg "^package:"
```

- **Android TV**: `LEANBACK_LAUNCHER` category, leanback/TV feature. Note TV-specific UI/launcher behavior.
- **InputMethodService (IME)**: `BIND_INPUT_METHOD` permission / `InputMethodService` service. Patch targets and UX differ from normal apps.
- **React Native**: `index.android.bundle` plus OkHttp/MMKV/ReactAndroid/`libhermes.so` signals. JS bundle may hold feature gates.
- **Free-vs-pro variant package mismatch**: compare manifest package with Play listing ID and known variant suffixes (`.lite`, `.free`, `.pro`, `.paid`, `.tv`). Record both IDs; patch compatibility must use the APK manifest package.

### Play Integrity / Firebase App Check / PairIP gate (mandatory)

Classify the integrity mechanism before any patch work. Three different
checks are routinely conflated; only the first two are client-patchable:

| Mechanism | Evidence | Verdict |
|---|---|---|
| Local cert/signature compare | Hash/`MessageDigest` result compared on-device | Client-side: patchable on re-signed builds |
| Client Play Integrity / App Check gate | `IntegrityManager`, `attest`, Firebase `AppCheckProvider` token requested, failure handled locally | Client gate stubbable (MicroG support pattern, `morphe-patch-builder/references/universal-patches.md` §5) — local path only |
| Google PairIP license/VM gate | `com.pairip.*`, `LicenseClient`/`LicenseActivity`, VM/bootstrap checks, `libpairip` natives | Local/VM gate may be patchable with evidence; server-bound verdict is not |
| Re-sign auth/header gate | Digital Asset Links OAuth fails after re-sign (Custom Tab fallback), or backend compares `X-Android-Cert` cert hash header | Mixed: spoof `X-Android-Cert` / local check when safe; DAL/OAuth mismatch may be server/account-bound |
| Server verdict | Backend endpoint demands `PLAY_RECOGNIZED` / valid App Check token bound to the original signing cert (e.g. auth verify endpoints) | Re-signed build **will fail login/API**. Requires Morphe **Root Mount** (bind-mount patched APK over stock install; original package/cert/data dir preserved) + root hidden enough for `MEETS_DEVICE_INTEGRITY` + root-signal spoofing. Do not promise a client fix. |

Cheap detection (evidence, not guesses):

```bash
strings "<apk>" | rg -i 'pairip|licenseclient|integrity|appcheck|attest|x-android-cert|assetlinks|digitalassetlinks|leanback|inputmethodservice|index\.android\.bundle|mmkv|okhttp'
rg -n "com\.pairip|LicenseClient|LicenseActivity|X-Android-Cert|DigitalAssetLinks|LEANBACK_LAUNCHER|InputMethodService|React|OkHttp|MMKV" workspace/<app>/jadx/sources -g '*.java' -g '*.kt' -g '*.xml'
unzip -l "<apk>" | rg -i 'libpairip|index\.android\.bundle|google-services\.json'
```

```bash
strings "<apk>" | rg -i 'appcheck|integrity|attest|play.?integrity|firebase.*app.?check|google-services'
rg -n -i 'AppCheck|IntegrityManager|SafetyNetClient' workspace/<app>/jadx/sources -g '*.java'
unzip -l "<apk>" | rg -i 'google-services\.json|X-Firebase-AppCheck'
```

Record in the target report: mechanism class, evidence strings/files,
`Root Mount required: yes | no | unknown`, and the exact failure symptom
on a re-signed build (login error text, `403` host) when observed.
Firebase cert spoofing (original SHA-1 in `X-Android-Cert`) is a separate
client-side fix from App Check verdicts — record both independently.

Google PairIP detection (alongside Play Integrity / Firebase App Check):

```bash
rg -n 'com\.pairip|LicenseClient|LicenseActivity' workspace/<app>/jadx/sources workspace/<app>/apktool -g '*.java' -g '*.smali' -g '*.xml'
strings "<apk>" | rg -i 'pairip|license.?check|LicenseClient'
unzip -l "<apk>" | rg -i 'libpairip|pairip|classes[0-9]*\.dex'
```

PairIP signals: `com.pairip.*` package/classes (e.g. `LicenseClient`,
`LicenseActivity`), VM/license-check flows, `libpairip` natives, and pairip
dex/artifact markers. Classify as local license/VM gate vs server-verified
verdict; treat server-verified verdicts as non-client-patchable (same Root
Mount caution as integrity server verdicts).

Firebase App Check detection (generic signals): `google-services.json`
in the APK, `FirebaseAppCheck` / `AppCheckProviderFactory` /
`PlayIntegrityAppCheckProvider` classes or strings, the
`X-Firebase-AppCheck` HTTP header, or App Check challenge calls.
When App Check attestation is verified by the backend against the
original signing certificate, the app is **PASS-ROOTONLY**: a re-signed
non-root install fails attestation (login/API only, no crash); the working
configuration is Morphe Root Mount. A client-side token hook cannot fix
a server-bound App Check verdict.

Observed server-verdict symptom: guest and account login both refused
with a generic "update Google Play services / try later" error after
re-signing; signature spoofing, install-source spoofing and MicroG were
all tried and failed. Client-side token hooks do
not help — the server validates the cert digest inside the attestation.
Nothing in `patches-list.json` compatibility encodes a root requirement;
the recon verdict is the only place it is recorded.

### Re-sign auth & header checks

Re-signing breaks some auth flows even when the app itself has no explicit
anti-tamper crash. Flag these before patch work:

- **`X-Android-Cert` HTTP header signature pinning** - app/server sends or
  expects the signing cert hash (often original SHA-1) in `X-Android-Cert`;
  after re-sign the hash changes and backend/API auth fails. Evidence:
  `strings`/smali for `X-Android-Cert`, cert digest extraction, OkHttp
  interceptors.
- **Digital Asset Links / OAuth Custom Tab fallback** - Google/IdP sign-in
  relies on verified app links (`/.well-known/assetlinks.json`, DAL
  declarations). Re-signing breaks verification, so OAuth may fall back to a
  Custom Tab/browser flow or fail completely. Evidence: manifest
  `autoVerify`/intent filters for OAuth redirect hosts, `assetlinks.json`
  references, Custom Tabs/AuthTab handlers, account-manager/browser fallback
  code. Record as a re-sign risk; do not claim fixable without evidence.

```bash
strings "<apk>" | rg -i 'X-Android-Cert|assetlinks|digital.?asset.?links|CustomTabsIntent|AuthTabIntent'
rg -n -i 'X-Android-Cert|assetlinks|CustomTab|AuthTab|ACTION_VIEW' workspace/<app>/decompiled -g '*.java' -g '*.kt'
```

### Split APK bundles (APKM / APKS / XAPK)

A Play-delivered app is usually a split set, not one APK.

```bash
# What is inside the bundle?
unzip -l app.apkm
unzip -l app.xapk

# Base manifest and version.
aapt dump badging base.apk | rg "^(package|sdkVersion|targetSdkVersion)"

# Disassemble every dex from every split into one tree.
baksmali d base.apk -o smali
baksmali d split_config.arm64_v8a.apk -o smali
```

Rules:

- Decompile the **base** APK for `AndroidManifest.xml` and resources.
- Config splits (`split_config.*.apk`) may have no manifest. Do not treat that
  as a broken APK.
- Disassemble all `classes*.dex` from all splits into the same smali tree, or a
  class can look missing.
- Record ABI splits (`arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`) and only patch
  the ABI you can test.
- APKS/APKM are zip-like containers; XAPK also carries `manifest.json` and
  `Android/obb/` expansion files.
- Install the split set with `adb install-multiple -r <base.apk> <split...>`,
  not with a merged APK, unless you are deliberately testing the merge.
- Push OBB files to `Android/obb/<package>/` when the app needs them.
- Merge splits only to give the patcher a complete app. Graft changed entries
  back onto the split that owns them, re-align and re-sign every split with one
  key, or `install-multiple` rejects the set.
- Test on a clean install first, then with preserved data. A signature change
  forces an uninstall unless the patched build keeps the original signature.

### Client-side vs. server-side entitlement gate

Classify target features during recon before deep target work. Server-enforced
features (cloud sync, server AI, live streams, account-bound entitlements,
server-verified attestation) are flagged early and not treated as patchable
client unlocks.

Before deep-diving a target, classify the feature:

| Class | Evidence | Verdict |
|---|---|---|
| Local flag / local gate | boolean or config read in dex/native, no network response | client-side |
| Local license/signature check | `PackageManager`, PairIP `LicenseClient`, hardcoded hash | client-side (document server checks) |
| Server entitlement | premium state comes from an API response and is rechecked | server-side or mixed |
| Server content | media, articles, prices fetched from a server | server-side |
| Play Integrity / Firebase App Check server verdict | token bound to original signing cert, verified by backend | Root Mount required; re-signed build fails (see gate above) |
| Cloud sync / server AI / live stream / account entitlement | feature payload/decision comes from backend per account/request | server-enforced; report blocker, do not fake |
| Native library logic | hosts/gates embedded in `lib/<abi>/*.so`, loadLibrary site | `native-so-patching`: byte-asserted slots per ABI |
| Native / obfuscated | logic in `libapp.so`, Hermes, IL2CPP or a stripped `.so` | unknown until byte evidence |

Rules:

- Find where the deciding value is created, not only where it is displayed.
- If the app re-fetches it on launch or before use, a local edit may be temporary.
- If the server validates a receipt, token or attestation, the client cannot
  honestly unlock it.
- For mixed cases, patch the local gate but say what remains server-side.
- Record `Feasibility:` in the target report. Do not spend hours on a
  server-side feature without saying so.

### Native JNI guard & clone-check detection

Detect guards before choosing original-package patching vs side-by-side cloning:

```bash
rg -n "System\.loadLibrary\(|attachBaseContext|PackageManager|GET_SIGNING_CERTIFICATES|signatures|getPackageName\(" workspace/<app>/jadx/sources -g '*.java' -g '*.kt'
strings "<apk>" | rg -i "JNI_OnLoad|RegisterNatives|signature|tamper|integrity|clone|package|frida|magisk|root|libguard"
unzip -l "<apk>" | rg "lib/.+\.so$"
```

- Java/Kotlin signals: `System.loadLibrary`/`load`, signature/package checks,
  tamper/kill paths, installer checks, attestation token fetch.
- Native signals: `libguard.so`-style guard libs, `JNI_OnLoad`, `RegisterNatives`,
  embedded package/signature/hash strings, anti-debug/frida/root checks.
- Strategy: prefer original-package patching when guards bind signature/package.
  Side-by-side clone only when manifest/provider/authority rewrites are safe and
  no native guard requires original identity; record blocker otherwise.

### Clean-room provenance & blocklist triage

- Record upstream provenance for ideas: repo/path/URL, license/notice, behavior
  learned, and the clean-room reimplementation decision.
- Never copy proprietary source, proprietary assets, or real third-party app
  package names into shared skill docs/examples. Use `com.example.app`,
  `libguard.so`, `ExamplePatch`.
- Keep a blocklist/triage note for non-patchable or constrained
  apps/features (server-enforced, legal/policy, anti-abuse, unstable guard).
  Include evidence and recheck condition.

## Workflow

1. Record app identity.

   ```bash
   apktool d -f -o workspace/<app>/apktool <apk>
   jadx -d workspace/<app>/jadx <apk>
   ```

   From `AndroidManifest.xml` record package name, `versionName`, `versionCode`,
   `minSdk`, launcher activity, services, receivers and permissions.

   Also verify the Google Play listing ID:

   ```bash
   aapt dump badging "<apk>" | rg "^package:"
   ```

   Open `https://play.google.com/store/apps/details?id=<manifest-package>` and
   confirm it resolves to the same app. If it does not, search the Play Store
   for the app and record the real listing ID. They can differ (for example
   `com.example.app` in the APK versus a different Play listing ID).
   Record both IDs and which one the distributed APK uses.

2. Start from observable behavior, not from an obfuscated name.

   - UI text, error text, menu labels and URLs.
   - Resource names and ids in `res/`.
   - Network endpoints, SDK package names, class names of libraries.
   - Permission names and manifest components.
   - Stack traces or logs from the running app.

3. Search both views.

   ```bash
   # Java view
   grep -RIn "<search term>" workspace/<app>/jadx/sources

   # Smali view
   grep -RIn "<search term>" workspace/<app>/apktool/smali*
   ```

   Use jadx "find usages" when the GUI is available. Otherwise follow callers
   with grep on the method name and descriptor.

4. Trace to the smallest useful implementation.

   - Prefer the method that decides the behavior over a large caller.
   - Check overrides, interfaces, superclasses and synthetic lambdas.
   - Inspect fields the method reads and the objects it returns.
   - Note whether the app has multiple builds or architectures with the same
     version name. Compatibility may need `versionCodes` or an ABI target.

5. Confirm the target is unique.

   - Record every overload and their descriptors.
   - Check whether the same method exists in more than one class.
   - Check whether the method is called from more than one place.
   - If it is not unique, find a second distinguishing signal: a string,
     a field type, a called method, an interface or a superclass.

6. Map Java to smali exactly.

   A jadx class `com.foo.bar.Baz` is usually in
   `smali/com/foo/bar/Baz.smali`, or in `smali_classes2/` and later when the APK
   has multiple DEX files.

   ```text
   Lcom/foo/bar/Baz;->methodName(Ljava/lang/String;I)Z
   ```

   Record the full descriptor: return type and every parameter type.

7. Select anchor instructions.

   Pick instructions that are stable across app updates:

   - Unique string constants.
   - Calls to stable Android or library APIs.
   - Field accesses with stable types.
   - Resource id loads.
   - Opcodes with distinctive neighbours.

   Avoid instructions whose registers or ordering R8 may rewrite between
   versions. Record the instruction index and surrounding smali.

8. Produce fingerprint evidence for `morphe-patch-builder`.

## Target hunting recipes

### Ad SDKs

```bash
rg -l -i 'admob|applovin|unityads|ironsource|vungle|adcolony|chartboost|facebook ads' \
   workspace/<app>/jadx/sources -g '*.java'
rg -n -i 'loadAd|showAd|interstitial|rewarded|banner' \
   workspace/<app>/jadx/sources -g '*.java'
```

Follow the loader to the decision method: `shouldShow`, `canShow`, `isLoaded`,
`isAdAvailable`. Prefer one gate over many view changes. Check rewarded ads
separately.

### Billing and entitlements

```bash
rg -n -i 'isPremium|isSubscribed|isPro|purchase|billing|license|entitle' \
   workspace/<app>/jadx/sources -g '*.java'
rg -n 'Lcom/android/billingclient|Lcom/android/vending' workspace/<app>/smali
```

Find the source of truth: local flag, billing state, receipt response or server
model. Patch the feature gate when the purchase flow has side effects.

### Telemetry

```bash
rg -n -i 'firebase|analytics|adjust|appsflyer|segment|logEvent|trackEvent' \
   workspace/<app>/jadx/sources -g '*.java'
rg -n 'const-string.*(events|analytics|tracking)' workspace/<app>/smali
```

Prefer disabling the client once over deleting every call. Do not remove crash
reporting unless asked.

## Dalvik bytecode verification

Before declaring a target, prove it in smali:

- [ ] Full descriptor matches: class, method name, parameter types, return type.
- [ ] The method body contains the expected branch, field or call.
- [ ] Callers are known, and the one you patch is the one that controls behavior.
- [ ] The instruction index is recorded with the surrounding smali.
- [ ] Register usage is understood. Parameters are `p*`, locals `v*`.
- [ ] The method is unique (`rg` count) or a second trait disambiguates it.
- [ ] The fingerprint candidate does not rely on an obfuscated name.

## Finding target methods checklist

- [ ] App package and exact version recorded.
- [ ] Google Play listing ID checked and reconciled with the APK package.
- [ ] Entry point found: activity, service, receiver or library callback.
- [ ] Call chain traced to the smallest deciding method.
- [ ] Full smali descriptor recorded, including return type and parameters.
- [ ] Overloads and duplicate implementations checked.
- [ ] Stable strings, method calls and field types listed.
- [ ] Instruction indexes and exact smali snippets captured.
- [ ] Candidate `definingClass` / `returnType` / `parameters` / filters proposed.
- [ ] Play Integrity / Firebase App Check / PairIP mechanism classified (local | client gate | server verdict; include `com.pairip.*` license/VM checks) with evidence; `Root Mount required` recorded.
- [ ] Re-sign auth/header checks recorded (`X-Android-Cert` signature pinning, Digital Asset Links / OAuth Custom Tab fallback risk) or "none found".
- [ ] Form factor / variant recorded (Android TV LEANBACK_LAUNCHER, IME InputMethodService, React Native `index.android.bundle` + OkHttp/MMKV, free-vs-pro package mismatch) when present.
- [ ] Native `.so` targets listed per ABI (SHA-256, embedded-string offsets, `loadLibrary` site) or "none found".
- [ ] Evidence saved outside `workspace/` if it must survive cleanup.

## Target report handoff

Use this format so the patch builder has everything it needs:

```text
App: <name>
Package: <package name>
Play Store ID: <package id or "same as APK">
Version: <versionName> (<versionCode>)
APK type: APK | APKM | XAPK
Form factor / variant: <phone | Android TV LEANBACK_LAUNCHER | IME InputMethodService | React Native | free-vs-pro package mismatch>
Feasibility: client-side | server-side | mixed | unknown
Integrity: local-cert | client-gate | server-verdict (evidence) · Root Mount required: yes | no | unknown
Re-sign auth/header: <X-Android-Cert header pinning | Digital Asset Links OAuth Custom Tab fallback | none found>
Native targets: <libfoo.so arm64 SHA-256 … + string offsets + loadLibrary site> | none found
Target Java: <class>#<method>
Target smali: L<class>;-><method>(<params>)<return>
Why this method: <behavior it decides>
Instruction matches:
  - index <n>: <smali instruction> (anchor: string / call / field / opcode)
  - index <n>: <smali instruction>
Candidate fingerprint:
  definingClass: <type or "this">
  returnType: <type>
  parameters: <list>
  filters: <ordered list>
  location: <default | MatchAfterImmediately | MatchAfterWithin(n) | ...>
Resources: <ids, strings, files>
Risks: <obfuscation, multiple targets, version differences>
```

## Rules

- Do not write patch code in this phase. Evidence first.
- Do not treat decompiled Java as the patch target. Morphe patches operate on
  Dalvik bytecode and smali.
- Do not use obfuscated class or method names as fingerprint traits. They change
  between app releases.
- Do not declare a target from one string match. Cross-check the method,
  its callers and its descriptor.
- If jadx fails on a DEX, use apktool smali. If apktool fails, use jadx.
- Do not copy proprietary app code into the repository. Keep notes and short
  smali snippets only in `workspace/`.

## Sources

- `docs/2_1_setup.md` - reverse engineering tools and prerequisites.
- `docs/2_2_1_fingerprinting.md` - what a fingerprint can describe.
- `docs/3_structure_and_conventions.md` - naming and documentation conventions.
- `docs/4_apis.md` - APIs used after the target is found.
