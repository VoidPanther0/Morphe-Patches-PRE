---
name: Flutter Blutter RE
description: Use when the target APK contains Flutter/Dart AOT natives (libapp.so, libflutter.so, flutter_assets) and the patch must analyze a Dart snapshot or edit ARM64 native code.
---

# Flutter Blutter RE

Load this skill only when recon detects Flutter/Dart AOT. Java/Kotlin smali
work uses `apk-reverse-engineer`; Morphe patch APIs use `morphe-patch-builder`.

## Detection signals

- `lib/arm64-v8a/libapp.so` with Dart AOT snapshot magic `0xdcdcf5f5`
- `lib/arm64-v8a/libflutter.so`
- `assets/flutter_assets/`

Blutter supports arm64 only here. Declare compatibility with the tested ABI.

## Workflow

1. Stage natives and read the generated handoff note:

   ```bash
   python tools/blutter_stage.py --package <pkg>
   ```

   It extracts `libapp.so` / `libflutter.so` into the analysis folder and writes
   `BLUTTER.md`. Use `--check` after running blutter.

2. Run `blutter` against the staged directory so it sees both `.so` files.
3. Locate code in `blutter-output/asm/<package>/.../<file>.dart`. Each function
   starts with `// ** addr: 0x..., size: 0x...`. `pp.txt` holds strings;
   `objs.txt` does **not** contain Dart function names.
4. Confirm once per snapshot that blutter's `addr` is the `libapp.so` file
   offset: check the AArch64 prologue (`fd 79 bf a9`, `fd 03 0f aa`).
5. Enumerate callers repo-wide before patching a caller; prefer a shared callee.
6. Apply a length-preserving, byte-asserted ARM64 edit. Verify the byte diff in
   the output APK and label static, packaging and runtime results separately.

## Non-negotiable rules

- Assert exact expected bytes before every write; count matches and require one.
- Fail with app version, Dart version, snapshot hash, offset, expected and
  observed bytes. Never carry an offset across snapshots.
- Length-preserving edits only; retarget branches, do not NOP them.
- Verify the byte-edit API in `docs/4_apis.md` and `docs/5_patcher_changes.md`
  before coding. Do not invent an API.

## References

- `references/blutter-staging.md` - staging, output layout and offset proof.
- `references/arm64-byte-patching.md` - branch rewrites, object-pool swaps,
  equal-length strings and the assertion helper.

Also see `.ai/steering/07-multi-runtime-patching.md` for other runtimes
(Hermes, IL2CPP, native GLSL) and `.ai/steering/14-workspace-cleanup.md` for
cleanup of staged natives.
