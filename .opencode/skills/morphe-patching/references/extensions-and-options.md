# extensions-and-options.md

## Extension patterns and R8/ProGuard keep rules

### When to write an extension
- Behavior requires adding a few lines of Kotlin, not a full method hook.
- Want to inject code at a lifecycle point (`onResume`, `onCreate`) without replacing the method.
- Need to modify a field value or call a helper from existing classes.

### Extension template
```kt
@patch // Morphe 2.9.0+ marker
fun <App>.execute(): Boolean {
    // minimal hook body
    return true
}
```

### R8/ProGuard keep rules (keep only what's needed)
```
-keep class com.example.app.** { *; }
-keepclassmembers class * {
    @patch *; * → *;
}
-keep @patch classes
-keep enum * { *; } // preserve extension dispatch
```

### Extension + Fingerprint combination
1. Fingerprint verifies we're in the right method/context.
2. Extension injects a small behavior change (e.g., toggle a flag, clear a flag).
3. Fingerprint guards against false-positives on app updates.

### Form-factor/variant extensions
- TV: `LEANBACK_LAUNCHER` → guard UI hooks.
- IME: `InputMethodService` → exclude password/URI/email/number fields.
- React Native: bridge boundaries, not obfuscated bundle internals.

## Placeholder Policy
Use `com.example.app` only. Never hardcode third-party app package names.