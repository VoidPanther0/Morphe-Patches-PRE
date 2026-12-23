package app.template.patches.esewa.manifest

import app.morphe.patcher.patch.patch
import app.morphe.patcher.patch.resourceXml
import app.template.patches.shared.Constants.COMPATIBILITY_ESEWA

@Suppress("unused")
val allowBackupPatch = patch(
    name = "Allow app data backup",
    description = "Enables Android backup so app data can be pulled with adb.",
) {
    compatibleWith(COMPATIBILITY_ESEWA)

    execute {
        resourceXml("AndroidManifest.xml").use { manifest ->
            manifest.root.children("application").first()
                .setAttribute("android:allowBackup", "true")
        }
    }
}
