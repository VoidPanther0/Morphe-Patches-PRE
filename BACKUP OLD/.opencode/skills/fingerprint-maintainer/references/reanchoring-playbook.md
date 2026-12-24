# Re-anchoring a broken fingerprint

## 1. Isolate the failure

- Run `./gradlew test` with the new APK fixture and record which fingerprint
  failed: zero matches, multiple matches, or wrong instruction index.
- Decompile only the affected class (`apktool d` or `baksmali d` on the split
  that owns it); do not re-decompile the whole app.
- Compare old and new method bodies: descriptor, `accessFlags`, filter order,
  string constants, called methods, field types and instruction indexes.

## 2. Pick stable traits

Rank anchors from most to least durable across R8/ProGuard releases:

1. Unique string constants and resource ids.
2. Stable Android / SDK library calls and field types.
3. Interfaces and superclass relationships.
4. Return type and parameter list of the deciding method.
5. Opcode neighbours with `MatchAfterImmediately()` or `MatchAfterWithin(n)`
   only where the distance is real; `MatchBefore*` when the unique anchor comes
   later.

Never use obfuscated class or method names, exact register numbers or full
`accessFlags` unless every flag is stable (prefer `isStatic`).

## 3. Update the fingerprint

- Use `filters = listOf(...)` in instruction order when order matters;
  `strings` matches in any order.
- Use `definingClass = "this"` in `methodCall` / `fieldAccess` for the
  fingerprinted class, and lambda references such as
  `methodCall(reference = { OtherFingerprint.originalMethod })` when a filter
  depends on another fingerprint.
- Use `classFingerprint = OtherFingerprint` to scope a match to one class.
- Use `matchSingle()` while developing to surface ambiguity, and `matchOrNull()`
  for optional targets. Avoid `custom` conditions unless built-in filters
  cannot express the target.
- If older supported versions need a different shape, keep the original as
  `*LegacyFingerprint` and choose by version check.
- If a shared fingerprint was modified by another patch, call `clearMatch()`
  before reading its indexes again.

## 4. Prove the fix

- Confirm the fingerprint still matches exactly the intended method on every
  declared target version.
- Check hook indexes from last to first and use `t0`, `t1`, ... for injected
  registers.
- Run `./gradlew test` and `./gradlew buildAndroid`; limit self-heal to 3
  attempts. See `docs/2_2_1_fingerprinting.md` and `docs/5_patcher_changes.md`.
