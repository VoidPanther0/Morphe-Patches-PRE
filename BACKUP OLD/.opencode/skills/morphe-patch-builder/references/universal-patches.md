# Universal patch patterns (golden reference)

Reusable Morphe 2.9.0 shapes for a generic target (`com.example.app`).
Check every API name in `docs/4_apis.md` before coding; fingerprints below
describe *mechanisms* — each app still needs its own target evidence
(`apk-reverse-engineer`). No app-specific class, package or fingerprint is
prescribed here; derive those per target.

## 1. Allow screenshots / screen recording (`FLAG_SECURE`)

Pick the variant matching how the app enforces it:

| Variant | Mechanism | Patch shape |
|---|---|---|
| Extension, live toggle | App re-adds `FLAG_SECURE` per screen | Hook `MainActivity.onResume` → extension `window.clearFlags(FLAG_SECURE)` every resume, guarded by a settings switch + app lock state. Re-applying on resume is the point — apps re-add the flag. |
| Build-time force-arg | App calls an adder / setter | Adder method → `returnEarly()`; `setRecentsScreenshotEnabled(Z)` prepend `const/16 p1, 0x1`; detection-holder boolean field forced `false` after its store → capture callbacks never register. |
| Flutter plugin | `NoScreenshotPlugin`-style bridge | Find its add/clearFlags methods structurally; route to an extension controller (`clearFlags(0x2000)` = `FLAG_SECURE`, restore only if `secureRequested`); suppress capture-callback registration. |
| Universal bit-clear | Any `Window.addFlags/setFlags` call site, no fingerprint | `classDefForEach` scan matching `MethodReference` to `Window.addFlags/setFlags`; backward-scan to the preceding `const` and clear the `0x2000` bit (and the mask register for `setFlags`). Companion: `SurfaceView.setSecure(...)` arg forced `const/4 ..., 0x0`. Silent no-op when the value is not a literal in the same block — count and log patched sites, never assume. |

Also neutralise side channels when present: `SentryAndroidOptions.setAttachScreenshot`
→ `returnEarly()`, `setDisablePreviewScreenshots(...)` call sites, and
Android 14+ screenshot-detection registration. Generic recipe: hook
`onResume`/`onCreate` → extension `clearFlags(FLAG_SECURE)`.
Three layers to cover when present: (a) `onResume` hook calling
`window.clearFlags(FLAG_SECURE)` on every resume (apps re-add the
flag, so re-apply per resume); (b) plugin-level overrides (secure-off→on
delegation, no lifecycle-callback registration for capture); (c) recents
path (no-op secure-window helper, force preview-enabled arg `true`,
force the detection-init boolean `false` after its store). Live toggles
use a controller that tracks the requested state (ref-counted
add/clear) instead of a one-time clear.

## 2. Screenshot-detection bypass

Detection is separate from display blocking. If the app only *observes*
captures (callbacks/listener registration), suppress registration itself —
the build-time variant above does this by forcing the holder flag `false`
before registration runs. Do not clear the flag and leave observers armed:
the app still learns a screenshot happened.

Universal variant: scan for subclasses of `ContentObserver` /
`FileObserver` and `returnEarly()` their `onChange` / `onEvent` methods,
gated by two booleans (`blockContentObservers`, `blockFileObservers`).
Backward const-scans and observer scans need a patched-site count in the
log; a zero count means the mechanism differs in this app, not success.

## 3. Install-source / installer spoofing

Universal getter-rewrite shape: scan for calls to
`PackageManager.getInstallerPackageName`, `InstallSourceInfo.getInstalling/
Initiating/OriginatingPackageName` and `getPackageSource`; replace the
following `move-result-object` with `const-string <installer>` (choice
option, default `com.android.vending`; `com.android.shell` = ADB sideload),
and force the int source result to `0x2`. Enumerate whichever of these
getters the target actually calls — count and log the sites rewritten.
This only fools *client* checks of the installer value — a server that
re-validates install source from its own records is unaffected.

- **Local installer check (client-side, patchable):** PairIP-style
  `performLocalInstallerCheck` / `isLocalCheckPassed` → `returnEarly(true)`,
  opt-in via an `includeLocalChecks` option. Only when the check completes
  on-device; a server-side installer verdict is not patchable.
- **Vendor signature acceptance:** fingerprints on
  `GoogleSignatureVerifier` (strings `com.android.vending`,
  `com.google.android.gms`) are used to accept the MicroG vendor package
  alongside Google's. Reuse the mechanism, not the targets.
- A generic `getInstallerPackageName` hook still needs per-app evidence:
  fingerprint the exact checking method by its strings/calls first
  (`apk-reverse-engineer`), then decide client vs server from its callers.

## 4. Strip sensitive manifest permissions

Manifest-only patch shape (`RemovePermissionsPatch`):

```kt
execute {
    document("AndroidManifest.xml").use { doc ->
        doc.removePermissions(setOf("android.permission.INTERNET"))
    }
}
```

Helper rule: reverse-iterate `uses-permission` **and** `uses-permission-sdk-23`
nodes matching `android:name`, remove, count and log
(`.ai/steering/08-advanced-patch-patterns.md`). Grouping pattern: one
boolean option per permission family (location/contacts/sms-call-log/phone/
sensors/calendar/nearby default `true`; camera-mic/storage/notifications
default `false`) so users opt into breaking changes per family.
Pitfalls: only exact names passed are removed — companion permissions
(`ACCESS_NETWORK_STATE`) are not auto-removed; verify the plugin/service
the permission gates is dead before removal; cap legacy permissions with
`maxSdk` attributes where the manifest splits them; removing
`INTERNET` from an app that needs it offline-breaks features, so gate
behind an option and document which features die.

## 5. MicroG / GmsCore signature spoofing

Support-patch shape (shared `shared/gms/` helper). This stubs
**client-side** gates only; it cannot forge a server verdict (see §7).

- Client Play Integrity gate: method containing the failure log string →
  prepend a success-object return: `const-string` + `new-instance` of the
  success type discovered from the method's own `new-instance`/`(String)<init>`
  pair, then `return-object`.
- `isGooglePlayServicesAvailable(...)` → `returnEarly(0)`;
  service-check thrower → `return-void`.
- `CredentialProviderFrameworkImpl.isAvailableOnDevice(...)` → `false`
  (forces the Play-Services credential path; avoids the Android 14+
  system-provider requirement).
- Rewrite GMS strings/permissions/actions/authorities/credential types
  `com.google...` → vendor group (`org.microg` / configured id).
- Manifest `<meta-data>`: `$gmsCorePackageName.SPOOFED_PACKAGE_NAME`,
  `...SPOOFED_PACKAGE_SIGNATURE` = original cert SHA-1, vendor
  `MICROG_PACKAGE_NAME`, `<queries><package>`, and
  `org.microg.gms.permission.FAKE_PACKAGE_SIGNATURE`.
- Credential routing: reconstruct MicroG's Bundle-shaped credential
  response/exception from framework parcelable shapes (do not leave
  MicroG's raw `Bundle` extras where framework code expects
  parcelables); for PendingIntent start APIs, apply the BAL opt-in
  (7-arg `startIntentSenderForResult`) when routing the vendor path.
- Inverted availability note: under Root Mount the original installer is
  visible, so the MicroG patch is `UNAVAILABLE`/skipped there; under a
  re-signed standard install it is required. Do not enable both at once.
- Root signals: stub every boolean provider feeding flags (library check,
  legacy system-path check, su-path detection) with
  `returnEarly(false)` — needed when the flag is sent to analytics or
  server params, not only where a UI gate reads it.
- License-SDK local checks (signature+installer): stub entry points
  with `returnEarly()`, local-check booleans with `returnEarly(true)`,
  and require a matched-count minimum (fail the patch when the count
  is below it) rather than unconditional pass. One variant skips the
  native VM loader entirely when its only caller is stubbed.
- Firebase cert spoof (when the app sends `X-Android-Cert`): replace the
  hex-encoder result feeding FirebaseInstallations headers with the
  original cert SHA-1 constant. Keep MicroG cert and Firebase cert options
  in sync — without it, the Firebase Installations API returns `403`.
  SHA-1 (header) and SHA-256 (Compatibility `signatures`) are different
  fields; record both, do not mix them.
- Root-Mount installs do not need the MicroG patch; it is for re-signed
  installs where the client gates are the only obstacle.

## 6. Force display refresh rate

| Variant | Shape |
|---|---|
| Extension | On a lifecycle hook, pick the highest `Display.Mode` at the current physical resolution → `attrs.preferredDisplayModeId = best.modeId; window.setAttributes(attrs)`. Save/restore the previous mode on toggle-off. |
| Inline smali | Synthetic static `applyRefreshRate(Activity)` injected into the app, called from `onCreate`/`onResume` with **0 local registers** (composes with other lifecycle patches). Set **both** `preferredDisplayModeId` and `preferredRefreshRate`: ceiling option (`max`/`120`/`90` → `Float.MAX_VALUE`/`121.5f`/`91.5f`, slightly above nominal so the mode actually engages). Wrap in try/catch-all. |

Pitfall: `preferredDisplayModeId` alone is insufficient on some OEMs —
that is why the inline variant also sets `preferredRefreshRate`.

## 7. The client-vs-server rule (read first)

Three different mechanisms, three different verdicts:

1. **Local cert/signature check** (hash compared on-device) — patchable on
   re-signed builds (return the original digest / `returnEarly`).
2. **Client Play Integrity gate** (token requested, failure handled
   locally) — stubbable (§5), but only buys you the local path.
3. **Server verdict** (backend — e.g. an `/auth/verify_*` endpoint on
   `com.example.app` — demands `PLAY_RECOGNIZED` bound to the original
   signing cert) — **not fixable by any client patch**. Re-signed builds
   fail login. The working configuration is Morphe Root Mount (bind-mount
   over the stock install so package/cert/data dir are the originals)
   with root hidden well enough for `MEETS_DEVICE_INTEGRITY`, plus
   root-signal spoofing against device-fingerprint SDKs
   (`test-keys`→`release-keys`, `su`/`adb`/`emulator`/`debugger` signals
   forced clean).

Recon must classify which mechanism an app uses before patch work starts
(`apk-reverse-engineer`, feasibility gate; `.ai/agents/apk-recon.md`).
