# Modern Stacks and Form Factors (Morphe 2.9.0)

Generic patterns only. Replace placeholders (`com.example.app`, `ExampleActivity`,
`libnative.so`, `<group-path>`, `<root-package>`) with values detected from the
target APK and this repo. Confirm API names in `docs/4_apis.md` and
`docs/2_2_1_fingerprinting.md` before coding.

## Google PairIP bypass

Use when recon finds `com.pairip.licensecheck` classes and the re-signed app
blocks on startup. This is the on-device license check only; it does not bypass
Play Integrity / server attestation.

```kt
object PairipProcessResponseFingerprint : Fingerprint(
    returnType = "V",
    custom = { method, classDef ->
        classDef.type == "Lcom/pairip/licensecheck/LicenseClient;" &&
            method.name == "processResponse"
    },
)

object PairipValidateResponseFingerprint : Fingerprint(
    returnType = "V",
    custom = { method, classDef ->
        (classDef.type == "Lcom/pairip/licensecheck/LicenseResponseHelper;" ||
            classDef.type == "Lcom/pairip/licensecheck/ResponseValidator;") &&
            method.name == "validateResponse"
    },
)
```

Patch rules:
- Use `methodOrNull` / optional matching: some versions ship no Pairip classes.
- Force license response code to licensed (`const/4 p1, 0x0`) at method entry.
- Replace `repeatedCheckEnabled` `sget-boolean` in place with `const/4 vX, 0x0`
  using the instruction's actual destination register (compute from instruction).
- Skip response signature validation with early `return-void`.
- Mark availability by installer type when relevant: mount installs keep stock
  signature/package identity; re-signed installs need the bypass.

## X-Android-Cert header spoofing

Use when a re-signed app sends its signing cert digest in `X-Android-Cert` and
the backend rejects the patched build.

Pattern:
- Fingerprint the header write/call site that passes the cert value argument.
- Read the stock cert digest from `packageMetadata.stockSigningCertificate()`
  (for example SHA-1 hex) at patch time.
- Inject `const-string vX, "<stock-cert-hex>"` immediately before the call,
  where `vX` is the actual argument register for the header value.
- If metadata is unavailable, log and leave unchanged; do not crash unrelated apps.

```kt
val certHex = packageMetadata.stockSigningCertificate().digest("SHA-1").toHexString()
val valueReg = headerWrite.instruction.argumentRegister(HEADER_VALUE_ARGUMENT)
method.addInstruction(headerWrite.index, "const-string v$valueReg, \"$certHex\"")
```

Keep the hook narrow: only replace the header value argument, not unrelated
headers. Never hardcode package-specific certs in source; derive from metadata.

## React Native / OkHttp JSON interception and MMKV overrides

Use for RN apps where feature gates come from JSON responses or local MMKV keys.

OkHttp/JSON callback interception (generic):
- Fingerprint the stable response/body/parser entry point (e.g. callback
  `onResponse`, JSON object getter, or app-level wrapper), not obfuscated names.
- Read fields via existing accessors; avoid brittle register-only assumptions
  across versions.
- Route complex parsing/mutation to an extension method:
  `invoke-static { pJson, pKey }, L<group-path>/extension/ExamplePatch;->filter(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;`
- Return original value on parse errors/unknown shapes (`catch` in extension).

MMKV/preference overrides (generic):
- Hook the app's preference/MMKV read boundary (boolean/string/int getter) or
  the central feature-flag evaluator.
- Match by stable key names when present (`"feature_x_enabled"` style keys in
  strings/resources), then return controlled values.
- Keep keys non-colliding and namespaced for patch-owned settings
  (`morphe_<feature>_<name>`); do not reuse app keys for unrelated behavior.
- For server-driven flags, prefer overriding the evaluated result over mutating
  unrelated storage.

## Android TV (LEANBACK_LAUNCHER) and IME lifecycle hooks

Android TV:
- Detect form factor via manifest `LEANBACK_LAUNCHER`, TV-only activities,
  `leanback` features, or APK distribution notes; record in recon.
- Declare separate compatibility/form-factor constants when phone and TV builds
  differ.
- Hook TV launcher/activity entry points (`onCreate`, browse fragment setup,
  playback surface) with fingerprints anchored to stable strings/resources.
- Avoid phone-only UI assumptions (touch gestures, bottom nav). Verify with
  `adb` on a TV/Leanback device when requested.

InputMethodService (IME):
- Hook `InputMethodService` lifecycle methods as needed:
  `onStartInputView`, `onUpdateSelection`, `onWindowHidden`/`onFinishInputView`.
- Always exclude sensitive/unsupported input types before learning/capturing:
  `TYPE_TEXT_VARIATION_PASSWORD`, `TYPE_TEXT_VARIATION_VISIBLE_PASSWORD`,
  `TYPE_TEXT_VARIATION_WEB_PASSWORD`, `TYPE_NUMBER_VARIATION_PASSWORD`,
  `TYPE_TEXT_VARIATION_EMAIL_ADDRESS`, `TYPE_TEXT_VARIATION_URI`, and fields
  requesting no suggestions / no personalization.
- Ignore inputs containing digits when the feature is word-learning only.
- Keep learned/state data app-private and on-device; provide a clear reset path.
- For overlay/UI injection, prefer a small extension-owned view/controller and
  clean up on window hide to avoid leaks.

## Companion-bundle interop

When another patch bundle may be applied to the same app:
- Use unique patch names/descriptions and non-colliding preference keys.
- Keep extension class/method names package-scoped; avoid generic names likely
  to collide (`Utils`, `Patch`, `Settings` without namespace).
- Do not assume hook ordering. Make each patch idempotent and tolerant of
  already-modified methods (re-check instruction shapes, use `methodOrNull`,
  guard with `validate`).
- If a shared setting UI exists (e.g. host app settings section), add only a
  dedicated subsection/key namespace; never overwrite existing keys.
- Avoid broad manifest/resource replacements; prefer targeted `resourceXml`
  edits and additive resources.
- Document required companion patches and version constraints in patch
  description/options/help, not by hidden coupling.
