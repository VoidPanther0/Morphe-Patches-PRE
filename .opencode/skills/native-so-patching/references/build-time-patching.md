# Build-time `.so` patching

Shape from production code (`toidicakhia/morphe-app-patches`, WARP
`BypassSniCensorshipPatch.kt`, 1.1.1.1 6.38.12). Offsets below are that
build's; re-derive every slot and count per ABI for a new version.

## Slot overwrite

1. Open the library with the documented API (`docs/4_apis.md`):
   `resourceFile("lib/<abi>/libwarp_mobile.so", copy = true)`.
2. Find every occurrence of each managed host string in `.rodata`
   (production: 4 MASQUE hosts × 3 occurrences each — enumerate, never assume).
3. Replacement must be `<= MAX_SNI_BYTES`, where `MAX_SNI_BYTES` is the
   **shortest** slot (30 bytes in production: `zt-masque…`). Longer
   replacements that fit one slot break the others.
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

Production count: 12 sites per ABI, all rewritten or the patch fails.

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
only when the replacement host is fronted by a host serving the **same**
pinned certificate (production defaults: `www.cloudflare.com`; also
workable: `cdnjs.cloudflare.com`, `developers.cloudflare.com`,
`imagedelivery.net`). State this constraint in the patch description;
a replacement host with a different certificate fails the handshake.
