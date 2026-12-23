package app.template.patches.esewa.update

import app.morphe.patcher.Fingerprint
import app.morphe.patcher.methodCall
import app.morphe.patcher.string

object AppUpdateStatusFingerprint : Fingerprint(
    definingClass = "Lcom/f1soft/esewa/mf/update/esewa/domain/usecase/CheckEsewaAppUpdateStatusUseCase;",
    returnType = "Ljava/lang/Object;",
    parameters = listOf("Z", "Lkotlin/coroutines/jvm/internal/ContinuationImpl;"),
    filters = listOf(
        string("update check api failed"),
        methodCall(
            definingClass = "Lcom/f1soft/esewa/mf/update/esewa/data/model/AppUpdateResponse;",
            name = "getForceUpdate",
        ),
    ),
)
