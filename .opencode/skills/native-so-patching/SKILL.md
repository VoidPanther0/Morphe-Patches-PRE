---
name: Native SO Patching
description: Use when recon detects a patch target inside a native .so library (embedded host strings, Go/Rust/C++ networking, loadLibrary call sites) and the patch must do build-time or runtime binary patching of that library.
---

# Native SO Patching

Load this skill only when the deciding logic or strings live in a native
library, not in DEX. Java/Kotlin smali work uses `apk-reverse-engineer`;
Flutter/Dart AOT (`libapp.so` + snapshot) uses `flutter-blutter-re` instead —
this skill is for plain native libraries loaded with `System.loadLibrary`.

## Detection signals

- `lib/<abi>/*.so` whose strings contain hosts, endpoints or feature gates
  (e.g. `strings lib/<abi>/libnative.so | rg -i 'example\\.com|host|api'`)
- A `System.loadLibrary("<name>")` call site with no matching managed logic
- TLS/SNI behaviour that smali cannot explain (custom Go/Rust networking
  stack inside the `.so`)
- Enumerate every shipped ABI directory (`arm64-v8a`, `armeabi-v7a`, `x86_64`,
  plus any other present ABI such as `x86`) before choosing offsets.

## Two layers (pick per use case)

| Layer | When | Mechanism |
|---|---|---|
| Build-time (default) | Fixed replacement value is enough | Patch `.so` bytes inside the APK at patch time via `resourceFile(...)` |
| Runtime | User must change the value without re-patching | Reroute the stock `loadLibrary` call to an extension `loadLibrary(Context)` wrapper that loads a copied+patched `.so` from app-private storage |

Canonical use case for both layers: replacing embedded SNI/host strings in
a native networking library (`libnative.so` in `com.example.app`), where a
fixed replacement ships as the build-time default and an optional
settings-UI host activates the runtime layer.

## Non-negotiable rules

- Cover all shipped ABIs, not arm64 only. Scan `lib/` and patch every ABI that
  ships the target `.so` (minimum expected set when present: `arm64-v8a`,
  `armeabi-v7a`, `x86_64`; also handle `x86`/other ABIs if shipped). A patch
  that edits only one ABI is incomplete.
- Byte-assert every write: expected bytes at offset, exact occurrence count,
  per ABI. On mismatch throw with app version, `.so` SHA-256, ABI, offset,
  expected and observed bytes. Never carry an offset across app versions.
- Replacement strings must fit the **shortest** slot
  (`MAX_SNI_BYTES` = shortest matched host length) and be NUL-filled to the
  slot end; rewrite every length immediate that references the string
  (see `references/build-time-patching.md`).
- Touch nothing else. In particular leave pinned certificate bytes alone:
  replacing an SNI host only works when the replacement host is fronted by
  the same pinned gateway certificate production. Document that constraint
  in the patch description.
- Runtime copies must land in app-private storage (`getFilesDir()`), be
  stamped with `host|abi|sourceLastUpdateTime:versionCode` so a stale copy
  is rebuilt, be made read-only before `System.load(...)` (the linker
  rejects writable executable mappings on newer Android), and fall back to
  plain `System.loadLibrary` on any `Throwable`.
- Verify the byte-edit APIs in `docs/4_apis.md` (`resourceFile(String,
  Boolean)`) before coding. Do not invent an API.

## Workflow

1. Recon records ABI list, `.so` SHA-256 per ABI, embedded string offsets
   and the `loadLibrary` call site (`apk-reverse-engineer`). Enumerate all
   `lib/<abi>/` dirs that contain the target `.so`; do not assume arm64-only.
2. Derive slots from the exact build: string offsets in `.rodata` and every
   code site that materialises the string length, per ABI (arm64-v8a, armeabi-v7a,
   x86_64, and any other shipped ABI). Offsets/encodings may differ per ABI.
3. Build-time patches assert-then-write and count the sites per ABI; a zero or
   unexpected count fails the patch, never silently skips. If an ABI ships the
   `.so` but has no matching target, fail loudly.
4. Runtime variants add the extension loader (load `morphe-extension-dev`)
   and keep the build-time patch as the shipped default bytes. Runtime copy/load
   must select the device ABI's patched copy.
5. Read back the output APK, byte-diff the `.so` for every patched ABI, and
   label static, packaging and runtime results separately.

## Native JNI guard / anti-tamper bypass (when present)

If recon/hunt finds native guards (`libguard.so`-style), detect before choosing clone:

- Java: `System.loadLibrary(...)`, signature/package checks, guard init calls.
- Native: `JNI_OnLoad`, `RegisterNatives`, package/signature/hash compare strings,
  `ptrace`/frida/root/kill/abort paths.
- Prefer original-package patching when guard binds identity. Clone can require
  manifest/provider/authority rewrites and still fail native checks.

Bypass patterns (generic, evidence-driven):
- NOP/return-true stub for guard Java entrypoint when safe.
- Build-time byte patch in `.so` for constant compare/branch (assert-then-write).
- Runtime hook only when build-time is unstable; keep fallback and verify ABI/hash.

Use placeholders only (`com.example.app`, `libguard.so`, `ExampleGuardPatch`).
See `references/jni-guard-bypass.md`.

## References

- `references/build-time-patching.md` - `resourceFile` slot overwrite,
  NUL-fill, length-immediate rewrites per instruction set, assertion shape.
- `references/runtime-private-storage.md` - `loadLibrary` NOP, extraction
  from `sourceDir`/`splitSourceDirs`, cache stamp, read-only load, fallback.

- `references/jni-guard-bypass.md` - JNI_OnLoad/signature/package guard neutralization patterns.

See `.ai/steering/07-multi-runtime-patching.md` for other runtimes and
`.ai/steering/14-workspace-cleanup.md` for cleanup of staged natives.
Flutter/Dart snapshot patching stays in `flutter-blutter-re`.
