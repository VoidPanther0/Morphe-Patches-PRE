# fingerprints-and-hooks.md

## Fingerprint DSL and stable trait definitions

### Stable fingerprint traits (never use obfuscated names)
- **String constants**: Unique UI text, SDK identifiers, error messages. Match exact or substring with `--max-count`.
- **Method calls**: `Lcom/example/;->method(Landroid/content/Context;)Z` - prefer boolean-returning gate methods.
- **Field types**: `Lcom/example/;->field:Ljava/lang/String;` or `I`/`Z`/`F`/`J` — type stability matters more than name.
- **Interface loads**: `invoke-interface` on `Lcom/example/;->callback:Landroid/view/Callback;` — stable across updates.
- **Return type + parameters**: Combined descriptor `(Landroid/content/Context;)Z` — survives renaming.

### Fingerprint collection pattern
1. From `targets.md`, pull the deciding method descriptor.
2. Verify with `rg -n` on decompiled smali that the method signature matches.
3. Record: class descriptor, method name, parameter types, return type, registering interface (if any).
4. Add to `Fingerprints.kt` as a `<Behavior>Fingerprint` entry.

### Hook patterns (Morphe 2.9.0+)
- `returnEarly(index)` — replace method body with `const/4 v0, 0x1` then `return v0`.
- `returnLate(index)` — append `const/4 v0, 0x0` then `return v0` at end of `execute { ... }`.
- `addInstructions(index, "const/4 v0, 0x1")` — inject before a target instruction.
- `finalize { ... }` — reverse-order cleanup hook, run after all patches.

### Compatibility constants
- `minSdk` per `AppTarget` from recon manifest values — never null or omitted.
- `compatiblePackages` — non-empty list of `<package:version>` pairs, validated per release.

## Placeholder Policy
Use `com.example.app` only. Never hardcode third-party app package names.