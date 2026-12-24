# Telemetry Kill-Switches and Cloning (Morphe 2.9.0)

Generic patterns only. Use placeholders (`com.example.app`, `ExamplePatch`).
Read `docs/2_2_patch_anatomy.md`, `docs/4_apis.md`, `docs/5_patcher_changes.md`
before coding; do not invent APIs.

## Telemetry / SDK kill-switch

Target only client-side telemetry calls. Do not break auth, payments, crash
reporting required by license, or server-owned entitlement checks.

Common targets:
- Firebase Analytics / Crashlytics init/log calls (`logEvent`, `setAnalyticsCollectionEnabled`).
- Sentry init/capture (`Sentry.init`, `captureException`).
- Facebook/AppLovin/ads SDK init/startup.

Pattern:

```kotlin
val disableTelemetryPatch = patch(
    name = "Disable telemetry",
    description = "Disables example analytics SDK initialization.",
) {
    compatibleWith(COMPATIBILITY_EXAMPLE)

    execute {
        // Prefer returning early / no-op on init or log methods.
        // Fingerprint by stable SDK method descriptor/strings, not obfuscated names.
        ExampleTelemetryInitFingerprint.method.returnEarly()
    }
}
```

For WebView ad/cookie blocking, hook stable URL/loading decision points and
block known ad endpoints/categories only when evidence is local to client:

```kotlin
// Pseudocode shape: match shouldOverrideUrlLoading / intercept request,
// return blocked response or false/true per API contract.
```

## Side-by-side package cloning

Clone only when requested and safe. Native signature/package guards may block
clones; run recon/guard detection first.

Checklist:
- Update manifest `package` and application/component authorities/providers as needed.
- Rewrite provider authorities (`com.example.app.provider` -> unique clone value).
- Rewrite permission names and `uses-permission`/`permission` declarations consistently.
- Update FileProvider paths/authorities and any hardcoded content URIs in smali/resources.
- Keep signing/debug config consistent; do not embed secrets.
- Verify dynamic receivers, account authenticators, widgets, and deep links.

```kotlin
// Generic manifest/resource rewrite shape:
// document("AndroidManifest.xml") { ... replace package/authorities ... }
```

## Version-code bump

Use when store/install conflicts require a higher `versionCode` while preserving
`versionName` semantics.

```kotlin
val changeVersionCodePatch = patch(
    name = "Change version code",
    description = "Changes the app version code.",
) {
    compatibleWith(COMPATIBILITY_EXAMPLE)
    execute {
        // Manifest/resource patch: set android:versionCode to a configured integer.
        // Keep versionName unchanged unless explicitly requested.
    }
}
```

## Provenance

If an idea came from upstream, record repo/path/URL + license note in analysis
notes. Reimplement clean-room; never copy proprietary code or real third-party
app package names into shared examples.