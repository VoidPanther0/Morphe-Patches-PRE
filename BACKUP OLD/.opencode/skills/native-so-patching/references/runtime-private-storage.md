# Runtime `.so` patching via app-private storage

For when the patched value must be user-configurable without re-patching
(e.g. a settings-UI custom SNI host, extension classes `NativeLibRuntime`
+ `NativeLibSettings`). Build-time patching stays the shipped default;
this layer only activates when a custom value is set. Placeholders:
library `libnative.so`, load name `"native"`, target `com.example.app`.

## Wiring

1. The **build-time** Kotlin patch finds the `System.loadLibrary("native")`
   call site (reference it, not by class name) and rewrites only that call
   to a call of an extension `loadLibrary(Context)` wrapper
   (full descriptor `L<group-path>/extension/NativeLibRuntime;->loadLibrary(Landroid/content/Context;)V`).
2. **Extension** is invoked from the app `onCreate` after
   `super.onCreate(...)` (`activityOnCreateExtensionHook` /
   shared extension pattern, `.opencode/skills/morphe-extension-dev/
   references/extension-hooks.md`). The wrapper checks a preference
   (`custom_host`): empty → stock `System.loadLibrary("native")`
   (zero behavior change). Non-empty → custom path below.

## Copy + patch + load

```java
// pseudo-shape, keep the stamp/fallback semantics exactly
File dir = new File(context.getFilesDir(), "native_so_patch");
dir.mkdirs();
String stamp = host + "|" + abi + "|" + source.lastModified() + ":" + versionCode;
File out = new File(dir, "libnative." + abi + ".so");
if (!stamp.equals(readStamp(out))) {
    byte[] bytes = extractFromApk(context, "lib/" + abi + "/libnative.so");
    patchSlotsAndLengthSites(bytes, abi, host);   // same asserted offsets as build-time
    File tmp = new File(dir, "tmp_" + abi + ".so");
    writeAtomically(tmp, bytes);
    // bounds-check every offset before writing (RandomAccessFile "rw")
    // write replacement into each fixed-length slot, zero-filling the
    // remainder, and rewrite every length-materializing instruction for
    // the new length (slot-only patching truncates strings)
    java.nio.file.Files.move(tmp.toPath(), out.toPath(),
        java.nio.file.StandardCopyOption.REPLACE_EXISTING);
    out.setReadOnly();                  // dynamic linker rejects writable exec
}
writeStamp(out, stamp);                // stamp is written last
System.load(out.getAbsolutePath());
```

- **Source of bytes:** the already build-time-patched `.so` extracted from
  the installed APK (`getPackageManager().getApplicationInfo(...).sourceDir`
  plus `splitSourceDirs`, via `ZipFile`). Never ship a second copy of the
  library in the extension.
- **Cache stamp:** `host|abi|lastUpdateTime:versionCode`. Any change
  (new host, new ABI, app updated) forces re-extraction and re-patching.
- **Patching:** reuse the exact build-time slot/length-site tables per ABI,
  with the same byte assertions. The runtime variant must assert expected
  bytes too — without those asserts an offset drift silently corrupts the
  library. Runtime assertion failure must not crash the host app — see
  fallback.
- **Read-only:** `setReadOnly()` before the final load; the linker
  rejects writable executable mappings on newer Android.
- **Stamp order:** write the cache stamp only after the file is final
  (moved, read-only). A stale stamp with a deleted file forces a
  rebuild.
- **Fallback:** wrap the whole custom path in `try/catch (Throwable)`;
  on any failure call `System.loadLibrary("native")`. The host app must
  start.
- **Idempotent/single-flight:** guard the load with a synchronized flag
  and an already-loaded marker; loading a library twice fails.
- **Timing:** a changed host takes effect on the next process start.
  Say so in the settings UI; do not attempt hot-reload of a loaded library.
- **Bounds checks:** every offset used must be range-checked before the
  write; an out-of-range offset must throw, never write.
- **Equal-length replacements:** when replacing whole strings (no slot
  tables exist), replacement must be exactly the same length as the
  original, or all later offsets move. Assert the match count first;
  a unique-match requirement applies.

## Pitfalls

- Loading the same `.so` name twice (once via the stock
  `System.loadLibrary` call, once via an absolute-path load) — the build-time
  patch reroutes the stock call through the wrapper, so only one load path
  executes.
- Split APKs: the library may live in a config split, hence
  `splitSourceDirs` in the extraction loop.
- SELinux/app-data rules: only `getFilesDir()` (app-private) is loadable;
  external storage and cache dirs are not reliable exec sources.
- Anti-tamper: some apps hash their own `.so` at startup. If the app
  verifies the library, runtime patching trips it — recon must check
  (`.opencode/skills/apk-reverse-engineer/SKILL.md`, native guards).
