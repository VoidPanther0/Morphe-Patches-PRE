"""Unit tests for tools/auto_extract.py on synthetic decoded APK fixtures.

Run: python test/auto_extract_test.py
"""

from __future__ import annotations

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

TOOLS = Path(__file__).resolve().parent.parent / "tools"
sys.path.insert(0, str(TOOLS))

import auto_extract  # noqa: E402

MANIFEST = """<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.example.app" android:versionCode="42" android:versionName="1.2.3">
    <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="34" />
    <uses-permission android:name="com.google.android.gms.permission.AD_ID" />
    <uses-permission android:name="android.permission.ACCESS_ADSERVICES_ATTRIBUTION" />
    <application android:allowBackup="true" android:theme="@style/AppTheme">
        <activity android:name=".MainActivity" android:exported="true">
            <intent-filter><action android:name="android.intent.action.MAIN" /></intent-filter>
        </activity>
    </application>
</manifest>
"""

COLORS = """<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="background_dark">#FF000000</color>
    <color name="surface_card">#101010</color>
    <color name="accent_light">#FFFFFFFF</color>
</resources>
"""

STYLES = """<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme" parent="Theme.MaterialComponents.DayNight" />
</resources>
"""

STRINGS = """<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="watermark_text">Sample watermark</string>
    <string name="rate_prompt">Rate us now</string>
</resources>
"""


def smali(class_name: str, body: str) -> str:
    return (
        ".class public Lcom/example/app/Test;\n"
        f".super Ljava/lang/Object;\n\n"
        f"{body}\n"
    ).replace("Lcom/example/app/Test;", class_name)


FIXTURES = {
    "smali/com/example/app/ads/Ads.smali": smali(
        "Lcom/example/app/ads/Ads;",
        """
.method public loadBanner()V
    .locals 2
    invoke-virtual { p0 }, Lcom/google/android/gms/ads/AdView;->loadAd(Lcom/google/android/gms/ads/AdRequest;)V
    return-void
.end method

.method public onReward(Lcom/google/android/gms/ads/rewarded/RewardedAd;)V
    .locals 1
    invoke-virtual { p0, p1 }, Lapp/morphe/extension/Rewarded;->onUserEarnedReward(Lcom/google/android/gms/ads/rewarded/RewardedAd;)V
    return-void
.end method

.method public askConsent(Landroid/content/Context;)V
    .locals 1
    invoke-static { p1 }, Lcom/google/android/ump/UserMessagingPlatform;->requestConsentInfoUpdate(Landroid/content/Context;)V
    return-void
.end method

.method public thirdParty()V
    .locals 1
    const-class v0, Lcom/applovin/sdk/AppLovinSdk;
    return-void
.end method
""",
    ),
    "smali/com/example/app/billing/EntitlementManager.smali": smali(
        "Lcom/example/app/billing/EntitlementManager;",
        """
.method public isPro()Z
    .locals 1
    const/4 v0, 0x0
    return v0
.end method

.method public hasActiveSubscription()Z
    .locals 1
    invoke-static {}, Lcom/revenuecat/purchases/CustomerInfo;->hasActiveEntitlement()Z
    move-result v0
    return v0
.end method

.method public checkout()V
    .locals 1
    invoke-static {}, Lcom/android/billingclient/api/BillingClient;->queryPurchasesAsync()V
    return-void
.end method

.method public verifyReceipt(Ljava/lang/String;)V
    .locals 1
    invoke-static { p1 }, Lcom/example/app/network/Server;->verifyReceipt(Ljava/lang/String;)V
    return-void
.end method
""",
    ),
    "smali/com/example/app/telemetry/Telemetry.smali": smali(
        "Lcom/example/app/telemetry/Telemetry;",
        """
.method public track()V
    .locals 2
    const-string v0, "https://abc@o1.ingest.sentry.io/42"
    invoke-static { v0 }, Lio/sentry/Sentry;->init(Ljava/lang/String;)V
    invoke-static {}, Lcom/google/firebase/analytics/FirebaseAnalytics;->logEvent()V
    invoke-static {}, Lcom/appsflyer/AppsFlyerLib;->trackEvent()V
    return-void
.end method
""",
    ),
    "smali/com/example/app/ui/Screen.smali": smali(
        "Lcom/example/app/ui/Screen;",
        """
.method public lock(Landroid/view/Window;)V
    .locals 2
    const/16 v0, 0x2000
    invoke-virtual { p1, v0, v0 }, Landroid/view/Window;->setFlags(II)V
    const-string v1, "watermark_text"
    const-string v1, "Sample watermark"
    return-void
.end method

.method public rate(Landroid/view/Surface;)V
    .locals 1
    invoke-virtual { p1, 120.0F }, Landroid/view/Surface;->setFrameRate(F)V
    return-void
.end method
""",
    ),
    "smali/com/example/app/nags/Nags.smali": smali(
        "Lcom/example/app/nags/Nags;",
        """
.method public maybeRate()V
    .locals 1
    invoke-static {}, Lcom/google/android/play/core/review/ReviewManager;->requestReviewFlow()V
    return-void
.end method

.method public maybeUpdate()V
    .locals 1
    invoke-static {}, Lcom/google/android/play/core/appupdate/AppUpdateManager;->getAppUpdateInfo()V
    return-void
.end method
""",
    ),
    "smali/com/example/app/nags/SplashActivity.smali": smali(
        "Lcom/example/app/nags/SplashActivity;",
        """
.method public onCreate()V
    .locals 1
    invoke-virtual { p0 }, Landroid/os/Handler;->postDelayed(Ljava/lang/Runnable;J)Z
    return-void
.end method
""",
    ),
    "smali/com/example/app/nags/OnboardingActivity.smali": smali(
        "Lcom/example/app/nags/OnboardingActivity;",
        """
.method public onCreate()V
    .locals 0
    return-void
.end method
""",
    ),
    "smali/com/example/app/privacy/Guard.smali": smali(
        "Lcom/example/app/privacy/Guard;",
        """
.method public checkRoot()Z
    .locals 2
    const-string v0, "/system/xbin/su"
    const-string v1, "https://example.com/collect?utm_source=app&fbclid=1"
    invoke-virtual { p0 }, Lcom/example/app/privacy/Guard;->isVpnActive()Z
    move-result v0
    return v0
.end method
""",
    ),
    "smali/com/example/app/integrity/Integrity.smali": smali(
        "Lcom/example/app/integrity/Integrity;",
        """
.method public checkCert(Landroid/content/pm/PackageManager;)V
    .locals 2
    const-string v0, "X-Android-Cert"
    invoke-virtual { p1, p0 }, Landroid/content/pm/PackageManager;->getPackageInfo(Ljava/lang/String;I)Landroid/content/pm/PackageInfo;
    invoke-static {}, Lcom/pairip/license/LicenseClient;->checkLicense()V
    invoke-static {}, Lcom/google/android/play/core/integrity/IntegrityManager;->requestIntegrityToken()V
    invoke-static {}, Lcom/android/vending/licensing/ILicensingService;->checkLicense()V
    return-void
.end method
""",
    ),
    "smali/com/example/app/native/NativeBridge.smali": smali(
        "Lcom/example/app/native/NativeBridge;",
        """
.method public static native check(Ljava/lang/String;)Z
    .locals 0
.end method

.method public static init()V
    .locals 1
    const-string v0, "nativebridge"
    invoke-static { v0 }, Ljava/lang/System;->loadLibrary(Ljava/lang/String;)V
    return-void
.end method
""",
    ),
}


def build_tree(root: Path) -> None:
    root.mkdir(parents=True, exist_ok=True)
    (root / "AndroidManifest.xml").write_text(MANIFEST, encoding="utf-8")
    (root / "res" / "values").mkdir(parents=True)
    (root / "res" / "values" / "colors.xml").write_text(COLORS, encoding="utf-8")
    (root / "res" / "values" / "styles.xml").write_text(STYLES, encoding="utf-8")
    (root / "res" / "values" / "strings.xml").write_text(STRINGS, encoding="utf-8")
    for rel, content in FIXTURES.items():
        path = root / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
    (root / "lib" / "arm64-v8a").mkdir(parents=True)
    (root / "lib" / "arm64-v8a" / "libapp.so").write_bytes(b"\x7fELF" + b"\xf5\xf5\xdc\xdc" + b"\x00" * 32)
    (root / "lib" / "arm64-v8a" / "libflutter.so").write_bytes(b"\x7fELF" + b"\x00" * 16)
    (root / "lib" / "arm64-v8a" / "libil2cpp.so").write_bytes(b"\x7fELF" + b"\x00" * 16)
    (root / "assets" / "bin" / "Data").mkdir(parents=True)
    (root / "assets" / "bin" / "Data" / "global-metadata.dat").write_bytes(b"meta")
    (root / "assets" / "index.android.bundle").write_text("var x = 'isPro';", encoding="utf-8")


class AutoExtractTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.tree = self.root / "decoded"
        build_tree(self.tree)
        self.out = self.root / "workspace" / "demo" / "targets.md"

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def _run(self, *extra: str) -> subprocess.CompletedProcess:
        cmd = [
            sys.executable, str(TOOLS / "auto_extract.py"),
            "--decoded", str(self.tree), "--out", str(self.out), "--app", "demo", *extra,
        ]
        return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")

    def test_all_eight_categories_and_exact_targets(self):
        proc = self._run()
        self.assertEqual(proc.returncode, 0, proc.stderr)
        text = self.out.read_text(encoding="utf-8")
        for heading in auto_extract.CATEGORIES:
            self.assertIn(f"### {heading}", text, f"missing category {heading}")
        self.assertIn("Lcom/example/app/billing/EntitlementManager;->isPro()Z", text)
        self.assertIn("Lcom/example/app/ads/Ads;->loadBanner()V", text)
        self.assertIn("Lcom/google/android/gms/ads/AdView;", text)
        self.assertIn("res/values/colors.xml#color/background_dark", text)
        self.assertIn("AndroidManifest.xml@android:allowBackup", text)
        self.assertIn("AndroidManifest.xml#activity/.MainActivity", text)
        self.assertIn("0x2000", text)
        self.assertIn("Lcom/example/app/integrity/Integrity;", text)
        self.assertIn("lib/arm64-v8a/libapp.so", text)
        self.assertIn("0xdcdcf5f5", text)
        self.assertIn("AndroidManifest.xml#permission/com.google.android.gms.permission.AD_ID", text)
        self.assertIn("Architecture: `Java/Kotlin, Flutter, Unity IL2CPP, React Native, Native JNI`", text)
        self.assertIn("React Native", text)

    def test_server_validated_separated_and_marked(self):
        proc = self._run()
        self.assertEqual(proc.returncode, 0, proc.stderr)
        text = self.out.read_text(encoding="utf-8")
        self.assertIn("[SERVER-SIDE ONLY]", text)
        self.assertIn("## Server-side only / not client-patchable", text)
        section = text.split("## Server-side only / not client-patchable", 1)[1]
        self.assertIn("com/pairip", section)
        self.assertIn("IntegrityManager", section)
        self.assertIn("verifyReceipt", section)
        # No server-side-only candidate appears before the server-only section.
        before = text.split("## Server-side only / not client-patchable", 1)[0]
        self.assertNotIn("**[HIGH] [SERVER-SIDE ONLY]", before)
        self.assertNotIn("**[MEDIUM] [SERVER-SIDE ONLY]", before)
        # Every emitted target carries a feasibility tag.
        self.assertIn("feasibility: [CLIENT-SIDE]", before)

    def test_caps_and_compact_output(self):
        proc = self._run("--max-targets", "12", "--per-category", "2")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        text = self.out.read_text(encoding="utf-8")
        self.assertIn("Patchable targets emitted: 12", text)
        bullets = [ln for ln in text.splitlines() if ln.startswith("- **[")]
        self.assertLessEqual(len(bullets), 40)
        self.assertLess(len(text), 30_000)
        # No raw smali dumps: output stays line-oriented and capped.
        self.assertNotIn(".locals 2\n    invoke-virtual", text)

    def test_analyze_direct_and_idempotent_output(self):
        key, patchable, server = auto_extract.analyze(
            None, self.out, app="demo", decoded=self.tree, max_targets=30, per_category=4,
        )
        self.assertEqual(key, "demo")
        self.assertGreater(patchable, 8)
        self.assertGreaterEqual(server, 2)
        first = self.out.read_text(encoding="utf-8")
        auto_extract.analyze(
            None, self.out, app="demo", decoded=self.tree, max_targets=30, per_category=4,
        )
        self.assertEqual(first, self.out.read_text(encoding="utf-8"))

    def test_bundle_unpack_detects_base_apk(self):
        import zipfile

        base = self.root / "base.apk"
        with zipfile.ZipFile(base, "w") as z:
            z.writestr("AndroidManifest.xml", b"manifest")
            z.writestr("classes.dex", b"dex")
            z.writestr("lib/arm64-v8a/libapp.so", b"so")
        bundle = self.root / "app.apkm"
        with zipfile.ZipFile(bundle, "w") as z:
            z.writestr("manifest.json", '{"package_name":"com.example.app"}')
            z.writestr("base.apk", base.read_bytes())
            z.writestr("split_config.arm64_v8a.apk", base.read_bytes())
        out_tmp = self.root / "bundle-out"
        apks, names = auto_extract._unpack_bundle(bundle, out_tmp)
        self.assertTrue(apks)
        self.assertTrue(apks[0].name == "base.apk")
        self.assertIn("classes.dex", names)
        self.assertEqual(auto_extract._bundle_meta(bundle)["package"], "com.example.app")


if __name__ == "__main__":
    unittest.main(verbosity=2)
