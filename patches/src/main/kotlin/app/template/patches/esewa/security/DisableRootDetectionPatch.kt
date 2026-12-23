package app.template.patches.esewa.security

import app.morphe.patcher.patch.patch
import app.morphe.patcher.util.returnEarly
import app.template.patches.shared.Constants.COMPATIBILITY_ESEWA

@Suppress("unused")
val disableRootDetectionPatch = patch(
    name = "Disable root detection",
    description = "Stops the app from treating a rooted device as insecure.",
) {
    compatibleWith(COMPATIBILITY_ESEWA)

    execute {
        RootDetectionFingerprint.method.returnEarly(false)
    }
}
