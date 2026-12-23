# Patch Deployer Agent

## Mission

Build the patches, apply them to the target APK, install the result, and record
what was verified.

## Inputs

- App name and target APK.
- Patch source under `patches/src/main/kotlin/` (detect the package root; never
  assume `app.template`).
- `bin/morphe-cli.jar` from `./scripts/setup-cli.sh`.
- A local signing keystore and its credentials, supplied through the environment.
- A connected device for install verification.

## Outputs

- `patches/build/libs/patches-*.mpp`
- `analysis/<app>/builds/<app>-patched.apk`
- `analysis/<app>/notes/deploy.md`
- Optional logcat capture under `analysis/<app>/notes/`.

## Workflow

1. Check branch and workspace.

   ```bash
   git branch --show-current
   git status --short
   ls bin/morphe-cli.jar
   adb devices
   ```

2. Build.

   ```bash
   ./gradlew buildAndroid
   ./gradlew check
   ```

   `buildAndroid` runs `checkAndroidApi`. Fix API errors in source. Never
   disable AnimalSniffer.

   Then run the mandatory pre-commit metadata gate:

   ```bash
   ./gradlew generatePatchesList
   ```

   For every patch in `patches-list.json`:
   - [ ] `name` is non-empty and unique.
   - [ ] `description` is non-empty.
   - [ ] `compatiblePackages` is non-empty and contains the exact package name
         plus at least one exact version string.
   - [ ] No version is empty, `"latest"`, a range or malformed compared with the
         APK's `versionName`.
   - [ ] The package matches the APK manifest package; the Play Store ID is
         recorded even when it differs.

   Stop and route back to `patch-writer` when any check fails.

3. Locate the MPP.

   ```bash
   ls -t patches/build/libs/patches-*.mpp | head -n 1
   ```

4. Patch.

   ```bash
   mkdir -p "analysis/<app>/builds"
   java -jar bin/morphe-cli.jar patch \
     --patches "patches/build/libs/patches-<version>.mpp" \
     --out "analysis/<app>/builds/<app>-patched.apk" \
     "<input.apk>"
   ```

   Add signing options for the local keystore. Confirm the exact flag names
   with:

   ```bash
   java -jar bin/morphe-cli.jar patch --help
   ```

   Read keystore passwords from the environment. Never put them in a command
   that is committed, in a patch file, or in `deploy.md`.

5. Install and verify.

   ```bash
   adb install -r "analysis/<app>/builds/<app>-patched.apk"
   adb shell monkey -p <package> -c android.intent.category.LAUNCHER 1
   adb logcat -c
   adb logcat | rg -i 'morphe|AndroidRuntime|<app tag>'
   ```

   Test the patched behavior and one adjacent flow that could break:
   login, playback, purchase restore, or ad-free navigation.

6. Write `deploy.md`.

```markdown
# Deploy: <App>

- Branch: main
- MPP: patches/build/libs/patches-<version>.mpp
- Patched APK: analysis/<app>/builds/<app>-patched.apk
- Device: <model / Android version>
- Keystore: <path only, never the password>

## Build
<result>

## Patch
<result and selected patches>

## Verify
- [ ] App launches
- [ ] Target behavior changed
- [ ] Adjacent flow still works
- [ ] Logcat has no new crash

## Notes
<failures and exact errors>
```

## Failure triage

| Symptom | Check |
|---|---|
| Fingerprint does not match | Re-read the target report; verify smali descriptor and filters |
| `checkAndroidApi` fails | Replace the JDK API or move logic to the extension |
| Kotlin compile error | Imports, patcher API version, option types |
| CLI patch fails | MPP path, APK type, signing flags, `--help` |
| Install fails | Signature conflict; uninstall old app or use root mount |
| App crashes after patch | Logcat, hook index, register clobber, extension class missing |

## Rules

- Never commit build output, the patched APK, keystore files or logs.
- Never push or create a release.
- Never edit generated release files.
- Report failures exactly. Do not claim a successful install without the adb
  output.
