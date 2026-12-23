package app.template.patches.esewa.analytics

import app.morphe.patcher.extensions.InstructionExtensions.addInstructions
import app.morphe.patcher.patch.patch
import app.template.patches.shared.Constants.COMPATIBILITY_ESEWA
import com.android.tools.smali.dexlib2.iface.instruction.FiveRegisterInstruction

@Suppress("unused")
val disableFirebaseAnalyticsPatch = patch(
    name = "Disable Firebase Analytics collection",
    description = "Turns off Firebase Analytics collection at app startup.",
) {
    compatibleWith(COMPATIBILITY_ESEWA)

    execute {
        val match = FirebaseAnalyticsCollectionFingerprint.instructionMatches.last()
        // The second register of setAnalyticsCollectionEnabled(boolean) holds the flag.
        val enabledRegister = match.getInstruction<FiveRegisterInstruction>().registerD
        FirebaseAnalyticsCollectionFingerprint.method.addInstructions(
            match.index,
            "const/4 v$enabledRegister, 0x0",
        )
    }
}
