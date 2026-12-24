# Media & player patches (golden reference)

Shapes distilled from production patches (`AioiLight/AL-SMILEPATCH` v2.3.0,
patcher 2.6.0 — legacy `resourcePatch` and manual smali there; re-verify every
API against `docs/4_apis.md` for 2.9.0 before coding). Fingerprints below
describe mechanisms from one app (Niconico); each new app needs its own
target evidence (`apk-reverse-engineer`).

## 1. Background play

Mechanism: one premium-check method gates both the background-play UI and
PiP availability in the same settings state, so one hook covers both.

```kt
// Production shape (manual smali at index 0):
PremiumCheckFingerprint.method.addInstructions(0, """
    sget-object v0, Ljava/lang/Boolean;->TRUE:Ljava/lang/Boolean;
    return-object v0
""")
```

Fingerprint anatomy worth copying: bare `"L"` for a renamed `Continuation`
parameter, a stable coroutine-runtime string anchor, a discriminating
`this`-class call, `IGET_BOOLEAN` field access, `Boolean.valueOf(Z)` call.
In 2.9.0 prefer `returnEarly(...)` when the return type allows it.
Caveat to state in the patch description: server entitlements and media
URLs are unaffected — this is a client gate only.

## 2. Force PiP mode

Do **not** hook `enterPictureInPictureMode` — production does not. The app's
own auto-PiP (`setAutoEnterEnabled(flag && notDragged)`, API 31+;
`onUserLeaveHint` below) already exists but never checks playback, so
forcing the flag true fires PiP while paused/finished.

Two thin hooks into one extension gate (`PipGate`):

```kt
AutoPipGateFingerprint.method/*()Z*/.addInstructions(0, """
    invoke-static {}, L<group>/extension/PipGate;->isPlaying()Z
    move-result v0
    return v0
""")
PlayerFragmentOnStartFingerprint.method.addInstructions(0, """
    invoke-static {p0}, L<group>/extension/PipGate;->onPlayerStart(Landroidx/fragment/app/Fragment;)V
""")
```

Extension side: poll (~400 ms, `WeakReference` to the fragment) whether the
player is actually playing; find the delegate's
`PictureInPictureParams.Builder` **structurally** (fragment field → field of
Builder type, no obfuscated names); reflectively
`setAutoEnterEnabled(playing)` and `activity.setPictureInPictureParams(...)`.
The patch does not grant the system PiP app-op — if the user disabled PiP
for the app, nothing happens; say so.

## 3. Long-press 2× speed

Same `onStart` hook feeds a shared touch observer (extension):

- Hold delay 450 ms, speed `2.0f`, movement slop ~30 dp cancels.
- On activation: save current speed, set player-core speed field, invoke the
  core apply method (pitch-preserving on ExoPlayer-style cores).
- On UP/CANCEL: restore the saved speed. Deliberately **not** persisted to
  settings — a persisted override fights the user's normal speed choice.
- Comments/clock read the same speed field, so they stay in sync for free.

Risk: production reaches core fields reflectively through obfuscated
members — version-coupled, failures swallowed. Prefer structural field
lookup (type-based) and log failures in debug builds.

## 4. Swipe-to-fullscreen gesture

Design rules (learned the hard way — v4–v6 replaced view touch listeners and
killed tap-to-show-controls):

- Wrap `Window.Callback` **once per window** (`WeakHashMap<Window, …>`),
  observe `dispatchTouchEvent`, then **always delegate** to the original.
  Never replace the view's own touch listener.
- Gesture counts only when DOWN lands inside the player view (structural
  lookup by view class) and the player is not in mini-player state.
- Fire after ~100 ms so the app's own swipe handling settles first.
- Threshold ~80 dp with `|dy| >= 1.5 * |dx|`; swipe up →
  `setRequestedOrientation(SENSOR_LANDSCAPE)` (6), down →
  `SENSOR_PORTRAIT` (7), then back to `UNSPECIFIED` (-1) after ~1 s.
- Hold-to-speed (§3) shares the same observer: two independent enable flags
  OR-ed into one wrapper, installed once.

Hook point is a lifecycle method the app does not override away
(`onStart` in production — `onResume` overrides were removed in one app
version, silently breaking the hook; verify the override exists).

## 5. True black (AMOLED) theme

Resource patch, no fingerprint: open `res/values-night/colors.xml`, iterate
`<color>` elements, replace by **name** with `#ff000000` (production: 18
named surfaces). Exceptions keep alpha: `#e5000000` (90% scrim),
`#00000000`, `#19000000`. Intentionally elevated surfaces stay untouched —
true black everywhere breaks elevation cues. Count replaced names and log
missing ones; a renamed color silently drops out.

## 6. Material You dynamic color

Resource patch: rewrite named colors to platform refs —
`res/values/colors.xml` → `@android:color/system_accent1_600`,
`res/values-night/colors.xml` → `@android:color/system_accent1_300`.

Key lesson: most surfaces repeat the accent **hex literal** instead of
aliasing the accent token, so rewriting only the token changes nothing.
Enumerate every name carrying the hex and rewrite each. Skip translucent
colors (a platform ref cannot carry alpha) and content-palette colors.
Compose screens with hard-coded tokens are unaffected — resource UI only;
say so in the description.

## 7. Show toast on startup (verification patch)

The standard "did my patch apply?" signal:

```kt
execute {
    ApplicationOnCreateFingerprint.method.addInstructions(0, """
        const-string v0, "AL-SMILEPATCH applied"
        const/4 v1, 0x1
        invoke-static {p0, v0, v1}, Landroid/widget/Toast;->makeText(Landroid/content/Context;Ljava/lang/CharSequence;I)Landroid/widget/Toast;
        move-result-object v0
        invoke-virtual {v0}, Landroid/widget/Toast;->show()V
    """)
}
```

- Target: the app's `Application.onCreate` — exact name only if the class is
  non-obfuscated; otherwise discover structurally (first concrete
  `onCreate` in the `Application` hierarchy; skip if fewer than 2 free
  registers at index 0).
- Register caveat: production used raw `v0/v1` because that `onCreate` had
  8 registers with scratch free at head. In 2.9.0 prefer temp registers
  `t0`/`t1` (`addInstructions` allocates them) — verify, never assume.
- Make the text an option (≤120 chars, escaped) when users may rebrand;
  keep `default = true` only for debug/distribution builds, since end
  users see a toast every cold start.
