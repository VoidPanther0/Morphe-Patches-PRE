# Build-time `.so` patching

Generic technique for any plain native library (placeholder below:
`libnative.so`, target app `com.example.app`). Every slot, offset and site
count must be derived from the exact build being patched — re-derive per
app version and per ABI, never copy numbers from another build.

## Slot overwrite

1. Open the library with the documented API (`docs/4_apis.md`):
   `resourceFile("lib/<abi>/libnative.so", copy = true)`.
2. Find **every** occurrence of each managed host string in `.rodata`
   (one host commonly appears several times — enumerate, never assume).
3. Replacement must be `<= MAX_SNI_BYTES`, where `MAX_SNI_BYTES` is the
   length of the **shortest** slot found. Longer replacements that fit
   one slot break the others.
4. Write the replacement bytes, then NUL-fill the remainder of the slot.
   A leftover suffix turns the new host into a different, invalid name.

```kt
require(replacement.size <= MAX_SNI_BYTES) { "replacement exceeds shortest slot" }
// per slot: assert expected == host bytes, then write replacement + NUL fill
```

## Length immediates (the part everyone forgets)

Hosts are referenced from code by length. Overwriting `.rodata` alone
leaves stale lengths, so the binary reads a truncated or overlong host.
Rewrite each length site for the new length; byte-assert before write:

| ISA | Shape |
|---|---|
| ARM64 | `MOVZ 0x52800000 \| (len << 5) \| Rd` |
| Thumb | `MOVS` / `MOVW` immediate |
| x86 | `0xB8 + imm32` (`mov eax, imm32`) |
| x86_64 | incl. `0x41 0xBF` REX-prefixed forms |

Site count varies per build/ABI — enumerate all of them; every site must
be rewritten and byte-asserted, or the patch fails.

## Assertion shape

```kt
private fun patchBytes(bytes: ByteArray, offset: Int, expected: ByteArray, replacement: ByteArray, label: String) {
    val actual = bytes.copyOfRange(offset, offset + expected.size)
    if (!actual.contentEquals(expected)) {
        error("$label at 0x${offset.toString(16)}: expected ..., got ...")
    }
    replacement.copyInto(bytes, offset)
}
```

- Count occurrences of `expected` first; require the exact expected count.
- `PatchException` (or `error(...)`) on any mismatch — never warn-and-continue
  with a half-patched library (`.ai/steering/08-advanced-patch-patterns.md`).
- Error must carry: app version, `.so` SHA-256, ABI, offset, expected,
  observed, recovery step ("re-derive offsets for this build").

## Pinning preservation

Only SNI strings and their length immediates change. Pinned gateway
certificate bytes are untouched, so TLS verification still passes — but
only when the replacement host (e.g. `cdn.example.com`) is a host serving
the **same** pinned certificate as the original endpoint. State this
constraint in the patch description; a replacement host with a different
certificate fails the handshake. Verify the candidate host's certificate
chain against the pin before shipping it as the default.
