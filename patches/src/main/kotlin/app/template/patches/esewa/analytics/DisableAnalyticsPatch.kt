package app.template.patches.esewa.analytics

import app.morphe.patcher.patch.patch
import app.morphe.patcher.util.returnEarly
import app.template.patches.shared.Constants.COMPATIBILITY_ESEWA

@Suppress("unused")
val disableAnalyticsPatch = patch(
    name = "Disable analytics",
    description = "Drops every analytics event sent to Firebase, Facebook and Plotline.",
) {
    compatibleWith(COMPATIBILITY_ESEWA)

    execute {
        AnalyticsEventFingerprint.method.returnEarly()
    }
}
