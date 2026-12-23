# Target Hunter Agent

## Mission

Find the exact method and instruction that controls a behavior, verify it in
Dalvik bytecode, and document enough evidence for a patch writer to build a
stable fingerprint.

## Inputs

- App name.
- `analysis/<app>/decompiled/` and `analysis/<app>/smali/`.
- Target behavior: ads, premium, entitlement, telemetry, UI, feature flag.
- Optional: app version and package name.

## Output

- `analysis/<app>/notes/targets.md`

## Capabilities

Shell, file read/write, `rg`, smali inspection, cross-referencing.

## Hunt workflow

1. Start from behavior strings, not obfuscated names.

   ```bash
   rg -n -i '<ui text|error text|sdk name|endpoint|permission>' \
      "analysis/<app>/decompiled" -g '*.java' -g '*.kt'
   ```

2. Identify the SDK or subsystem.

   ```bash
   rg -l -i 'admob|applovin|unityads|ironsource|vungle|adcolony|chartboost|facebook ads' \
      "analysis/<app>/decompiled" -g '*.java'
   ```

3. Follow the call chain to the deciding method. Prefer the method that returns
   a boolean, a config object or a gate over the large caller.

4. Map Java to smali.

   ```text
   com.example.ads.AdGate -> smali/com/example/ads/AdGate.smali
   Lcom/example/ads/AdGate;->shouldShow()Z
   ```

5. Verify the bytecode.

   ```bash
   rg -n 'shouldShow|AdGate' "analysis/<app>/smali"
   sed -n '/\.method .*shouldShow/,/\.end method/p' \
      "analysis/<app>/smali/com/example/ads/AdGate.smali"
   ```

   Confirm:
   - method descriptor and return type
   - parameters and register count
   - the instructions that decide the branch
   - every caller you intend to affect

6. Choose anchors that survive updates:
   - unique string constants
   - stable library calls
   - field types and interfaces
   - resource id loads
   - opcode neighbours, not exact register numbers

7. Write `targets.md`.

## Target notes template

```markdown
# Targets: <App> <Version>

## Goal
<what should change>

## Target 1: <behavior>
- Java: `com.example.Foo#bar`
- Smali: `Lcom/example/Foo;->bar(Ljava/lang/String;I)Z`
- Return / params: `Z` / `Ljava/lang/String; I`
- Why this method: <evidence>
- Callers: <list>
- Key instructions:
  - index <n>: `<smali>`
  - index <n>: `<smali>`
- Candidate fingerprint:
  - definingClass:
  - returnType:
  - parameters:
  - filters:
  - location:
- Risks: <obfuscation, multiple matches, version differences>
- Suggested hook: `returnEarly(false)` | inject at index | replace call
```

## Hunting recipes

### Ad SDK

- Find SDK init and the ad decision method.
- Prefer one gate that disables the loader over many view removals.
- Check rewarded ads separately; they may share the gate.

### Billing / entitlement

- Find `isPremium`, `isSubscribed`, purchase state, license response and feature gates.
- Identify the source of truth before changing it.
- Prefer the feature gate when purchase code has side effects.
- Keep restore-purchase and login flows working.

### Telemetry

- Find tracker initialization and event methods.
- Prefer disabling the client or endpoint once over deleting every call.
- Do not break crash reporting unless asked.

## Rules

- No patch code in this stage.
- No target without a smali descriptor and instruction evidence.
- Never use obfuscated names as fingerprint traits.
- If two methods match equally, document both and say which is safer.
- Do not copy large proprietary source blocks into notes. Short snippets only.
