package app.template.patches.esewa.security

import app.morphe.patcher.Fingerprint
import app.morphe.patcher.fieldAccess
import app.morphe.patcher.methodCall
import app.morphe.patcher.string
import com.android.tools.smali.dexlib2.Opcode

object VpnDetectionFingerprint : Fingerprint(
    definingClass = "Lcom/esewa/core/utility/InternetAccessUtilKt;",
    name = "b",
    returnType = "Z",
    parameters = listOf("Landroid/content/Context;"),
    filters = listOf(
        string("connectivity"),
        methodCall(
            definingClass = "Landroid/net/NetworkCapabilities;",
            name = "hasTransport",
        ),
    ),
)

object RootDetectionFingerprint : Fingerprint(
    definingClass = "Lcom/esewa/security/devicestatus/internal/DeviceStatusImpl;",
    returnType = "Z",
    parameters = listOf("Landroid/app/Activity;"),
    filters = listOf(
        methodCall(
            definingClass = "Lcom/esewa/security/devicestatus/internal/system/SystemStatusChecker;",
            name = "a",
        ),
        fieldAccess(
            opcode = Opcode.IGET_OBJECT,
            type = "Lcom/esewa/security/devicestatus/api/enums/RootToolsStateEnum;",
        ),
    ),
)

object PlayIntegrityFingerprint : Fingerprint(
    definingClass = "Lcom/f1soft/esewa/activity/splash/ui/SplashScreenActivity;",
    name = "onCreate",
    returnType = "V",
    parameters = listOf("Landroid/os/Bundle;"),
    filters = listOf(
        methodCall(
            definingClass = "Lcom/google/firebase/appcheck/playintegrity/PlayIntegrityAppCheckProviderFactory;",
            name = "getInstance",
        ),
        methodCall(
            definingClass = "Lcom/google/firebase/appcheck/FirebaseAppCheck;",
            name = "installAppCheckProviderFactory",
        ),
    ),
)
