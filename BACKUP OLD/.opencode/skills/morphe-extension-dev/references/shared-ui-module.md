# Shared-UI Multi-App Extension Module (Generic)

Use when one patch workspace supports multiple apps and needs shared settings UI.

## Layout

```text
extensions/
  shared-ui/
    src/main/java/com/example/extension/shared/ui/...   # reusable settings/theme/utils
  extension/                                             # app-specific hooks (or per-app modules)
patches/
  src/main/kotlin/.../patches/<app>/...
```

## Rules

- Keep reusable UI/theme/preference code in `shared-ui`; app-specific behavior in
  app extension package.
- Expose stable hook entrypoints (for smali `invoke-static`) in app extension;
  shared-ui can provide implementation/helpers.
- Avoid app names/package IDs in shared-ui APIs; pass app key/config.
- Keep resources namespaced (`ex_`/app-prefixed) to avoid collisions.
- Add/verify R8 keep rules for any method referenced from bytecode patches.
- Add a small smoke/unit test for shared-ui logic where practical.

## Example hook shape

```java
package com.example.extension.shared.settings;

public final class ExampleSettings {
    public static boolean isEnabled(String key, boolean def) {
        // read shared preference
        return def;
    }
}
```

Patch side calls stable method:

```kotlin
// invoke-static { ... }, Lcom/example/extension/shared/settings/ExampleSettings;->isEnabled(...)
```

## Provenance

If inspired by upstream layout, record URL/path/license note and reimplement
clean-room. No copied proprietary code or real third-party app package names.