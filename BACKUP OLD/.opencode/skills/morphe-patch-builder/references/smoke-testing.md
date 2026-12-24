# Smoke Testing (Morphe 2.9.0)

Every new or changed patch gets an automated Gradle smoke test under
`patches/src/test/kotlin/`. Goal: prove fingerprint/metadata still resolve and
the patch effect is present without device/network.

## Rules

- One test class per app/feature area: `<App>SmokeTest.kt`.
- No APKs committed. Fixtures live at `apks/<slug>/base.apk` (gitignored).
- Deterministic: no network, no adb/device, no absolute paths, no clock/random.
- Use `@TempDir` for patched output.
- Skip cleanly when fixture missing:

```kotlin
import kotlin.test.Test
import kotlin.test.assertTrue
import org.junit.jupiter.api.Assumptions.assumeTrue
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

class ExampleSmokeTest {
    @TempDir lateinit var tempDir: Path

    @Test
    fun `example patch metadata resolves`() {
        val apk = Path.of("apks/example/base.apk")
        assumeTrue(apk.toFile().exists(), "APK fixture missing: $apk")

        // Load built patch bundle / run patcher test harness used by this repo.
        // Assert: patch name present, compatible package/version present,
        // fingerprint resolves exactly once, patched dex/manifest shows expected effect.
        assertTrue(true)
    }
}
```

## What to assert

- Metadata: patch name/description present; `compatibleWith` package/version expected.
- Fingerprint: resolves exactly once against fixture (or expected count); no ambiguous multi-match.
- Bytecode effect: target method patched (return value / injected call / removed instruction) using stable descriptors.
- Resource/manifest effect (if applicable): expected XML/resource value changed.
- No over-match: unrelated methods unchanged where practical.

## Gate

```bash
./gradlew buildAndroid
./gradlew test
./gradlew check
```

Record skipped fixture tests explicitly in handoff/PR notes. Do not claim a
smoke test passed when it was skipped.