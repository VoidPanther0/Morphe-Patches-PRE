package app.template.patches.esewa.analytics

import app.morphe.patcher.patch.patch
import app.morphe.patcher.util.returnEarly
import app.template.patches.shared.Constants.COMPATIBILITY_ESEWA

@Suppress("unused")
val disableCrashReportingPatch = patch(
    name = "Disable crash reporting",
    description = "Stops logged errors from being reported to Crashlytics.",
) {
    compatibleWith(COMPATIBILITY_ESEWA)

    execute {
        CrashReportingFingerprint.method.returnEarly()
    }
}
