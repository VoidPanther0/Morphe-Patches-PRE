# R8 / ProGuard rules for extensions

R8/ProGuard in the target APK can shrink or rename anything not reachable from
Android entry points. Extension methods called from injected smali are **not**
visible to the target's static analysis, so they need explicit keeps when the
app's build ships consumer rules or when an extension provides its own
`proguard-rules.pro`.

## Keep rules

For extension classes invoked by injected smali:

```proguard
-keep class <root-package>.extension.** { *; }
-keepnames class <root-package>.extension.** { *; }
```

Narrow the rule to the actual entry-point classes and methods once the hook set
is stable. Keep any extension Activity, Service, ContentProvider or settings
fragment referenced only from resources or injected bytecode, plus classes
loaded reflectively or via interfaces implemented by obfuscated app classes
(`addPatchInterface()`).

## Fingerprint-side effects

- R8/ProGuard changes visibility (`public` <-> package-private), `final`,
  class and method names, and register ordering between versions.
- Never anchor fingerprints on obfuscated names; use stable strings, library
  calls, field types, interfaces and resource ids. See
  `docs/2_2_1_fingerprinting.md` and `tools/README.md`.
- Prefer `isStatic` over exact `accessFlags` when only staticness matters.

## Diagnosis

| Symptom | Check |
|---|---|
| `NoSuchMethodError` / `ClassNotFoundException` for extension class in logcat | `extendWith("extensions/extension.mpe")` present; keep rule covers the entry point; full `L...;` descriptor matches |
| Extension stripped after target app minification | Add or widen `-keep` for the extension package; verify merged classes in the output APK |
| Settings screen missing or crashes | Keep settings Activity/Fragment and resource names; verify `resourceXml` edits read back from the output APK |
| `checkAndroidApi` failure | Replace the JDK API missing on Android API 26; never disable AnimalSniffer |

Verify with `--validate` and by reading the patched APK back. Label static,
packaging and runtime results separately.
