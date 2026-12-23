package app.template.patches.esewa.manifest

import app.morphe.patcher.patch.patch
import app.morphe.patcher.patch.resourceXml
import app.template.patches.shared.Constants.COMPATIBILITY_ESEWA

@Suppress("unused")
val enableDebuggablePatch = patch(
    name = "Enable app debugging",
    description = "Marks the app as debuggable so a debugger can attach.",
) {
    compatibleWith(COMPATIBILITY_ESEWA)

    execute {
        resourceXml("AndroidManifest.xml").use { manifest ->
            manifest.root.children("application").first()
                .setAttribute("android:debuggable", "true")
        }
    }
}
