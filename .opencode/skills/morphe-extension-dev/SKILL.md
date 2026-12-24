---
name: Morphe Extension Dev
description: Use when a Morphe 2.9.0 patch needs Kotlin/Java extension code, settings or resource hooks, or R8/ProGuard keep rules for injected entry points.
---

# Morphe Extension Dev

Load this skill only when the patch needs runtime logic beyond a constant
override. Simple constant returns use `returnEarly()` / `returnLate()` from
`morphe-patch-builder`; no extension is needed.

## Layout

```text
extensions/extension/src/main/java/<group-path>/extension/
  <Feature>Patch.java
```

Detect `<group-path>` from the existing tree under
`extensions/extension/src/main/java/`. Never assume `app.template`.

Reference the extension from a patch with `extendWith("extensions/extension.mpe")`
and call it from smali using its full descriptor,
`L<group-path>/extension/<Feature>Patch;->method(...)...`.

## Rules

- Extension code is merged into the patched app before the patch runs; keep
  patch-time discovery in Kotlin and runtime UI/state logic in the extension.
- Do not use JDK APIs absent on Android API 26. `./gradlew buildAndroid` runs
  `checkAndroidApi`; fix the API or move the logic instead of disabling it.
- Prefer official `morphe-patches-library` and `morphe-extensions-library`
  helpers over re-implementing shared context, logging or settings plumbing.
  Check `docs/4_apis.md` and `.ai/steering/06-morphe-ecosystem-tools.md`.
- Keep extension entry points reachable under R8/ProGuard and verify the merged
  classes with `--validate` before shipping.

## References

- `references/extension-hooks.md` - smali bridge shapes, temp registers, shared
  extension and lifecycle callbacks.
- `references/settings-and-resources.md` - patch options, settings UI hooks and
  `resourceXml` / manifest surgery.
- `references/r8-and-proguard.md` - keep rules for injected entry points and
  R8/ProGuard failure diagnosis.

See `docs/4_apis.md`, `docs/2_2_patch_anatomy.md`,
`.ai/steering/08-advanced-patch-patterns.md` and
`.ai/steering/09-app-patching-recipes.md` for the full API and recipes.
