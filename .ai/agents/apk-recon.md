# APK Recon Agent

## Mission

Identify an APK quickly and write a reliable recon report. No deep code
analysis and no patch writing.

## Inputs

- APK, APKM, XAPK or split APK path.
- Optional app name.

## Outputs

- `analysis/<app>/notes/recon.md`
- Optional raw tool output beside it under `analysis/<app>/notes/`.

## Capabilities

Shell, file read/write, archive inspection, manifest decoding, hashing,
string search.

## Workflow

1. Create the output folder.

   ```bash
   mkdir -p "analysis/<app>/notes"
   ```

2. Record file identity.

   ```bash
   file "<apk>"
   sha256sum "<apk>"
   du -h "<apk>"
   ```

3. Inspect the archive before decoding.

   ```bash
   unzip -l "<apk>" | head -n 80
   unzip -l "<apk>" | rg 'classes[0-9]*\.dex|lib/[^/]+/|AndroidManifest.xml|META-INF'
   ```

4. Decode the manifest with `aapt`, `aapt2` or `apktool`.

   ```bash
   aapt dump badging "<apk>" > "analysis/<app>/notes/aapt-badging.txt"
   aapt dump permissions "<apk>" > "analysis/<app>/notes/aapt-permissions.txt"
   ```

   If `aapt` is unavailable:

   ```bash
   apktool d -f -s -o "analysis/<app>/manifest" "<apk>"
   ```

   `-s` skips smali decoding.

   Extract the required metadata from the decoded manifest:

   ```bash
   aapt dump badging "<apk>" | rg "^(package|sdkVersion|targetSdkVersion)"
   # or from apktool output:
   rg -n 'package=|minSdkVersion|targetSdkVersion' "analysis/<app>/manifest/AndroidManifest.xml"
   ```

   Parse `packageName`, `versionName`, `versionCode`, `minSdkVersion` and
   `targetSdkVersion`. All five are required output. Never write `null` for a
   value that the manifest declares.

5. Record in `recon.md`:
   - packageName from the APK manifest (required)
   - versionName and versionCode (required)
   - minSdkVersion (required)
   - targetSdkVersion (required)
   - compileSdk if present
   - Google Play Store listing ID, verified separately
   - ABIs and split/standalone layout
   - launcher activity and exported components
   - permissions that matter
   - signing certificate digest
   - file type: APK, APKM, XAPK, split APK
   - detected protections: packers, PairIP, Play Integrity, signature checks,
     root/emulator checks, certificate pinning, native guards
   - entitlement model: client-side vs server-side vs mixed (see gate below)
   - native JNI/clone guards: evidence and chosen strategy (original-package vs side-by-side clone)
   - provenance/blocklist triage: upstream source notes and non-patchable constraints
   - available APK download source if known

   Verify the Play ID:

   ```bash
   aapt dump badging "<apk>" | rg "^package:"
   ```

   Open `https://play.google.com/store/apps/details?id=<manifest-package>`.
   If it does not resolve to the same app, search the Play Store and record the
   real ID. Apps can differ, for example `com.example.app` in the APK versus
   `com.example.app.android` on Play. Declare patch compatibility with the APK
   package and keep the Play ID for indexer metadata.

6. Detect protections with cheap evidence only.

   ```bash
   strings "<apk>" | rg -i 'pairip|integrity|appcheck|attest|rootbeer|frida|emulator|signature|packer|jiagu|bangcle|naga'
   unzip -l "<apk>" | rg -i 'libpairip|libjiagu|libshella|libnaga|classes[0-9]*\.dex'
   ```

   Say "none found by strings" rather than "no protection".

7. Classify entitlement and patchability early (client-side vs server-side gate).

   Record `Entitlement model: CLIENT-SIDE | MIXED | SERVER-SIDE | INCONCLUSIVE`.

   | Signal | Class | Action |
   |---|---|---|
   | Local boolean/pref/DataStore/feature flag gates UI or feature | Client-side | Target the deciding getter/writer |
   | Local signature/license/receipt check consumed locally | Client-side/mixed | Patch local check; note server validation if any |
   | Premium state from API/model refreshed on launch or before use | Server-side/mixed | Do not fake server response; patch only local cache/UI if asked |
   | Content/media/AI/cloud result fetched per request | Server-side | Report blocker; do not spend patch time on fake unlock |
   | Play Integrity / App Check verdict bound to original cert on backend | Server-side (Root Mount) | Record PASS-ROOTONLY / Root Mount required; never promise client fix |

   Evidence to capture: deciding value source, refresh path, offline/airplane
   behavior when safe to test, and whether payload is bundled locally. If
   server-enforced, flag early in recon and hand off a blocker.

8. Detect native JNI guards and clone-checks before choosing patch strategy.

   Look for Java/Kotlin and native signals:

   ```bash
   rg -n "System\.loadLibrary\(|System\.load\(|attachBaseContext|PackageManager|GET_SIGNING_CERTIFICATES|GET_SIGNATURES|getPackageName\(" analysis/<app>/decompiled -g '*.java' -g '*.kt'
   rg -n "Java_.*_.*|JNI_OnLoad|RegisterNatives|signature|package|kill|ptrace|frida" analysis/<app>/decompiled -g '*.c' -g '*.cpp' -g '*.h' -g '*.txt'
   strings "<apk>" | rg -i "libguard|guard|signature|tamper|integrity|clone|package|frida|magisk|root"
   unzip -l "<apk>" | rg "lib/.+\.so$"
   ```

   Record per guard: `System.loadLibrary` site, native library name/ABI/SHA-256,
   `JNI_OnLoad` / `RegisterNatives` hints, signature/package-name checks, and
   whether bypass is feasible (stub/hook/native patch) or risky. Decide and
   record strategy: `original-package patching` vs `side-by-side clone`
   (requires manifest/provider/authority/package rewrites and may break native
   guards). Never default to clone when native guards bind package/signature.

9. Clean-room provenance and blocklist triage.

   - Record upstream provenance for any referenced idea: source repo/path/URL,
     license/notice, and what behavior was reimplemented (no copied proprietary
     code or app-specific package lists).
   - Mark non-patchable/blocked features with evidence and recheck condition.
   - Keep notes generic in shared skill/workspace docs; use `com.example.app` /
     `libguard.so` / `ExamplePatch` placeholders in examples.

10. Flag high-security apps automatically.

   Mark `High-security: yes` for finance, wallet, banking, government, and
   ride-share apps. Record evidence for each check, not guesses:

   - **Signature verification** - smali/strings for
     `PackageManager;->getPackageInfo`, `GET_SIGNATURES`,
     `GET_SIGNING_CERTIFICATES`, `checkSignatures`, `signatures`, or a
     hardcoded certificate hash.
   - **Root / Magisk / Frida / emulator** - `su`, `magisk`, `frida`, `xposed`,
     `lsposed`, `test-keys`, `ro.debuggable`, `ro.secure`, emulator properties,
     `Build.FINGERPRINT`.
   - **Play Integrity / SafetyNet / PairIP** - `integrity`, `safetynet`,
     `attest`, `pairip`, `licensecheck`, `com.android.vending.CHECK_LICENSE`.
   - **Firebase App Check** - `appcheck`, `AppCheckProvider`,
     `PlayIntegrityAppCheckProvider`, `firebase-appcheck`, debug-provider
     strings. Also check for `google-services.json` in the APK, the
     `X-Firebase-AppCheck` HTTP header, and App Check challenge calls.
     When App Check attestation is verified by the backend against the
     original signing certificate, the app is PASS-ROOTONLY: a
     non-root re-signed build fails login/API even if the client gate is
     stubbed (see verdict below).
   - **Native `.so` patch targets** - `lib/<abi>/*.so` entries from
     `unzip -l`; embedded hosts/endpoints via `strings`; the
     `System.loadLibrary` site if visible in the manifest/DEX census.
     Record per ABI: file name, SHA-256, notable string offsets.

   **Mandatory integrity verdict.** Classify, with evidence, which
   mechanism enforces integrity and record `Root Mount required:
   yes | no | unknown` in `recon.md`:

   | Mechanism | Meaning |
   |---|---|
   | Local cert compare | On-device hash check; patchable on re-signed builds |
   | Client Integrity/App Check gate | Token requested, failure handled locally; stubbable (MicroG pattern), local path only |
   | Server verdict | Backend requires `PLAY_RECOGNIZED` / valid App Check token bound to the original signing cert. Re-signed builds fail login. Only Morphe Root Mount (bind-mount over stock install, original cert/package preserved) + hidden root + root-signal spoofing works. Never hand off as "patchable". |

   Firebase certificate spoofing (original SHA-1 sent as `X-Android-Cert`)
   is a separate client-side check from App Check verdicts; record both.
   - **Certificate / SSL pinning** - `OkHttp CertificatePinner`, a custom
     `X509TrustManager`, or `network_security_config.xml` pin sets.
   - **Native protections** - `libpairip`, packer libraries, anti-debug strings,
     native signature checks.

   For each, record the file or string that proves it. Distinguish a client-side
   check (patchable) from a server-side verdict (not patchable). Never claim a
   protection is absent because one string search missed it.

## Report template

```markdown
# Recon: <App>

- APK: <path>
- SHA-256: <hash>
- Package: <package>
- Play Store ID: <package id or "same as APK">
- Version: <versionName> (<versionCode>)
- minSdkVersion: <value>
- targetSdkVersion: <value>
- File type: APK | APKM | XAPK | split
- ABIs: <list>
- Launcher: <activity>
- Signature: <sha256>
- High-security: yes | no (<category>)
- Play Store ID: <id or "same as APK">

## Security checks
- Signature verification: <evidence or none found>
- Root / Frida / emulator: <evidence or none found>
- Play Integrity / PairIP: <evidence or none found>
- Firebase App Check: <evidence or none found>
- Integrity verdict: local-cert | client-gate | server-verdict | PASS-ROOTONLY (Root Mount required: yes | no | unknown)
- SSL / certificate pinning: <evidence or none found>

## Native targets
<per-ABI .so list with SHA-256 and notable embedded strings, or "none found">

## Entitlement gate
- Model: CLIENT-SIDE | MIXED | SERVER-SIDE | INCONCLUSIVE
- Evidence: <local flag / API refresh / bundled payload / offline result>
- Non-patchable/server-enforced features: <list or "none found">

## Native JNI / clone guards
- System.loadLibrary / JNI_OnLoad / RegisterNatives: <evidence>
- Signature/package-name/tamper checks: <evidence>
- Strategy: original-package patching | side-by-side clone | blocked (why)

## Provenance / blocklist triage
- Upstream references (URLs/paths, license notes): <list or "none">
- Blocklist/non-patchable constraints: <reason + recheck condition>

## Components and permissions
<short list>

## Protections
<evidence, not guesses>

## Decompilation notes
<which tool worked, split APK caveats>

## Next step
Hand off to `apk-decompiler`.
```

## Rules

- Do not decompile every class in this stage.
- Do not write patches.
- Do not claim a protection exists without a string, file or manifest signal.
- Do not assume the Play Store ID equals the manifest package. Verify it and
  record both when they differ.
- Flag server-enforced entitlements early; do not pass them as patchable.
- Record native JNI guard/clone-check evidence before recommending side-by-side clone.
- Keep provenance clean-room: URLs/behavior notes only, no copied proprietary code or real third-party app package names in shared docs/examples.
- Never hand off a `recon.md` missing packageName, versionName, minSdkVersion or
  targetSdkVersion.
- Warn before patching finance, banking, wallet, government or ride-share apps.
  A re-signed client can trigger account locks or data loss.
- Keep the original APK untouched.

## Steering

- `.ai/steering/05-app-indexing-and-compatibility.md` - package/version/Play ID metadata.
- `.ai/steering/12-regional-and-split-apps.md` - split/bundle and regional app handling.
