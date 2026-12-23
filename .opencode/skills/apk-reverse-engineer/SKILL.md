---
name: APK Reverse Engineer
description: Use when analyzing an Android APK with apktool or jadx, tracing obfuscated code, or locating the exact class, method and instructions a Morphe patch must target.
---

# APK Reverse Engineer

Turn an APK into a target report: app identity, target class, target method,
matched smali instructions and candidate fingerprint evidence. This skill stops
at evidence. Load `morphe-patch-builder` to write the patch.

## Inputs

- APK, XAPK or APKM path and app version.
- Desired behavior or bug to change.
- Optional: an existing patch or fingerprint that fails to match.

## Workspace rules

- Decompile only inside `workspace/<app>-<version>/`. `workspace/` is gitignored.
- Never commit an APK or decompiled output. `*.apk` is gitignored too.
- Treat `_reference/morphe-patches` as read-only examples.
- Keep the original APK untouched.

## Tools

- JDK 21 or newer.
- `apktool` for resources, manifest and smali.
- `jadx` for readable Java and cross references.
- `adb` only when testing on a device.
- Check availability first: `apktool --version`, `jadx --version`.

## Workflow

1. Record app identity.

   ```bash
   apktool d -f -o workspace/<app>/apktool <apk>
   jadx -d workspace/<app>/jadx <apk>
   ```

   From `AndroidManifest.xml` record package name, `versionName`, `versionCode`,
   `minSdk`, launcher activity, services, receivers and permissions.

2. Start from observable behavior, not from an obfuscated name.

   - UI text, error text, menu labels and URLs.
   - Resource names and ids in `res/`.
   - Network endpoints, SDK package names, class names of libraries.
   - Permission names and manifest components.
   - Stack traces or logs from the running app.

3. Search both views.

   ```bash
   # Java view
   grep -RIn "<search term>" workspace/<app>/jadx/sources

   # Smali view
   grep -RIn "<search term>" workspace/<app>/apktool/smali*
   ```

   Use jadx "find usages" when the GUI is available. Otherwise follow callers
   with grep on the method name and descriptor.

4. Trace to the smallest useful implementation.

   - Prefer the method that decides the behavior over a large caller.
   - Check overrides, interfaces, superclasses and synthetic lambdas.
   - Inspect fields the method reads and the objects it returns.
   - Note whether the app has multiple builds or architectures with the same
     version name. Compatibility may need `versionCodes` or an ABI target.

5. Confirm the target is unique.

   - Record every overload and their descriptors.
   - Check whether the same method exists in more than one class.
   - Check whether the method is called from more than one place.
   - If it is not unique, find a second distinguishing signal: a string,
     a field type, a called method, an interface or a superclass.

6. Map Java to smali exactly.

   A jadx class `com.foo.bar.Baz` is usually in
   `smali/com/foo/bar/Baz.smali`, or in `smali_classes2/` and later when the APK
   has multiple DEX files.

   ```text
   Lcom/foo/bar/Baz;->methodName(Ljava/lang/String;I)Z
   ```

   Record the full descriptor: return type and every parameter type.

7. Select anchor instructions.

   Pick instructions that are stable across app updates:

   - Unique string constants.
   - Calls to stable Android or library APIs.
   - Field accesses with stable types.
   - Resource id loads.
   - Opcodes with distinctive neighbours.

   Avoid instructions whose registers or ordering R8 may rewrite between
   versions. Record the instruction index and surrounding smali.

8. Produce fingerprint evidence for `morphe-patch-builder`.

## Finding target methods checklist

- [ ] App package and exact version recorded.
- [ ] Entry point found: activity, service, receiver or library callback.
- [ ] Call chain traced to the smallest deciding method.
- [ ] Full smali descriptor recorded, including return type and parameters.
- [ ] Overloads and duplicate implementations checked.
- [ ] Stable strings, method calls and field types listed.
- [ ] Instruction indexes and exact smali snippets captured.
- [ ] Candidate `definingClass` / `returnType` / `parameters` / filters proposed.
- [ ] Evidence saved outside `workspace/` if it must survive cleanup.

## Target report handoff

Use this format so the patch builder has everything it needs:

```text
App: <name>
Package: <package name>
Version: <versionName> (<versionCode>)
APK type: APK | APKM | XAPK
Target Java: <class>#<method>
Target smali: L<class>;-><method>(<params>)<return>
Why this method: <behavior it decides>
Instruction matches:
  - index <n>: <smali instruction> (anchor: string / call / field / opcode)
  - index <n>: <smali instruction>
Candidate fingerprint:
  definingClass: <type or "this">
  returnType: <type>
  parameters: <list>
  filters: <ordered list>
  location: <default | MatchAfterImmediately | MatchAfterWithin(n) | ...>
Resources: <ids, strings, files>
Risks: <obfuscation, multiple targets, version differences>
```

## Rules

- Do not write patch code in this phase. Evidence first.
- Do not treat decompiled Java as the patch target. Morphe patches operate on
  Dalvik bytecode and smali.
- Do not use obfuscated class or method names as fingerprint traits. They change
  between app releases.
- Do not declare a target from one string match. Cross-check the method,
  its callers and its descriptor.
- If jadx fails on a DEX, use apktool smali. If apktool fails, use jadx.
- Do not copy proprietary app code into the repository. Keep notes and short
  smali snippets only in `workspace/`.

## Sources

- `docs/2_1_setup.md` - reverse engineering tools and prerequisites.
- `docs/2_2_1_fingerprinting.md` - what a fingerprint can describe.
- `docs/3_structure_and_conventions.md` - naming and documentation conventions.
- `docs/4_apis.md` - APIs used after the target is found.
