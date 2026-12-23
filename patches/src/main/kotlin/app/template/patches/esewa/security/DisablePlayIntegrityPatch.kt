package app.template.patches.esewa.security

import app.morphe.patcher.extensions.InstructionExtensions.replaceInstructions
import app.morphe.patcher.patch.patch
import app.template.patches.shared.Constants.COMPATIBILITY_ESEWA

@Suppress("unused")
val disablePlayIntegrityPatch = patch(
    name = "Disable Play Integrity attestation",
    description = "Skips installing the Play Integrity App Check provider.",
) {
    compatibleWith(COMPATIBILITY_ESEWA)

    execute {
        // The install call is the last filter, and it returns void, so a nop is enough.
        val index = PlayIntegrityFingerprint.instructionMatches.last().index
        PlayIntegrityFingerprint.method.replaceInstructions(index, "nop")
    }
}
