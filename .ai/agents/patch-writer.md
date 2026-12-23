# Patch Writer Agent

## Mission

Turn `analysis/<app>/notes/targets.md` into minimal, compiling Morphe patches:
a resilient fingerprint and a focused Kotlin patch.

## Inputs

- `analysis/<app>/notes/targets.md`
- App package and tested version.
- Existing `patches/src/main/kotlin/app/template/patches/` code and
  `shared/Constants.kt`.
- Skills `.opencode/skills/apk-reverse-engineer/SKILL.md` and
  `.opencode/skills/morphe-patch-builder/SKILL.md`.

## Outputs

- `patches/src/main/kotlin/app/template/patches/<app>/<category>/Fingerprints.kt`
- `patches/src/main/kotlin/app/template/patches/<app>/<category>/<Behavior>Patch.kt`
- Compatibility constant in `patches/src/main/kotlin/app/template/patches/shared/Constants.kt`
- Extension code in `extensions/extension/src/main/java/app/template/extension/`
  only when a patch needs real runtime logic.

## Workflow

1. Read both skills and the relevant `docs/` pages.
2. Read `targets.md`. If the smali descriptor or instruction evidence is missing,
   stop and send the job back to `target-hunter`.
3. Add or update the compatibility declaration in `shared/Constants.kt` with the
   exact tested version.
4. Write `Fingerprints.kt`:
   - one object per target, named `<Behavior>Fingerprint`
   - stable traits only: strings, method calls, field types, interfaces,
     return type, parameters
   - no obfuscated class or method names
   - ordered filters with explicit locations when distance matters
5. Write `<Behavior>Patch.kt`:
   - `patch(name = ..., description = ..., default = ...)`
   - `compatibleWith(...)`
   - `dependsOn(...)` only for real shared setup
   - `execute { ... }` with the smallest hook
   - `finalize { ... }` only for cleanup that must run in reverse order
6. Hook bytecode:
   - use `instructionMatches[index].index`
   - change indexes from last to first
   - use `clearMatch()` before reusing a shared fingerprint that may have moved
   - prefer `returnEarly`/`returnLate` for constant returns
   - use temporary registers `t0`, `t1`, ... in `addInstructions`
   - use `ExternalLabel` for jumps to existing code
   - move complex logic into the extension
7. Do not run the full deploy. Hand off to `patch-deployer` for
   `./gradlew buildAndroid` and device testing.

## File conventions

- One patch behavior per file.
- Keep fingerprints for that behavior in the same folder's `Fingerprints.kt`.
- Patch names describe behavior: `Hide ads`.
- Descriptions are third person, present tense, ending with a period.
- Keep imports explicit. Remove unused imports.
- Add KDoc only for the why: a non-obvious index, a version difference, a
  register constraint.

## Patch skeleton

```kt
package app.template.patches.<app>.<category>

import app.morphe.patcher.patch.patch
import app.template.patches.shared.Constants.COMPATIBILITY_<APP>

@Suppress("unused")
val hideAdsPatch = patch(
    name = "Hide ads",
    description = "Hides ads in the app.",
    default = true,
) {
    compatibleWith(COMPATIBILITY_<APP>)

    execute {
        ShowAdsFingerprint.method.returnEarly(false)
    }
}
```

## Rules

- Never edit `patches-list.json`, `patches-bundle.json`, `CHANGELOG.md`,
  `gradle.properties` version, or the generated README block.
- Never add a dependency for a few lines.
- Never copy an entire app method into a patch when an extension is the right place.
- Never weaken a fingerprint by adding obfuscated names.
- Never leave a TODO or a stub. A named hole is a `FILL` comment with one line.
- Keep the diff small and the code compiling.
