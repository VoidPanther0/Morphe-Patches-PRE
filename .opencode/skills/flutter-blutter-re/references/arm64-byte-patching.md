# ARM64 byte patching

Every edit must be length-preserving and byte-asserted. Check the exact
byte-edit API in `docs/4_apis.md` and `docs/5_patcher_changes.md` before
writing patch code; the helper below is the assertion shape, not an API name.

## Assertion helper shape

```kt
private fun applyPatch(
    bytes: ByteArray,
    offset: Int,
    expected: ByteArray,
    replacement: ByteArray,
    label: String,
) {
    require(expected.size == replacement.size) { "$label must be length-preserving" }
    val actual = bytes.copyOfRange(offset, offset + expected.size)
    if (!actual.contentEquals(expected)) {
        error("$label at 0x${offset.toString(16)}: expected ${expected.toHex()}, got ${actual.toHex()}")
    }
    replacement.copyInto(bytes, offset)
}
```

Count occurrences of `expected` before writing and require exactly one. On
mismatch, throw with app version, snapshot hash, offset, expected bytes,
observed bytes and the recovery step ("re-run blutter and re-derive offset").

## Branch rewrites

Recompute the branch displacement for the new target; 4 bytes in, 4 bytes out.

| Intent | Shape |
|---|---|
| Force a `tbz` skip | `tbz wN, #bit, target` -> `b target` |
| Force a `b.ge` path | `b.ge target` -> `b target` |
| Reuse app's own early return | branch to the existing `return false` block |

Retarget rather than NOP: a conditional's fall-through often rejoins the path
you meant to skip, so a NOP looks applied while doing nothing.

## Dart object-pool booleans

AOT materialises `true`/`false` from object-pool slots, commonly via
`add xN, <pool base>, #offset`. Locate both slots in the blutter dump,
byte-assert the load instruction, then swap the offset only when the target
slot holds the opposite boolean. Offsets change on every snapshot.

## Equal-length host strings

Find the exact host string in the snapshot and require one match. Replace with
the same number of ASCII bytes; a different length moves every later offset.
Verify the patched string reads back from the output APK.

## Verification

- [ ] Offset asserted exactly once, length preserved, idempotent.
- [ ] Output APK read back and byte diff counted.
- [ ] Device A/B exists, or the notes say why not.
- [ ] Static, packaging and runtime results labelled separately
      (`.ai/steering/07-multi-runtime-patching.md`).
