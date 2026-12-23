package app.template.patches.esewa.debug

import app.morphe.patcher.Fingerprint
import app.morphe.patcher.methodCall
import app.morphe.patcher.string

object NetworkInspectorFingerprint : Fingerprint(
    definingClass = "Lcom/esewa/core/utility/NetworkDebugChecker;",
    name = "a",
    returnType = "Z",
    filters = listOf(
        string("isNetworkDebuggingEnabled"),
        methodCall(
            definingClass = "Landroid/content/SharedPreferences;",
            name = "getBoolean",
        ),
    ),
)

object HttpLogRedactionFingerprint : Fingerprint(
    definingClass = "Lcom/f1soft/esewa/refactor/network/di/",
    returnType = "Ljava/lang/Object;",
    filters = listOf(
        string("tpin"),
        methodCall(
            definingClass = "Lokhttp3/logging/HttpLoggingInterceptor;",
            name = "b",
            parameters = listOf("Ljava/lang/String;"),
        ),
        string("token"),
        methodCall(
            definingClass = "Lokhttp3/logging/HttpLoggingInterceptor;",
            name = "b",
            parameters = listOf("Ljava/lang/String;"),
        ),
        string("Authorization"),
        methodCall(
            definingClass = "Lokhttp3/logging/HttpLoggingInterceptor;",
            name = "b",
            parameters = listOf("Ljava/lang/String;"),
        ),
    ),
)
