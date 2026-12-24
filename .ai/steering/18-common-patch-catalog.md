# Common Patch Catalog (ecosystem patterns)

Common patch types seen across the Morphe community bundle ecosystem
(morphe-patches.software, 900+ bundles). Use this as a "what patches are
possible?" checklist during recon/target-hunt. Names vary by repo; behavior is
what matters.

## Monetization / access

| Patch type | What it changes | Typical signals |
|---|---|---|
| Unlock Premium / Pro / Plus / VIP | Gates premium features to purchased state | `isPremium`, `isPro`, `entitlement`, `subscription`, billing response classes, `purchaseState`, feature-flag checks |
| Enable Premium / Pro | Forces feature flag on | boolean getter, remote config, `FEATURE_` constants |
| Free content / Read full articles | Removes paywall / article limit | `isSubscribed`, `remainingArticles`, paywall overlay, meter count |
| Bypass license / PairIP license check | Skips local license/PairIP gate (only when local/VM gate) | `com.pairip.*`, `LicenseClient`, license activity, local cert/VM checks; server verdict is not client-patchable |

## Ads / promos

| Patch type | What it changes | Typical signals |
|---|---|---|
| Hide ads / Remove ads / Block ads | Removes ad slots/SDK calls | AdMob/AppLovin/ironSource/Unity Ads classes, `showAd`, ad view inflation, ad request builders |
| Disable ads / Skip ads | Skips rewarded/interstitial flow | `onAdLoaded`, `show`, countdown timers, ad availability checks |
| Hide Premium banner / upsell / rating prompts | Removes upsell UI | banner/promo layouts, `showRating`, `review`, `upgrade` dialogs |
| Hide nags / prompts / update prompts | Removes nag dialogs | `shouldShow`, update dialog, in-app review, consent nag |

## Privacy / network

| Patch type | What it changes | Typical signals |
|---|---|---|
| Disable telemetry / analytics / tracking | No-op analytics events | Firebase Analytics, Crashlytics, AppsFlyer, Adjust, telemetry endpoints, `logEvent`, `track` |
| Block analytics & tracking | Blocks hosts/SDK init | known tracker SDK init, endpoint strings, interceptor lists |
| Remove unneeded permissions | Drops risky permissions | `AndroidManifest.xml` permissions not needed for core use |
| Disable trackers | Combined tracker disable | SDK init + manifest receivers/services |

## Accounts / signature / install

| Patch type | What it changes | Typical signals |
|---|---|---|
| GmsCore / MicroG support | Runs without Play Services on patched package | package/signature checks, GMS availability, account chooser, fused location, push |
| Spoof signature / app signature / install source | Fakes original signature/installer | `PackageManager.getPackageInfo`, signing cert checks, `installerPackageName` |
| Change package name / Clone app | Allows side-by-side install | `package=` manifest, provider authorities, update permissions/providers |
| Disable Play Store updates | Prevents store overwrite | `versionCode` max trick or update prompt path (verify per app) |
| Override certificate pinning | Allows proxy/debug inspection | OkHttp `CertificatePinner`, TrustManager, pinning config |

## UI / UX

| Patch type | What it changes | Typical signals |
|---|---|---|
| Custom branding / app name / themed icon | User-facing identity | app name strings, icon resources, manifest label/icon |
| AMOLED dark theme / Black theme / Dark mode | Darker UI | color resources, theme attrs, night mode checks |
| Custom font | Replaces typeface | font resources, Typeface factory, Compose typography |
| Material You / Accent color | Dynamic/custom colors | monet/dynamic color, color constants |
| Hide main tabs / UI elements | Declutters navigation | bottom nav inflation, tab enums, visibility flags |
| Force highest quality | Default media quality | quality selector, stream selection |

## Media / downloads / playback

| Patch type | What it changes | Typical signals |
|---|---|---|
| Downloads | Enables save/export | download button handler, offline DB, stream URL resolver |
| Skip consent screens | Auto-accepts consent flow | consent dialog/activity, GDPR prompt |
| Disable video autoplay | Stops autoplay | autoplay pref/player listener |
| Background playback / PiP (app-specific) | Keeps playing | background restrictions, PiP flags, audio focus |
| Playback speed / video quality | User control | speed array, quality picker |

## AI / chat / input

| Patch type | What it changes | Typical signals |
|---|---|---|
| Disable AI | Hides AI features | AI assistant entry points, feature flags |
| Hide typing indicator | Privacy in chat | typing event send/receive |
| Keep deleted messages | Preserves removed messages | delete handler, DB remove |
| AI writing tools / Ask features | Enable/disable specific AI UI | feature toggles, toolbar buttons |

## App-specific / platform

| Patch type | What it changes | Typical signals |
|---|---|---|
| Fix Redgifs API / service-specific fixes | Repairs broken third-party API | endpoint constants, response parsing |
| Enable non-OneUI/ColorOS ROM support | Removes OEM restriction | `Build.MANUFACTURER`, ROM feature checks |
| Spoof client / device | Changes client identity | User-Agent, device model, client id params |
| Root/debug detection bypass (careful) | Skips local checks | root/emulator/debug checks; never weaken security for finance/gov apps |

## Server/request-side cases (possible, but evidence required)

Some "server" behavior is still patchable on the **client request/response path**.
Patch the app, not the server. Works only when the server trusts client-controlled
data or the app trusts the response without independent verification.

| Case | Possible when | Typical patch | Real signals / fields to verify |
|---|---|---|---|
| Request tamper (fake data) | Server accepts client-sent fields as truth | Hook request builder/interceptor before send; change JSON/form/query fields | `isPremium`, `premium`, `plan`, `subscriptionStatus`, `entitlement`, `is_pro`, `paid`, `trial`, `expiry`, `deviceId`, `appVersion`, `country`; verify in captured request body/headers |
| Response rewrite (app-side) | App unlocks from response payload | Hook API parser/model/getter and normalize returned values | response JSON like `{"premium":false}` -> app reads as true; fields `ads_enabled`, `limit`, `quota`, `locked`, `features[]`; verify by breakpoint/log/mitm response |
| Endpoint/host swap | App trusts configurable host/API base | Change base URL/host constant, remote config, or pinned host handling | `BASE_URL`, Retrofit baseUrl, `api.example.com`, BuildConfig host strings |
| Header/cert spoof | Backend uses header/app-check input client controls | Spoof header/signature/package value only when check is local/input-based | `X-Android-Cert`, `User-Agent`, `X-App-Version`, package/signature getters |
| Local cache/config mock | App reads cached entitlement | Override SharedPreferences/DB/Room/MMKV/remote-config value | keys like `premium`, `subscribed`, `license_valid`, `feature_x` |
| Pinning/proxy block | Inspection blocked only by pinning | Patch pinning/trust manager for testing evidence | OkHttp `CertificatePinner`, X509TrustManager, network security config |

**How to confirm (real data, no guessing):**
- Capture real request/response first (proxy/mitm, debug logs, or hooked interceptor).
- Record exact endpoint, method, headers, request fields, response fields, and which app class reads them.
- Patch the smallest point (request builder, response model, or getter).
- Re-test: same account state, new login, offline/cached state, and server-refresh state.

**Not patchable by client request/response edits (report honestly):**

- Server verifies purchase/entitlement against account on its own backend.
- Server verifies Play Integrity / App Check / license token bound to original signing cert or real device attestation.
- Server-side bans, quotas, DRM key delivery, or feature decisions with no client-trusted input.

## Triage rule (before coding)

Classify every candidate as:

- **Client-side** - local boolean/flag/UI/gate: patchable.
- **Client request/response path** - endpoint/header/body/response/cache can be changed and server accepts it: patchable with evidence.
- **Client-gate, server-verified** - app checks locally but server enforces token/cert/attestation: PARTIAL/ROOTONLY risk.
- **Server-enforced** - decision comes only from backend/account/DRM/attestation: not patchable by client patch; report honestly.

**Rule:** never claim "server-side patched" without runtime evidence. If only request/response was changed, call it client-side request/response patching and document the exact assumption.
