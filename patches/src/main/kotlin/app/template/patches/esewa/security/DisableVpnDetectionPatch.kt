package app.template.patches.esewa.security

import app.morphe.patcher.patch.patch
import app.morphe.patcher.util.returnEarly
import app.template.patches.shared.Constants.COMPATIBILITY_ESEWA

@Suppress("unused")
val disableVpnDetectionPatch = patch(
    name = "Disable VPN detection",
    description = "Stops the app from blocking features when a VPN connection is detected.",
) {
    compatibleWith(COMPATIBILITY_ESEWA)

    execute {
        VpnDetectionFingerprint.method.returnEarly(false)
    }
}
