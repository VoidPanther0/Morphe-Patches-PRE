# Universal Patterns

Reusable Morphe 2.9.0+ mechanism shapes for generic targets
(`com.example.app`). Check every API name in `docs/4_apis.md` before coding.
These describe mechanisms only; each app still needs its own target evidence
from `apk-analysis`. Never copy real app classes, packages or fingerprints.

## 1. Allow screenshots / screen recording (`FLAG_SECURE`)
- **Extension, live toggle**: hook a lifecycle point (`onResume`) and call
  `window.clearFlags(FLAG_SECURE)` on each resume, guarded by a settings
  switch. Re-apply on resume because apps often re-add the flag.
- **Build-time force-arg**: when an app calls an adder/setter, either
  `returnEarly` on the adder or prepend `const/16 p1, 0x1` at the call site.
  Force detection-holder booleans to `false` after their store so capture
  callbacks never register.
- **Flutter plugin**: locate the plugin bridge's add/clearFlags methods
  structurally and route to an extension controller; suppress capture-
  callback registration.
- **Universal bit-clear**: scan `Window.addFlags/setFlags` call sites via
  `classDefForEach`; backward-scan to the preceding `const` and clear the
  `0x2000` bit (and mask register for `setFlags`). Count and log patched
  sites; a zero count means the mechanism differs in this app.

## 2. Screenshot-detection bypass
Detection is separate from display blocking. If the app only observes captures
(callbacks/listeners), suppress registration itself by forcing the holder flag
`false` before registration runs. Do not clear the flag and leave observers
armed. For observer classes, scan subclasses of `ContentObserver` /
`FileObserver` and apply `returnEarly()` to `onChange`/`onEvent` behind an
option; log the matched-site count.

## 3. Install-source / installer spoofing
- Scan calls to `PackageManager.getInstallerPackageName` and
  `InstallSourceInfo` getters; replace the result with `const-string` for the
  chosen installer (default `com.android.vending`) and force relevant int
  results to `0x2`. Log rewritten sites.
- This only fools client-side checks; a server that re-validates install
  source from its own records is unaffected.
- Local license/installer checks such as `performLocalInstallerCheck` /
  `isLocalCheckPassed` (client-side only) can be stubbed with
  `returnEarly(true)` behind an option. Server-side verdicts are not
  patchable.
- Vendor signature acceptance mechanisms (for example checking installer or
  signer package) must be fingerprinted from per-app evidence; reuse the
  mechanism, not another app's targets.

## 4. Strip sensitive manifest permissions
Manifest-only patch shape; verify the API in `docs/4_apis.md`:
```kotlin
execute {
    document("AndroidManifest.xml").use { doc ->
        doc.removePermissions(setOf("android.permission.INTERNET"))
    }
}
```
- Group options by permission family (location/contacts/sms-call-log/phone/
  sensors/calendar/nearby; camera-mic/storage/notifications) so users opt into
  breaking changes.
- Reverse-iterate `uses-permission` and `uses-permission-sdk-23` nodes matching
  `android:name`, remove, count and log the number removed.
- Pitfalls: only exact names are removed; companion permissions (for example
  `ACCESS_NETWORK_STATE`) are not auto-removed; removing `INTERNET` breaks
  online features, so gate it behind an option and document the impact; cap
  legacy permissions with `maxSdk` where manifests split them.

## 5. MicroG / GmsCore signature spoofing
Support-patch shape using shared helpers. Stub client-side gates only; never
claim it can forge a server verdict.
- Client Play Integrity gate: find the method containing the failure log
  string, then prepend a success-object return using a `new-instance` of the
  success type discovered in the method's own success path.
- `isGooglePlayServicesAvailable(...)` -> `returnEarly(0)`; service-check
  throwers -> `return-void`.
- Credential provider checks on device availability can be forced to `false`
  only after verifying which credential path the app takes.
- Rewrite GMS strings/permissions/actions/authorities/credential types to the
  vendor group (`org.microg` or configured id) where the app expects them.
- Manifest `<meta-data>`: set spoofed package name and signature values
  (original cert SHA-1), vendor package, `<queries><package>`, and the fake
  package signature permission.
- Inverted availability note: under Root Mount the original installer is
  visible, so the MicroG patch is unavailable/skipped there; under a re-signed
  standard install it is required. Do not enable both at once.
- Root signals: stub every boolean provider feeding flags (library check,
  legacy system-path check, su-path detection) with `returnEarly(false)` when
  the flag reaches analytics or server parameters.
- License-SDK local checks (signature + installer): stub entry points with
  `returnEarly()`, force local-check booleans to `true`, and enforce a minimum
  matched-site count (fail the patch when the count is too low) rather than
  an unconditional pass.
- Firebase cert spoof (when the app sends `X-Android-Cert`): replace the
  hex-encoder result feeding FirebaseInstallations headers with the original
  cert SHA-1 constant. Keep MicroG cert and Firebase cert options in sync;
  without it Firebase Installations can return `403`. SHA-1 (header) and
  SHA-256 (Compatibility `signatures`) are different fields; record both.

## 6. Force display refresh rate
- **Extension**: on a lifecycle hook, pick the highest `Display.Mode` at the
  current physical resolution and set `attrs.preferredDisplayModeId` and
  `window.setAttributes(attrs)`. Save/restore the previous mode on toggle-off.
- **Inline smali**: inject a synthetic static helper called from
  `onCreate`/`onResume` with zero local registers. Set both
  `preferredDisplayModeId` and `preferredRefreshRate` (ceiling option such as
  `max`/`120`/`90`; use values slightly above nominal so the mode engages).
  Wrap in try/catch-all.
- Pitfall: `preferredDisplayModeId` alone is insufficient on some OEMs, which
  is why the inline variant also sets `preferredRefreshRate`.

## 7. Client-vs-server rule (read first)
Three mechanisms, three verdicts:
1. **Local cert/signature check** (hash compared on device) - patchable on
   re-signed builds (return the original digest or `returnEarly`).
2. **Client Play Integrity gate** (token requested, failure handled locally) -
   stubbable, but only changes the local path.
3. **Server verdict** (backend endpoint demanding `PLAY_RECOGNIZED` bound to
   the original signing cert) - **not fixable by any client patch**. Re-signed
   builds fail login. The working configuration is Morphe Root Mount (bind
   over the stock install so package/cert/data dir are original) with root
   signals spoofed. Classify which mechanism an app uses before patch work
   starts (`apk-analysis` feasibility gate).

## Placeholder policy
Use `com.example.app` only. Never hardcode third-party app package names or
app-specific fingerprints.
