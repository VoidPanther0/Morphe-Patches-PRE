package app.template.patches.esewa.debug

import app.morphe.patcher.extensions.InstructionExtensions.replaceInstructions
import app.morphe.patcher.patch.patch
import app.template.patches.shared.Constants.COMPATIBILITY_ESEWA
import com.android.tools.smali.dexlib2.iface.instruction.FiveRegisterInstruction

@Suppress("unused")
val unredactHttpLogsPatch = patch(
    name = "Unredact HTTP logs",
    description = "Stops the HTTP logger from redacting tpin, token and Authorization headers.",
) {
    compatibleWith(COMPATIBILITY_ESEWA)

    execute {
        val method = HttpLogRedactionFingerprint.method
        // Last to first, because removing instructions shifts every later index.
        HttpLogRedactionFingerprint.instructionMatches
            .filter { match ->
                match.instruction is FiveRegisterInstruction &&
                    match.getMethodCalled().definingClass == "Lokhttp3/logging/HttpLoggingInterceptor;"
            }
            .map { it.index }
            .sortedDescending()
            .forEach { method.replaceInstructions(it, "nop") }
    }
}
