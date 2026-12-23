package app.template.patches.esewa.analytics

import app.morphe.patcher.Fingerprint
import app.morphe.patcher.fieldAccess
import app.morphe.patcher.methodCall

object AnalyticsEventFingerprint : Fingerprint(
    definingClass = "Lcom/esewa/analytics/publicapi/AnalyticsManager;",
    returnType = "V",
    parameters = listOf("Lcom/esewa/analytics/publicapi/model/Event;"),
    filters = listOf(
        fieldAccess(
            opcode = com.android.tools.smali.dexlib2.Opcode.IGET_OBJECT,
            type = "Ljava/util/LinkedHashMap;",
        ),
        methodCall(
            definingClass = "Ljava/lang/Enum;",
            name = "ordinal",
        ),
    ),
)

object FirebaseAnalyticsCollectionFingerprint : Fingerprint(
    definingClass = "Lcom/f1soft/esewa/resource/volley/AppController;",
    name = "onCreate",
    returnType = "V",
    filters = listOf(
        methodCall(
            definingClass = "Lcom/google/firebase/analytics/FirebaseAnalytics;",
            name = "getInstance",
        ),
        methodCall(
            definingClass = "Lcom/google/firebase/analytics/FirebaseAnalytics;",
            name = "setAnalyticsCollectionEnabled",
        ),
    ),
)

object CrashReportingFingerprint : Fingerprint(
    definingClass = "Lcom/f1soft/esewa/utility/logger/CrashReportingTree;",
    returnType = "V",
    parameters = listOf("I", "Ljava/lang/String;", "Ljava/lang/Throwable;"),
    filters = listOf(
        methodCall(
            definingClass = "Lcom/google/firebase/crashlytics/FirebaseCrashlytics;",
            name = "recordException",
        ),
    ),
)
