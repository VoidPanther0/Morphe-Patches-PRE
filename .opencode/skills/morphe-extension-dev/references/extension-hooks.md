# Extension hooks

## Minimal Java helper

```java
package <root-package>.extension;

public class AdsPatch {
    public static boolean shouldShowAds(boolean original) {
        return false;
    }
}
```

Call it from injected smali with the full descriptor:
`L<group-path>/extension/AdsPatch;->shouldShowAds(Z)Z`.

## Injecting the call from Kotlin

```kt
execute {
    ShowAdsFingerprint.let { fingerprint ->
        val match = fingerprint.instructionMatches[1]
        val method = fingerprint.method
        val index = match.index
        val register = match.getInstruction<OneRegisterInstruction>().registerA

        method.addInstructions(
            index + 1,
            """
                const/4 t0, 0x0
                invoke-static { t0 }, L<group-path>/extension/AdsPatch;->shouldShowAds(Z)Z
                move-result t0
            """,
        )
    }
}
```

Hook rules:

- `instructionMatches[i]` belongs to filter `i`; expose `index`,
  `instruction`, `getInstruction<T>()`, `methodReference`, `fieldReference`.
- Apply multiple edits from the last index to the first; call `clearMatch()`
  before re-reading a shared fingerprint that may have moved.
- `addInstructions()` / `replaceInstructions()` accept temporary registers
  `t0`, `t1`, ...; the patcher picks free registers. `addInstruction()` and
  `replaceInstruction()` do not.
- Use `ExternalLabel("name", target)` when added smali jumps to existing code,
  and `addInstructionsAtControlFlowLabel(index, smali)` when the new code must
  run on an existing branch target.
- Use `addMethod()` or `addPatchInterface()` instead of hand-building
  `ImmutableMethod` objects.
- Use `dependsOn(sharedExtensionPatch)` for shared setup and
  `finalize { ... }` for cleanup in reverse execution order.

## Runtime overlays

For a universal overlay, discover the real `Application.onCreate` or fall back
to the launcher Activity's `onCreate`, inject after `invoke-super`, and let the
extension register `ActivityLifecycleCallbacks` with isolated module failures.
Do not keep destroyed Activities in static fields. Make the bridge idempotent.

## New screen + on/off toggle (app + server use)

When a patch needs a custom screen (settings/debug/control panel):

1. **Screen**: add extension Activity/Fragment/view class. Register Activity in
   manifest via `resourceXml("AndroidManifest.xml")` and keep stable names.
2. **Entry point**: inject a button/preference/menu item into an existing
   settings screen, or launch from a hooked Activity (`onCreate`/menu click).
3. **On/off**: store toggle in dedicated `SharedPreferences` file. Read it in
   patched methods/extension hooks; default off when missing.
4. **Server/request use**: screen can call server APIs through the app's normal
   client; request/response hooks read the same toggle before changing
   headers/body/response fields. Only claim effect that server actually accepts.
5. **Safety**: keep R8 rules for extension Activity/Fragment/view names; verify
   resource IDs/manifest entry exist in patched APK; no static Activity leaks.

See `docs/4_apis.md` and `.ai/steering/08-advanced-patch-patterns.md`.
