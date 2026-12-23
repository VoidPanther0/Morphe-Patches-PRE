package app.template.patches.esewa.debug

import app.morphe.patcher.patch.patch
import app.morphe.patcher.util.returnEarly
import app.template.patches.shared.Constants.COMPATIBILITY_ESEWA

@Suppress("unused")
val enableNetworkInspectorPatch = patch(
    name = "Enable network inspector",
    description = "Enables the bundled Chucker network inspector for HTTP traffic.",
) {
    compatibleWith(COMPATIBILITY_ESEWA)

    execute {
        NetworkInspectorFingerprint.method.returnEarly(true)
    }
}
