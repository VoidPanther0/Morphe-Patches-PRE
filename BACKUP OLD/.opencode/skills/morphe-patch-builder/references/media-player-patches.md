# Media & player patches (golden reference)

Generic shapes for a placeholder target (`com.example.app`, extension
package `<group-path>.extension`). Re-verify every API against
`docs/4_apis.md` for Morphe 2.9.0 before coding (some shapes originate in
older `resourcePatch`/manual-smali code). Fingerprints below describe
*mechanisms* — each real app needs its own target evidence
(`apk-reverse-engineer`); no app-specific class or fingerprint is given.

## 1. Background play

Mechanism: one premium-check method gates both the background-play UI and
PiP availability in the same settings state, so one hook covers both.

```kt
// Generic shape (manual smali at index 0):
PremiumCheckFingerprint.method.addInstructions(0, """
    sget-object v0, Ljava/lang/Boolean;->TRUE:Ljava/lang/Boolean;
    return-object v0
""")
```

The gate must return a boxed `Object`/`Boolean` for the box the target
method actually returns; flipping a primitive-returning method to a
boxed return changes the descriptor and will not type-check. Caveat:
the target is a sole producer of that boxed value — if other jobs also
consume it, the flip is not safe (state machine, coroutine).

Fingerprint anatomy worth copying: bare `"L"` for a renamed `Continuation`
parameter, a stable coroutine-runtime string anchor, a discriminating
`this`-class call, `IGET_BOOLEAN` field access, `Boolean.valueOf(Z)` call.
In 2.9.0 prefer `returnEarly(...)` when the return type allows it.
Caveat to state in the patch description: server entitlements and media
URLs are unaffected — this is a client gate only.

## 2. Force PiP mode

Do **not** hook `enterPictureInPictureMode` directly. A typical app already
has auto-PiP (`setAutoEnterEnabled(flag && notDragged)`, API 31+;
`onUserLeaveHint` below) but never checks playback, so forcing the flag
true fires PiP while paused/finished. Instead gate the existing flag on
actual playback state via one small extension class
(`ExamplePipGate` in `<group-path>.extension`):

```kt
AutoPipGateFingerprint.method/*()Z*/.addInstructions(0, """
    invoke-static {}, L<group-path>/extension/ExamplePipGate;->isPlaying()Z
    move-result v0
    return v0
""")
PlayerLifecycleFingerprint.method.addInstructions(0, """
    invoke-static {p0}, L<group-path>/extension/ExamplePipGate;->onPlayerStart(Landroidx/fragment/app/Fragment;)V
""")
```

Extension side: poll (~400 ms) whether the player is actually playing;
stop the poll on fragment-null, activity-finishing or destroyed; reset
the applied state when the fragment restarts. Find the delegate's
`PictureInPictureParams.Builder` **structurally** (fragment field →
field of Builder type, no obfuscated names), and re-apply the builder
via `activity.setPictureInPictureParams(builder.build())` after each
gate change so aspect/sourceRect/actions stay in sync with the app
state.
The patch does not grant the system PiP app-op — if the user disabled PiP
for the app, nothing happens; say so.

## 3. Long-press 2× speed

Same `onStart` hook (verify the fragment's `onStart` override exists in
the exact target build) feeds a shared touch observer (extension):

- Hold delay 450 ms, speed `2.0f`, movement slop ~30 dp cancels.
- On activation: save current speed, set player-core speed field, invoke the
  core apply method (pitch-preserving on ExoPlayer-style cores).
- On UP/CANCEL: restore the saved speed. Deliberately **not** persisted to
  settings — a persisted override fights the user's normal speed choice.
- Any overlay/clock UI reading the same core speed field stays in sync
  for free — another reason to change the core field, not a wrapper.

Risk: reaching core fields reflectively through obfuscated members is
version-coupled and failures get swallowed. Prefer structural field
lookup (type-based) and log failures in debug builds.

## 4. Swipe-to-fullscreen gesture
Design rules (replacing view touch listeners kills tap-to-show-controls —
observe at the window level instead):
- Wrap `Window.Callback` **once per window** (`WeakHashMap<Window, …>`),
  observe `dispatchTouchEvent`, then **always delegate** to the original.
  Never replace the view's own touch listener.
- Gestures count only when DOWN lands inside the player view's
  on-screen rect (including cumulative ancestor scale — a rect ignoring
  transforms misclassifies the mini-player) and the player is not in
  mini-player state; reject a second finger and horizontal-dominant
  gestures.
- Fire after ~100 ms so the app's own swipe handling settles first;
  then request orientation only
  (`SENSOR_LANDSCAPE`=6 for swipe up, `SENSOR_PORTRAIL`=7 for swipe
  down), restore `UNSPECIFIED`=-1 after the rotation settles, and let
  the app's rotation flow enter/exit fullscreen.
- Scale previews (if added) must save pivot/translationZ/clip-ancestors
  and restore on release/cancel/detach/focus-loss.
- Hold-to-speed (§3) shares the same observer: two independent enable
  flags OR-ed into one wrapper, installed once.
- Never install an `OnTouchListener` on views: it silently overwrites
  the app's own listeners and kills tap-to-show-controls.

## 5. True black (AMOLED) theme

Resource patch, no fingerprint: open `res/values-night/colors.xml`, iterate
`<color>` elements, replace by **name** with `#ff000000`. Preserve each
replaced color's alpha from its original value (e.g. `#e5…` 90%, `#00000000`
transparent) — do not force fully opaque. Enumerate the target's background
and panel color names, e.g. `<surface_name>`, `<background_name>`. Intentionally
elevated surfaces stay untouched — true black everywhere breaks elevation
cues. Count replaced names and log missing ones; a renamed color silently
drops out.

## 6. Material You dynamic color

Resource patch: rewrite named colors to platform refs —
`res/values/colors.xml` → `@android:color/system_accent1_600`,
`res/values-night/colors.xml` → `@android:color/system_accent1_300`.

Key lesson: most surfaces repeat the accent **hex literal** instead of
aliasing the accent token, so rewriting only the token changes nothing.
Enumerate every name that carries the hex (the repeated-hex family);
names that alias the accent token follow automatically. Skip translucent
colors (a platform ref cannot carry alpha) and content-palette colors.
Compose screens with hard-coded tokens are unaffected — resource UI only;
say so in the description.

## 7. Show toast on startup (verification patch)

The standard "did my patch apply?" signal:

```kt
execute {
    ApplicationOnCreateFingerprint.method.addInstructions(0, """
        const-string v0, "Example patch applied"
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
- Register caveat: raw `v0/v1` above assumes scratch registers are free at
  index 0 — verify the register count of the target `onCreate` first. In
  2.9.0 prefer temp registers `t0`/`t1` (`addInstructions` allocates them)
  — verify, never assume.
- Make the text an option (≤120 chars, escaped) when users may rebrand;
  keep `default = true` only for debug/distribution builds, since end
  users see a toast every cold start.
