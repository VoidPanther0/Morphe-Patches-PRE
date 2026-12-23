package app.template.patches.esewa.update

import app.morphe.patcher.extensions.InstructionExtensions.addInstructions
import app.morphe.patcher.patch.patch
import app.template.patches.shared.Constants.COMPATIBILITY_ESEWA

@Suppress("unused")
val disableAppUpdatePatch = patch(
    name = "Disable app update prompt",
    description = "Skips the forced and optional app update dialogs.",
) {
    compatibleWith(COMPATIBILITY_ESEWA)

    execute {
        AppUpdateStatusFingerprint.method.addInstructions(
            0,
            """
                new-instance t0, Lcom/f1soft/esewa/mf/update/esewa/domain/usecase/EsewaAppUpdateStatus${'$'}NoUpdateRequired;
                invoke-direct { t0, p1 }, Lcom/f1soft/esewa/mf/update/esewa/domain/usecase/EsewaAppUpdateStatus${'$'}NoUpdateRequired;-><init>(Z)V
                return-object t0
            """,
        )
    }
}
