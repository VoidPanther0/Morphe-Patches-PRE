---
name: morphe-patches-skill
description: Morphe patch discovery and implementation workflow. Use for APK patch finding, target triage, and Morphe patch coding.
---

# Morphe Patches Skill

## Mandatory Pre-Scan Tier Gate
Before scanning or writing patch code for "find patches / find all patches / scan APK" requests, ask user to pick a tier (unless already named):
- **Small (5+)**: >=5 quick, safe, high-confidence client-side patches (Ads, Telemetry, basic UI/UX tweaks, basic flags).
- **Medium (8-10+)**: >=8-10 patches (core feature unlocks, client-side pro/premium flags, export/download locks, basic checks).
- **High (15+)**: >=15 deep patches (Native `.so`, Flutter/Blutter, React Native, anti-tamper/PairIP/Play Integrity/root bypass, mock/fake API response hooks).
- **Full / All Possible (Exhaustive)**: sweep entire APK across every category; list all viable patches (even 50-100+), grouped by category; offer batch-by-batch implementation.
- **Custom**: only exact features requested.

Minimum Quota Rule: for Small/Medium/High keep scanning across categories until minimum met/exceeded; if APK genuinely has fewer candidates, explicitly note why.

## Exhaustive 7-Surface Sweep (tool-first)
Use `python tools/*.py` (`pipeline.py`, `auto_extract.py`, `fingerprints.py`, `dexcheck.py`) in structured passes; never dump raw decompiled trees.
1. Ads & Analytics/Telemetry
2. Billing, Subscriptions & Entitlements
3. Feature Flags & Remote Config (FirebaseRemoteConfig, SharedPreferences, MMKV, JSON/DTO models)
4. Network / API Interceptors (OkHttp, Retrofit, Ktor)
5. Security & Integrity (PairIP, Play Integrity, Root/Emulator, SSL Pinning)
6. UI, Media & Behavior Tweaks
7. Native / Cross-Platform (`lib/*.so`, `libapp.so` Flutter, `index.android.bundle` React Native)

## Feasibility Triage (every candidate)
- `[CLIENT-SIDE]`: purely local check/flag; patchable in Smali/Kotlin or native `.so`.
- `[FAKE-REQUEST / MOCK-RESPONSE]`: HTTP/JSON fields (`isPremium`, credits, quota, status codes); patchable via response/model rewriting or interceptor hooks.
- `[SERVER-SIDE ONLY]`: server-enforced asset streaming or server-validated transactions; flag clearly, do not waste tokens writing dead patches.

## Modular Skills
- `.opencode/skills/apk-analysis/SKILL.md` - recon/target hunting.
- `.opencode/skills/morphe-patching/SKILL.md` - Morphe patch implementation.
- `.opencode/skills/patch-maintenance/SKILL.md` - update/re-anchor/release.
