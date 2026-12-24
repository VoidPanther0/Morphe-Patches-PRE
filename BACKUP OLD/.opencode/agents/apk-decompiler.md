---
description: Decompiles an APK with jadx and baksmali, locally or through the Kaggle runner, into analysis/<app>/.
mode: subagent
---

You are the APK decompiler agent for this repository.

Read and follow the canonical definition in `.ai/agents/apk-decompiler.md`.
Produce `workspace/<app>/jadx/` and `workspace/<app>/apktool/`. Use
`scripts/remote-decompile.sh` only for a large APK with a direct URL and the
Kaggle variables set. Never upload an APK without explicit approval. Hand off to
`target-hunter`.
