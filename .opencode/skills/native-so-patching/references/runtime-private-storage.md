# Runtime `.so` patching via app-private storage

For when the patched value must be user-configurable without re-patching
(production shape: WARP custom-SNI UI, `extension/warp/WarpSniRuntime.java`
+ `WarpSniSettings.java`). Build-time patching stays the shipped default;
this layer only activates when a custom value is set.

## Wiring

1. **Kotlin patch** NOPs the `System.loadLibrary("warp_mobile")` call in
   `App.<init>` (fingerprint the load site by string + `loadLibrary` call;
   assert exactly one match).
2. **Extension** is invoked from `App.onCreate` after `super.onCreate(...)`
   (`activityOnCreateExtensionHook` / shared extension pattern,
   `.opencode/skills/morphe-extension-dev/references/extension-hooks.md`).
3. Empty `custom_sni_hostname` preference → plain
   `System.loadLibrary("warp_mobile")`. Non-empty → custom path below.

## Copy + patch + load

```java
// pseudo-shape, keep the stamp/fallback semantics exactly
File dir = new File(context.getFilesDir(), "warp_sni");
dir.mkdirs();
String stamp = host + "|" + abi + "|" + source.lastModified() + ":" + versionCode;
File out = new File(dir, "libwarp_mobile." + abi + ".so");
if (!stamp.equals(readStamp(out))) {
    byte[] bytes = extractFromApk(context, "lib/" + abi + "/libwarp_mobile.so");
    patchSlotsAndLengthSites(bytes, abi, host);   // same asserted offsets as build-time
    writeAtomically(out, bytes);
    writeStamp(out, stamp);
}
out.setReadOnly();                 // linker rejects writable exec mappings
System.load(out.getAbsolutePath());
```

- **Source of bytes:** the already build-time-patched `.so` extracted from
  the installed APK (`getPackageManager().getApplicationInfo(...).sourceDir`
  plus `splitSourceDirs`, via `ZipFile`). Never ship a second copy of the
  library in the extension.
- **Cache stamp:** `host|abi|lastUpdateTime:versionCode`. Any change
  (new host, new ABI, app updated) forces re-extraction and re-patching.
- **Patching:** reuse the exact build-time slot/length-site tables per ABI,
  with the same byte assertions. Runtime assertion failure must not crash
  the host app — see fallback.
- **Read-only:** `setReadOnly()` before `System.load(...)`; a writable
  executable file is rejected by the linker on newer Android.
- **Fallback:** wrap the whole custom path in `try/catch (Throwable)`;
  on any failure call `System.loadLibrary(...)`. The host app must start.
- **Timing:** a changed host takes effect on the next WARP/app start.
  Say so in the settings UI; do not attempt hot-reload of a loaded library.

## Pitfalls

- Loading the same `.so` name twice (once via `loadLibrary`, once via
  absolute path) — the NOP in `<init>` exists to prevent exactly this.
- Split APKs: the library may live in a config split, hence
  `splitSourceDirs` in the extraction loop.
- SELinux/app-data rules: only `getFilesDir()` (app-private) is loadable;
  external storage and cache dirs are not reliable exec sources.
- Anti-tamper: some apps hash their own `.so` at startup. If the app
  verifies the library, runtime patching trips it — recon must check
  (`.opencode/skills/apk-reverse-engineer/SKILL.md`, native guards).
