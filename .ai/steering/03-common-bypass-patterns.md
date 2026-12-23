# Common Bypass Patterns

These are patch-design patterns, not app-specific instructions. Find the exact
method with the `apk-reverse-engineer` skill and verify it in smali first.

## Core principles

1. Patch the smallest gate that controls the behavior.
2. Know the source of truth before changing it.
3. Preserve side effects the app depends on.
4. One patch, one behavior.
5. Declare exact compatibility and document why the hook is there.
6. Test the target behavior and one adjacent flow.

## Universal ad blocking

Look for:

- SDK initialization (`MobileAds.initialize`, `AppLovin`, `IronSource`, ...)
- an ad loader or request builder
- a decision method such as `shouldShowAds()`, `canShowAd()`, `isAdAvailable()`
- view creation and visibility toggles
- rewarded-ad callbacks

Preferred order:

1. Disable the SDK initialization once, if the app still works without it.
2. Otherwise gate the show method with `returnEarly(false)` or `returnEarly()`.
3. Only then remove views or hide containers.

Why this order: one gate is smaller and survives updates better than ten view tweaks.

Watch out:

- Rewarded ads may share the same gate. A user who expects a reward can lose it.
- Some apps use an ad result to unlock content. Returning false may skip that path.
- Ads can be served by several SDKs. Find the shared decision point or write one patch per SDK.

Example shape:

```kt
execute {
    ShowInterstitialFingerprint.method.returnEarly(false)
}
```

Use `returnLate(false)` when the method must still register its listener or update state.

## Entitlement and premium checks

Look for:

- `isPremium`, `isSubscribed`, `hasPurchased`, `isPro`
- billing client and purchase state
- a license or receipt response
- feature gates such as `canUseFeature()`, `isFeatureUnlocked()`
- account or server response classes

Choose the source of truth:

- Pure local flag: patch the flag or its getter.
- Purchase state object: patch the gate, not the purchase flow.
- Server response: patching it may only work until the next refresh. Say so.
- Multiple gates: patch the shared helper if there is one.

Preferred hook:

```kt
execute {
    IsPremiumFingerprint.method.returnEarly(true)
}
```

Use `returnLate(true)` if the method must still write a cache or notify listeners.

Do not break:

- Login
- Restore purchases
- Receipt validation that also unlocks other content
- Settings screens that write the same flag

## Analytics and telemetry stripping

Look for:

- tracker initialization (`FirebaseAnalytics`, `Adjust`, `AppsFlyer`, `Segment`, ...)
- event methods (`logEvent`, `track`, `sendEvent`)
- endpoint constants and request builders
- consent or collection flags

Preferred order:

1. Disable the client or collection flag once.
2. Otherwise make the event method return early.
3. Replace endpoint strings only when the client cannot be disabled.

```kt
execute {
    LogEventFingerprint.method.returnEarly()
}
```

Do not remove crash reporting unless the user asks. Keep consent and privacy flows intact.

## Verification matrix

| Check | Evidence |
|---|---|
| Target changed | UI or behavior before/after |
| App launches | No new `AndroidRuntime` crash in logcat |
| Adjacent flow | Login, playback, restore purchase or navigation still works |
| Multiple SDKs | Each ad or tracker source checked |
| Version | Tested on the declared `AppTarget` |

## Anti-patterns

- Hooking a caller because the callee was hard to fingerprint.
- Returning from a method that allocates or registers something the app needs.
- Deleting every analytics call instead of disabling the client.
- Patching a server response and calling it permanent.
- Using an obfuscated class name as a fingerprint trait.
- Shipping without applying the MPP to a real APK.
