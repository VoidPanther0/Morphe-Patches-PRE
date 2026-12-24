# native-so.md

## Build-time and runtime binary patching of plain native `.so` libraries

### Target detection
- Recon detects a plain native `.so` target (embedded hosts, `loadLibrary` site, Go/Rust networking).
- Look for `System.loadLibrary(...)`, `PackageManager` signature queries, package-name comparisons, attestation/tamper branches.

### Build-time patching
1. Extract `.so` with `arm64-objdump -d` or `xxd`.
2. Identify the function containing the target logic (JNI_OnLoad, RegisterNatives, signature/hash strings).
3. Apply `hexPatch` or updated unified API `patch { }` at build time.
4. Byte-assert native offsets after patch; preserve TLS pinning and signature checks.

### Runtime patching (app-private storage)
1. Write patched `.so` to `app_private_storage/` or substitute library path.
2. Use `LD_PRELOAD` or library substitution at launch.
3. Preserve TLS pinning, attestation, and kill-loops.
4. Verify with `adb shell ls /data/data/<pkg>/app_payload/` after install.

### JNI guard / clone-check evidence
- If guards bind package/signature, prefer original-package patching or explicit guard-bypass plan.
- Do not recommend clone by default when guards bind package/signature.
- Record `JNI_OnLoad`, `RegisterNatives`, signature/package/hash strings as evidence.

### Anti-Patterns
- Do not recommend side-by-side clone when native guards bind package/signature.
- Do not dump entire `.so` disassembly into context; focus on the target function.