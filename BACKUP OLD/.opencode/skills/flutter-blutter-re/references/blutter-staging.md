# Blutter staging and offset proof

## Stage the snapshot

```bash
python tools/blutter_stage.py --package <pkg>
python tools/blutter_stage.py --package <pkg> --check
```

The script pulls `libapp.so` and `libflutter.so` from the APKs under
`apks/<key>/`, writes them to `<key>-analysis/`, and generates `BLUTTER.md`
with the AOT magic offset and the caveats below. Run it from the patches repo
where `tools/` lives.

## Run blutter

Point blutter at the directory containing both staged `.so` files so it can
resolve Dart symbols:

```text
blutter <path-to-blutter.py> <dir-containing-libapp-and-libflutter> <output-dir>
```

Output goes to `blutter-output/` beside the staged natives.

## Reading the output

| Path | Contents |
|---|---|
| `asm/<package>/<path>/<file>.dart` | Function bodies; each starts with `// ** addr: 0x..., size: 0x...` |
| `pp.txt` | Strings from the snapshot (log messages, URLs, markers) |
| `objs.txt` | Object metadata; does **not** list Dart function names |

Grepping `objs.txt` for a Dart function name returns nothing. Search `asm/` for
function bodies and `pp.txt` for strings.

## Prove `addr` is the file offset

Once per snapshot, read four bytes at a function's `addr` in `libapp.so`:

```text
fd 79 bf a9   stp x29, x30, [sp, #-0x10]!
fd 03 0f aa   mov x29, sp
```

If the prologue does not match, stop: no offset in the dump can be trusted as a
file offset. Re-stage and re-run blutter.

## Version pinning

Record app version, Dart/Flutter version (from `pp.txt` or blutter output) and
the `libapp.so` SHA-256 or AOT snapshot hash in the patch notes. On an update,
re-run staging and blutter before touching any offset.
