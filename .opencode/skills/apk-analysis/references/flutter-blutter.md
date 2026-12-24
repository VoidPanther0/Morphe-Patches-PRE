# flutter-blutter.md

## Blutter staging, Dart snapshot analysis, and ARM64 byte evidence

### Detect Flutter targets
- Recon detects `libapp.so`, `libflutter.so` or `flutter_assets`.
- Look for `.dart` files, `Isolate_snapshot`, `Typed_data` boundaries.

### Snapshot map analysis
1. Find the main isolate snapshot: `flutter_tools.binary` or `flutter_bin`.
2. Trace `Typed_data` fields that hold string constants from the Dart snapshot.
3. Identify `Isolate.Port` boundaries for inter-isolate communication.

### ARM64 byte evidence
- When native symbols are available, record `JNI_OnLoad` entries.
- Byte-assert offsets for `dlopen`/`dlsym` targets.
- Preserve TLS pinning when patching native sections.

### Blutter staging workflow
1. Decompile `.so` with `objdump -d` or `jadx` for ARM64.
2. Identify the function that sets up the Flutter rendering pipeline.
3. Target the blitter switch or frame callback to disable/ad inject.
4. Use `returnEarly(false)` or register-preserving hook.

### Form-factor/variant signals
- Android TV `LEANBACK_LAUNCHER` → TV-safe UI hooks.
- IME `InputMethodService` → exclude password/URI/email/number fields.
- React Native `index.android.bundle` + OkHttp/MMKV → bridge boundaries, not obfuscated bundle internals.

## Anti-Patterns
- Do not dump the entire Dart snapshot into context.
- Do not obfuscated bundle internals; hook JS bridge/storage boundaries only.