# troubleshooting.md

## Common build failures and re-anchoring guidance

### Build fails with `Jack no longer supported`
- Morphe 2.9.0+ uses Kotlin JVM target 17. Update `compileOptions { sourceCompatibility JavaVersion.VERSION_17 }` and `kotlinOptions { jvmTarget = '17' }` in `build.gradle`.
- Ensure `tools.jar` from JDK 21 is on the classpath.

### `Error: Cannot find method` fingerprint
- The method signature changed in a new app version. Re-run `apk-analysis` to re-hunt the target.
- Update `Fingerprints.kt` with the new descriptor, or add a fallback fingerprint.

### `Gradle sync failed` after patch
- Check that `minSdk` in `AppTarget` matches the recon manifest values.
- Verify `compatiblePackages` has exact package/version pairs — a single bad entry breaks the build.

### `test` task fails after patch
- The smoke test may be exercising code paths affected by your patch. Review `@TempDir` test logic.
- Ensure no network calls or device interactions in the smoke test — it must be deterministic.

### `generatePatchesList` fails
- Validate metadata: `name` unique/non-empty, `description` non-empty ending with period,
  `compatiblePackages` non-empty with exact package/version, no duplicate names/malformed versions.
- Check that all `Fingerprints.kt` entries have corresponding `<Behavior>Patch.kt` files.

### `X-Android-Cert` mismatch after re-signing
- The app computes `X-Android-Cert` from its signing certificate. Re-signing changes the cert.
- Patch the code that computes or sends this header using `returnEarly` or header value override.

### MicroG + Firebase cert mismatch
- Keep MicroG cert and Firebase cert options in sync — without it, Firebase Installations returns `403`.
- SHA-1 (header) and SHA-256 (Compatibility `signatures`) are different fields; record both, do not mix them.

### Side-by-side clone not working
- If native guards bind package/signature, side-by-side clone is unavailable. Prefer original-package
  patching or explicit guard-bypass plan. Record `JNI_OnLoad`, `RegisterNatives`, signature/package/hash
  strings as evidence.

### Patches stop working after app update
- Update fingerprints by re-running `apk-analysis` on the new APK. Re-anchor using update-surviving
  anchors (unique strings, stable library calls, field types, interface loads, opcode neighbours).
- Update `Constants.kt` compatibility version and re-run `./gradlew generatePatchesList`.

## Placeholder Policy
Use `com.example.app` only. Never hardcode third-party app package names.