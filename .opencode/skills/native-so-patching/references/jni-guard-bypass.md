# JNI Guard / Anti-Tamper Bypass (Generic)

Use only for apps you are authorized to patch/test. Evidence first; no blind NOPs.

## Detect

```bash
rg -n "System\\.loadLibrary\\(|System\\.load\\(|native\\s+\\w+\\(" analysis/<app>/decompiled -g '*.java' -g '*.kt'
strings lib/<abi>/libguard.so | rg -i "signature|package|verify|tamper|root|frida|ptrace|kill|jni_onload"
```

Signals:
- Java: `System.loadLibrary("guard")`, native methods, signature/package checks.
- Native: `JNI_OnLoad`, `RegisterNatives`, package/signature/hash literals,
  anti-debug loops, `abort`/`kill`/`exit`.

## Strategy

| Case | Preferred |
|---|---|
| Guard only checks package/signature locally | Original-package patch; or neutralize check with evidence |
| Guard binds clone identity strongly | Avoid side-by-side clone; patch original package or block |
| Server validates attestation/signature | Not a client bypass; report blocker / Root Mount case |

## Neutralization patterns

1. **Java entry stub** (smallest): make guard init return benign value.

```kotlin
// fingerprint ExampleGuardInitFingerprint (stable descriptor)
// method.returnEarly(false) / returnEarly()
```

2. **Build-time `.so` patch** (preferred for native constant/branch): assert bytes,
   then patch compare/branch/result.

```python
# pseudocode: find unique bytes, assert count==1, write patched bytes
```

3. **Runtime hook path** only when needed: load patched `.so` from app-private
   storage before original load (see `runtime-private-storage.md`), keep ABI/hash
   checks and fallback.

## Safety checks

- Patch exact ABI + exact file hash/version.
- Assert instruction/site count before write.
- Verify app still starts and protected feature path works.
- Record what was bypassed and residual server-side checks.

Placeholders only: `com.example.app`, `libguard.so`, `ExampleGuardPatch`. Never
copy upstream proprietary guard code.