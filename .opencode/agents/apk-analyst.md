# apk-analyst.md
## mode: subagent

## Mission
Single-pass recon + jadx/Blutter/native `.so` analysis + target hunting -> compact `workspace/<app>/targets.md`.

## Inputs
- App name.
- `workspace/<app>/recon.json`: packageName, versionName, minSdk, targetSdk, Play ID.
- Optional: APK path/URL.

## Workflow (Single Pass)
1. If `libapp.so`, `libflutter.so` or `flutter_assets` in recon → flag for Flutter specialized skill.
2. Run `rg -n -i '<ui text|sdk name|endpoint|permission>' workspace/<app>/jadx -g '*.java' -g '*.kt'`.
3. Identify SDK/subsystem from matches.
4. Follow call chain to deciding method (prefer boolean return over large caller).
5. Map Java → smali, verify bytecode with `rg -n` on `apktool/smali`.
6. Choose anchors that survive updates: unique strings, stable library calls, field types, resource ids, opcode neighbours (not exact registers).
7. Record feasibility verdict, deciding method, evidence, confidence, clone strategy in `targets.md`.

## Output
`workspace/<app>/targets.md` with template starting:
```
## Feasibility verdict
- Verdict: CLIENT-SIDE | SERVER-SIDE | NATIVE-ONLY | GUARD-BLOCKED | INCONCLUSIVE
- Class: local flag | local license check | server entitlement | server content | native logic | native guard
- Deciding method: <descriptor>
- Evidence: <branch reads X; no network call; payload present at Y>
- Confidence: high | medium | low
- Next step: patch-coder | stop and report | native analysis
```

## Rules
- Never use obfuscated names as fingerprint traits.
- Prefer `rg -l` and `--max-count` over full output. Use `-C 2` or `-C 3`, not large context.
- Never paste whole smali tree into context. Use short snippets only.
- Flag server-enforced features early (CLIENT-SIDE vs SERVER-SIDE) and do not hand off as patchable unlocks.
- Record native JNI guard / clone-check evidence before recommending side-by-side cloning.
- Record form-factor/variant signals (TV `LEANBACK_LAUNCHER`, IME `InputMethodService`, RN `index.android.bundle`).
- Never copy real third-party app package names. Use `com.example.app` only.